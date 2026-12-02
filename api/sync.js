/* Sincronização do Career OS entre dispositivos (Vercel Function + Vercel Blob).
   - O cliente manda o código de sincronização no header `x-sync-code`; ele nunca é guardado.
   - O blob fica em `sync/<sha256(código)>.json`.
   - Requer um Blob store ligado ao projeto: BLOB_STORE_ID + OIDC (padrão atual da Vercel)
     ou BLOB_READ_WRITE_TOKEN (stores antigos).
     SYNC_BLOB_ACCESS define o tipo do store: 'private' (padrão) ou 'public'. */
const crypto = require('crypto');

const CODE_RE = /^[A-HJKMNP-Z2-9]{4}(-[A-HJKMNP-Z2-9]{4}){3}$/;
const MAX_BYTES = 2 * 1024 * 1024; // progresso de flashcards de baralhos grandes cabe com folga
const ACCESS = process.env.SYNC_BLOB_ACCESS === 'public' ? 'public' : 'private';

const send = (res, status, body) => {
  res.setHeader('Cache-Control', 'no-store');
  res.status(status).json(body);
};

async function readStream(stream) {
  const chunks = [];
  for await (const c of stream) chunks.push(typeof c === 'string' ? Buffer.from(c) : Buffer.from(c));
  return Buffer.concat(chunks).toString('utf8');
}

module.exports = async (req, res) => {
  if (!process.env.BLOB_READ_WRITE_TOKEN && !process.env.BLOB_STORE_ID) return send(res, 503, { error: 'sync-not-configured' });

  const code = String(req.headers['x-sync-code'] || '').toUpperCase();
  if (!CODE_RE.test(code)) return send(res, 400, { error: 'invalid-code' });
  const pathname = `sync/${crypto.createHash('sha256').update('career-os:' + code).digest('hex')}.json`;

  const { put, get } = require('@vercel/blob');
  // Com OIDC, a Vercel manda o token no header da requisição; repassamos explicitamente.
  const oidc = req.headers['x-vercel-oidc-token'];
  const auth = !process.env.BLOB_READ_WRITE_TOKEN && oidc ? { oidcToken: String(oidc) } : {};
  try {
    if (req.method === 'GET') {
      const r = await get(pathname, { access: ACCESS, useCache: false, ...auth });
      if (!r || !r.stream) return send(res, 404, { error: 'not-found' });
      return send(res, 200, JSON.parse(await readStream(r.stream)));
    }

    if (req.method === 'PUT' || req.method === 'POST') {
      const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});
      const data = body.data;
      if (!data || typeof data !== 'object' || Array.isArray(data) || typeof data.checks !== 'object') return send(res, 400, { error: 'invalid-data' });
      const savedAt = Date.now();
      const json = JSON.stringify({ data, updatedAt: Number(body.updatedAt) || savedAt, savedAt });
      if (Buffer.byteLength(json) > MAX_BYTES) return send(res, 413, { error: 'too-large' });
      await put(pathname, json, { access: ACCESS, contentType: 'application/json', addRandomSuffix: false, allowOverwrite: true, cacheControlMaxAge: 60, ...auth });
      return send(res, 200, { ok: true, savedAt });
    }

    res.setHeader('Allow', 'GET, PUT');
    return send(res, 405, { error: 'method-not-allowed' });
  } catch (e) {
    if (e && /not ?found/i.test(e.name || e.message || '')) return send(res, 404, { error: 'not-found' });
    console.error('sync error', e && e.name, e && e.message);
    return send(res, 500, { error: 'storage-error' });
  }
};
