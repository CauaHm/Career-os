/* Notas, desenhos e imagens na nuvem.
   Todas as notas ficam num pacote só (notes/<h>/pack.json.gz): cada envio custa uma gravação no Blob,
   por mais notas que mudem. Desenhos e imagens são arquivos à parte.

     notes/<h>/pack.json.gz     { s, notes: { id: nota } }   (nota.u = editada em, nota.s = salva em)
     notes/<h>/v/<id>.json      versões anteriores da nota (até 40)
     notes/<h>/a/<id>           desenho (JSON) ou imagem

   POST /api/notes { since, notes: [...] }   grava as notas mudadas e devolve as que mudaram desde `since`
                                               (nota.keep = guardar a versão atual no histórico)
   GET  /api/notes?history=ID                → { versions: [{ at, title, doc }] }
   GET  /api/notes?asset=ID · PUT /api/notes?asset=ID */
const zlib = require('zlib');
const { promisify } = require('util');
const L = require('./_lib');
const gzip = promisify(zlib.gzip), gunzip = promisify(zlib.gunzip);

const ID_RE = /^[a-z0-9-]{4,60}$/;
const TYPES = /^(application\/json|image\/(webp|png|jpeg|gif))$/;
const MAX_ASSET = 4 * 1024 * 1024;
const MAX_PACK = 24 * 1024 * 1024;
const PAGE = 3 * 1024 * 1024;
const VERSION_GAP = 20 * 60000;
const MAX_VERSIONS = 40;
const FIELDS = ['id', 'title', 'icon', 'parent', 'kind', 'doc', 'draw', 'fav', 'created', 'u', 'del', 'gone', 'order'];

const clean = n => { const o = {}; FIELDS.forEach(k => { if (n[k] !== undefined) o[k] = n[k]; }); return o; };
const valid = n => n && typeof n === 'object' && ID_RE.test(String(n.id)) && Number(n.u) > 0;

module.exports = async (req, res) => {
  if (!L.configured()) return L.send(res, 503, { error: 'sync-not-configured' });
  try {
    const code = await L.resolveCode(req);
    if (!code) return L.send(res, 401, { error: 'unauthorized' });
    const base = `notes/${L.hashOf(code)}`;
    const db = L.store(req);
    const q = new URL(req.url, 'http://x').searchParams;
    const asset = q.get('asset'), history = q.get('history');
    if ((asset != null && !ID_RE.test(asset)) || (history != null && !ID_RE.test(history))) return L.send(res, 400, { error: 'invalid-id' });

    if (req.method === 'GET' && history) {
      const r = await db.readJson(`${base}/v/${history}.json`);
      return L.send(res, 200, r ? r.json : { versions: [] });
    }
    if (req.method === 'GET' && asset) {
      const r = await db.read(`${base}/a/${asset}`);
      if (!r) return L.send(res, 404, { error: 'not-found' });
      res.setHeader('Cache-Control', 'no-store');
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('Content-Type', TYPES.test(r.type || '') ? r.type : 'application/octet-stream');
      return res.status(200).send(r.body);
    }
    if (req.method === 'PUT' && asset) {
      const type = String(req.headers['content-type'] || '').split(';')[0];
      if (!TYPES.test(type)) return L.send(res, 415, { error: 'invalid-type' });
      const body = await L.rawBody(req);
      if (!body.length || body.length > MAX_ASSET) return L.send(res, 413, { error: 'too-large' });
      await db.write(`${base}/a/${asset}`, body, { type });
      return L.send(res, 200, { ok: true });
    }

    if (req.method === 'POST') {
      const b = await L.jsonBody(req);
      const incoming = (Array.isArray(b.notes) ? b.notes : []).filter(valid);
      const since = Number(b.since) || 0;
      const path = `${base}/pack.json.gz`;

      /* Se outro aparelho gravar no meio do caminho, relê e refaz (o etag garante). */
      for (let attempt = 0; ; attempt++) {
        const r = await db.read(path);
        const pack = r ? JSON.parse((await gunzip(r.body)).toString('utf8')) : { s: 0, notes: {} };
        const stamp = Math.max(Date.now(), pack.s + 1);
        const versions = {}, accepted = {};
        let changed = false;
        for (const raw of incoming) {
          const n = clean(raw), old = pack.notes[n.id];
          const conflict = old && old.s > (Number(raw.s) || 0) && old.u !== n.u;
          if (old && old.u >= n.u) {
            /* a nuvem tem algo mais novo: a versão que chegou vira histórico */
            if (conflict && !old.gone) (versions[n.id] = versions[n.id] || []).push({ at: n.u, title: n.title, doc: n.doc });
            continue;
          }
          let v = old ? old.v || 0 : 0;
          if (old && old.doc && !n.gone && (conflict || raw.keep || stamp - v > VERSION_GAP) && JSON.stringify(old.doc) !== JSON.stringify(n.doc)) {
            (versions[n.id] = versions[n.id] || []).push({ at: old.u, title: old.title, doc: old.doc });
            v = stamp;
          }
          pack.notes[n.id] = { ...n, s: stamp, v };
          accepted[n.id] = stamp;
          changed = true;
        }

        if (changed) {
          pack.s = stamp;
          const json = JSON.stringify(pack);
          if (json.length > MAX_PACK) return L.send(res, 413, { error: 'too-large' });
          try { await db.write(path, await gzip(json), { type: 'application/gzip', etag: r ? r.etag : undefined, create: !r }); }
          catch (e) { if (attempt < 3 && (L.isStale(e) || /exist/i.test(String(e && e.message)))) continue; throw e; }
        }
        for (const id of Object.keys(versions)) {
          const vp = `${base}/v/${id}.json`;
          const cur = await db.readJson(vp);
          const list = [...versions[id], ...(cur ? cur.json.versions : [])].sort((x, y) => y.at - x.at).slice(0, MAX_VERSIONS);
          await db.write(vp, JSON.stringify({ versions: list }));
        }

        const out = [];
        let size = 0, upto = pack.s, more = false;
        for (const n of Object.values(pack.notes).filter(x => x.s > since && accepted[x.id] !== x.s).sort((x, y) => x.s - y.s)) {
          const len = JSON.stringify(n).length;
          /* notas gravadas juntas têm o mesmo `s`: só corta a página entre carimbos diferentes */
          if (out.length && size + len > PAGE && n.s !== out[out.length - 1].s) { more = true; upto = out[out.length - 1].s; break; }
          out.push(n); size += len;
        }
        return L.send(res, 200, { notes: out, accepted, s: upto, more });
      }
    }
    res.setHeader('Allow', 'GET, PUT, POST');
    return L.send(res, 405, { error: 'method-not-allowed' });
  } catch (e) {
    console.error('notes error', e && e.name, e && e.message);
    return L.send(res, 500, { error: 'storage-error' });
  }
};
