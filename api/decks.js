/* Baralhos de flashcards na nuvem (Vercel Function + Vercel Blob).
   Permite que um baralho importado do Anki em um dispositivo seja baixado nos outros.
   Tudo fica em decks/<sha256(código)>/…, com o mesmo código de sincronização do progresso.

   Arquivos de um baralho (cada um com no máximo ~4 MB, limite de corpo das Functions):
     decks/<h>/index.json              lista dos baralhos na nuvem
     decks/<h>/<deck>/manifest.json    baralho, tipos de nota, lista de partes
     decks/<h>/<deck>/c<N>             cartas (JSON, opcionalmente gzip)
     decks/<h>/<deck>/m<N>             mídia agrupada (bytes concatenados; offsets no manifest)

   GET    /api/decks                          → índice
   GET    /api/decks?deck=ID&file=NOME        → arquivo
   PUT    /api/decks?deck=ID&file=NOME        → grava (corpo binário ou JSON)
   POST   /api/decks?deck=ID&action=commit    → registra o baralho no índice (corpo: resumo)
   DELETE /api/decks?deck=ID                  → remove o baralho da nuvem */
const crypto = require('crypto');

const CODE_RE = /^[A-HJKMNP-Z2-9]{4}(-[A-HJKMNP-Z2-9]{4}){3}$/;
const DECK_RE = /^[a-z0-9:-]{1,90}$/;
const FILE_RE = /^(manifest\.json|c\d{1,4}|m\d{1,5})$/;
const MAX_BYTES = 4 * 1024 * 1024;
const MAX_DECKS = 30;
const ACCESS = process.env.SYNC_BLOB_ACCESS === 'public' ? 'public' : 'private';

const send = (res, status, body) => { res.setHeader('Cache-Control', 'no-store'); res.status(status).json(body); };

async function readStream(stream) {
  const chunks = [];
  for await (const c of stream) chunks.push(Buffer.from(c));
  return Buffer.concat(chunks);
}
async function rawBody(req) {
  if (Buffer.isBuffer(req.body)) return req.body;
  if (typeof req.body === 'string') return Buffer.from(req.body);
  if (req.body && typeof req.body === 'object') return Buffer.from(JSON.stringify(req.body));
  return readStream(req);
}

module.exports = async (req, res) => {
  if (!process.env.BLOB_READ_WRITE_TOKEN && !process.env.BLOB_STORE_ID) return send(res, 503, { error: 'sync-not-configured' });
  const code = String(req.headers['x-sync-code'] || '').toUpperCase();
  if (!CODE_RE.test(code)) return send(res, 400, { error: 'invalid-code' });
  const base = `decks/${crypto.createHash('sha256').update('career-os:' + code).digest('hex')}`;
  const url = new URL(req.url, 'http://x');
  const deck = url.searchParams.get('deck');
  const file = url.searchParams.get('file');
  if (deck != null && !DECK_RE.test(deck)) return send(res, 400, { error: 'invalid-deck' });
  if (file != null && !FILE_RE.test(file)) return send(res, 400, { error: 'invalid-file' });

  const { put, get, list, del } = require('@vercel/blob');
  const oidc = req.headers['x-vercel-oidc-token'];
  const auth = !process.env.BLOB_READ_WRITE_TOKEN && oidc ? { oidcToken: String(oidc) } : {};
  const safeDeck = d => d.replace(/:/g, '_');
  const read = async path => {
    const r = await get(path, { access: ACCESS, useCache: false, ...auth });
    return r && r.stream ? readStream(r.stream) : null;
  };
  const write = (path, body, type) => put(path, body, { access: ACCESS, contentType: type, addRandomSuffix: false, allowOverwrite: true, cacheControlMaxAge: 60, ...auth });
  const readIndex = async () => { try { const b = await read(`${base}/index.json`); return b ? JSON.parse(b.toString('utf8')) : { decks: [] }; } catch (e) { return { decks: [] }; } };

  try {
    if (req.method === 'GET' && !deck) return send(res, 200, await readIndex());

    if (req.method === 'GET' && deck && file) {
      const b = await read(`${base}/${safeDeck(deck)}/${file}`);
      if (!b) return send(res, 404, { error: 'not-found' });
      res.setHeader('Cache-Control', 'no-store');
      res.setHeader('Content-Type', file === 'manifest.json' ? 'application/json' : 'application/octet-stream');
      return res.status(200).send(b);
    }

    if (req.method === 'PUT' && deck && file) {
      const body = await rawBody(req);
      if (!body.length || body.length > MAX_BYTES) return send(res, 413, { error: 'too-large' });
      if (file === 'manifest.json') { try { JSON.parse(body.toString('utf8')); } catch (e) { return send(res, 400, { error: 'invalid-json' }); } }
      await write(`${base}/${safeDeck(deck)}/${file}`, body, file === 'manifest.json' ? 'application/json' : 'application/octet-stream');
      return send(res, 200, { ok: true, bytes: body.length });
    }

    if (req.method === 'POST' && deck && url.searchParams.get('action') === 'commit') {
      const b = JSON.parse((await rawBody(req)).toString('utf8') || '{}');
      const idx = await readIndex();
      const entry = { id: deck, name: String(b.name || deck).slice(0, 120), count: Number(b.count) || 0, mediaBytes: Number(b.mediaBytes) || 0, parts: Number(b.parts) || 0, updatedAt: Date.now() };
      idx.decks = [entry, ...(idx.decks || []).filter(d => d.id !== deck)].slice(0, MAX_DECKS);
      await write(`${base}/index.json`, JSON.stringify(idx), 'application/json');
      return send(res, 200, { ok: true, entry });
    }

    if (req.method === 'DELETE' && deck) {
      const prefix = `${base}/${safeDeck(deck)}/`;
      let cursor;
      do {
        const page = await list({ prefix, cursor, limit: 1000, ...auth });
        if (page.blobs.length) await del(page.blobs.map(x => x.url), auth);
        cursor = page.hasMore ? page.cursor : undefined;
      } while (cursor);
      const idx = await readIndex();
      idx.decks = (idx.decks || []).filter(d => d.id !== deck);
      await write(`${base}/index.json`, JSON.stringify(idx), 'application/json');
      return send(res, 200, { ok: true });
    }

    return send(res, 405, { error: 'method-not-allowed' });
  } catch (e) {
    if (e && /not ?found/i.test(e.name || e.message || '')) return send(res, 404, { error: 'not-found' });
    console.error('decks error', e && e.name, e && e.message);
    return send(res, 500, { error: 'storage-error' });
  }
};

