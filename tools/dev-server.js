/* Servidor local para testar o app com conta e nuvem, sem usar a Vercel:
     node tools/dev-server.js [porta]
   Serve os arquivos do projeto e as Functions de /api. O Vercel Blob é trocado por uma cópia
   em memória (tudo some ao fechar). BLOB_DELAY=ms simula rede lenta. */
const http = require('http'), fs = require('fs'), path = require('path'), crypto = require('crypto');
const root = path.join(__dirname, '..');
const files = new Map();
const ops = { put: 0, get: 0, list: 0, del: 0 };
const wait = () => new Promise(r => setTimeout(r, +process.env.BLOB_DELAY || 0));
const err = name => Object.assign(new Error(name), { name });
const fake = {
  put: async (p, body, o) => {
    ops.put++; await wait();
    const cur = files.get(p);
    if (cur && !o.allowOverwrite) throw err('This blob already exists');
    if (o.ifMatch && (!cur || cur.etag !== o.ifMatch)) throw err('BlobPreconditionFailedError');
    files.set(p, { body: Buffer.from(body), type: o.contentType, etag: crypto.randomUUID() });
    return { pathname: p };
  },
  get: async p => { ops.get++; await wait(); const f = files.get(p); return f ? { stream: (async function* () { yield f.body; })(), blob: { etag: f.etag, contentType: f.type } } : null; },
  list: async ({ prefix }) => { ops.list++; return { blobs: [...files.keys()].filter(k => k.startsWith(prefix)).map(k => ({ pathname: k, url: k })), hasMore: false }; },
  del: async ps => { ops.del++; [].concat(ps).forEach(p => files.delete(p)); }
};
const id = require.resolve('@vercel/blob', { paths: [root] });
require.cache[id] = { id, filename: id, loaded: true, exports: fake };
process.env.BLOB_STORE_ID = process.env.BLOB_STORE_ID || 'local';

const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg', '.woff2': 'font/woff2', '.wasm': 'application/wasm', '.webmanifest': 'application/manifest+json' };
const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://x');
  const api = /^\/api\/([a-z]+)$/.exec(url.pathname);
  if (api) {
    const chunks = []; for await (const c of req) chunks.push(c);
    const raw = Buffer.concat(chunks), type = req.headers['content-type'] || '';
    if (raw.length > 4.5e6) { res.writeHead(413); return res.end('{}'); }
    req.body = !raw.length ? undefined : /json/.test(type) ? JSON.parse(raw) : raw;
    res.status = c => { res.statusCode = c; return res; };
    res.json = o => { res.setHeader('content-type', 'application/json'); res.end(JSON.stringify(o)); };
    res.send = b => res.end(b);
    try { return await require(path.join(root, 'api', api[1] + '.js'))(req, res); }
    catch (e) { console.error(e); res.statusCode = 500; return res.end('{}'); }
  }
  const file = path.join(root, url.pathname === '/' ? 'index.html' : decodeURIComponent(url.pathname));
  if (!file.startsWith(root + path.sep) || /node_modules/.test(file)) { res.writeHead(404); return res.end(); }
  fs.readFile(file, (e, b) => { if (e) { res.writeHead(404); return res.end(); } res.writeHead(200, { 'content-type': TYPES[path.extname(file)] || 'application/octet-stream', 'cache-control': 'no-store' }); res.end(b); });
});
module.exports = { server, files, ops };
if (require.main === module) { const port = +process.argv[2] || 3000; server.listen(port, () => console.log(`Career OS em http://localhost:${port}`)); }
