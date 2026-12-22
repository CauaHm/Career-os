/* Sincronização do progresso (Vercel Function + Vercel Blob).
   Quem é: sessão da conta (cookie) ou, em aparelhos antigos, o código no header `x-sync-code`.
   Requer um Blob store ligado ao projeto: BLOB_STORE_ID + OIDC (padrão atual da Vercel) ou
   BLOB_READ_WRITE_TOKEN. SYNC_BLOB_ACCESS define o tipo do store: 'private' (padrão) ou 'public'.

   GET  /api/sync                  → { data, updatedAt, savedAt }
   PUT  /api/sync { data, updatedAt, base }
        `base` é o savedAt da última versão que o aparelho viu. Se a nuvem tiver outra mais nova,
        responde 409 com ela, para o aparelho juntar as duas em vez de apagar uma.
   GET  /api/sync?history=1        → { days: ['2026-12-21', …] } (um retrato por dia, 30 dias)
   GET  /api/sync?history=AAAA-MM-DD → retrato do progresso como estava antes daquele dia */
const L = require('./_lib');

const MAX_BYTES = 3 * 1024 * 1024;
const KEEP_DAYS = 30;
const DAY_RE = /^\d{4}-\d{2}-\d{2}$/;

module.exports = async (req, res) => {
  if (!L.configured()) return L.send(res, 503, { error: 'sync-not-configured' });
  try {
    const code = await L.resolveCode(req);
    if (!code) return L.send(res, 401, { error: 'unauthorized' });
    const h = L.hashOf(code);
    const path = `sync/${h}.json`;
    const db = L.store(req);

    if (req.method === 'GET') {
      const q = new URL(req.url, 'http://x').searchParams.get('history');
      if (q === '1') {
        const { blobs } = await db.list(`snap/${h}/`);
        return L.send(res, 200, { days: blobs.map(b => b.pathname.split('/').pop().replace('.json', '')).filter(d => DAY_RE.test(d)).sort().reverse() });
      }
      if (q != null && !DAY_RE.test(q)) return L.send(res, 400, { error: 'invalid-day' });
      const r = await db.readJson(q ? `snap/${h}/${q}.json` : path);
      if (!r) return L.send(res, 404, { error: 'not-found' });
      return L.send(res, 200, r.json);
    }

    if (req.method === 'PUT' || req.method === 'POST') {
      const body = await L.jsonBody(req);
      const data = body.data;
      if (!data || typeof data !== 'object' || Array.isArray(data) || !data.checks || typeof data.checks !== 'object') return L.send(res, 400, { error: 'invalid-data' });
      const old = await db.readJson(path);
      if (old && body.base !== undefined && old.json.savedAt > (Number(body.base) || 0)) return L.send(res, 409, { error: 'conflict', ...old.json });

      const savedAt = Date.now();
      const day = L.localDay(savedAt);
      const json = JSON.stringify({ data, updatedAt: Number(body.updatedAt) || savedAt, savedAt, snapDay: day });
      if (Buffer.byteLength(json) > MAX_BYTES) return L.send(res, 413, { error: 'too-large' });
      /* Primeiro envio do dia: guarda como estava antes e apaga os retratos vencidos. */
      if (old && old.json.snapDay !== day) {
        await db.write(`snap/${h}/${day}.json`, JSON.stringify(old.json));
        const expired = Array.from({ length: 7 }, (_, i) => `snap/${h}/${L.localDay(savedAt - (KEEP_DAYS + 1 + i) * 86400000)}.json`);
        await db.del(expired).catch(() => {});
      }
      try { await db.write(path, json, { etag: body.base !== undefined && old ? old.etag : undefined }); }
      catch (e) {
        if (!L.isStale(e)) throw e;
        const cur = await db.readJson(path);
        return L.send(res, 409, { error: 'conflict', ...(cur ? cur.json : {}) });
      }
      return L.send(res, 200, { ok: true, savedAt });
    }

    res.setHeader('Allow', 'GET, PUT');
    return L.send(res, 405, { error: 'method-not-allowed' });
  } catch (e) {
    console.error('sync error', e && e.name, e && e.message);
    return L.send(res, 500, { error: 'storage-error' });
  }
};
