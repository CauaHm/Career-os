/* Peças comuns das Functions: Vercel Blob, conta única e sessão.
   - A conta fica em account/owner.json: usuário, hash scrypt da senha, segredo da sessão e o código
     de sincronização que aponta para os dados (sync/, decks/, notes/, snap/).
   - A sessão é um cookie HttpOnly assinado com o segredo da conta: `<expira>.<hmac>`.
   - Depois que a conta existe, só a sessão dela (ou o código dela, em aparelhos antigos) é aceita. */
const crypto = require('crypto');

const ACCESS = process.env.SYNC_BLOB_ACCESS === 'public' ? 'public' : 'private';
const CODE_RE = /^[A-HJKMNP-Z2-9]{4}(-[A-HJKMNP-Z2-9]{4}){3}$/;
const ALPHA = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const ACCOUNT = 'account/owner.json';
const SESSION_DAYS = 90;
const TZ = 'America/Sao_Paulo';

const send = (res, status, body) => { res.setHeader('Cache-Control', 'no-store'); res.status(status).json(body); };
const configured = () => !!(process.env.BLOB_READ_WRITE_TOKEN || process.env.BLOB_STORE_ID);
const hashOf = code => crypto.createHash('sha256').update('career-os:' + code).digest('hex');
const localDay = (ms = Date.now()) => new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' }).format(ms);
const isNotFound = e => !!e && /not ?found/i.test(`${e.name} ${e.message}`);
const isStale = e => !!e && /precondition/i.test(`${e.name} ${e.message}`);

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
async function jsonBody(req) {
  if (req.body && typeof req.body === 'object' && !Buffer.isBuffer(req.body)) return req.body;
  const t = (await rawBody(req)).toString('utf8');
  return t ? JSON.parse(t) : {};
}

/* Com OIDC, a Vercel manda o token no header da requisição; repassamos explicitamente. */
function store(req) {
  const blob = require('@vercel/blob');
  const oidc = req.headers['x-vercel-oidc-token'];
  const auth = !process.env.BLOB_READ_WRITE_TOKEN && oidc ? { oidcToken: String(oidc) } : {};
  const read = async path => {
    try {
      const r = await blob.get(path, { access: ACCESS, useCache: false, ...auth });
      if (!r || !r.stream) return null;
      return { body: await readStream(r.stream), etag: r.blob && r.blob.etag && String(r.blob.etag).replace(/^W\//, ''), type: r.blob && r.blob.contentType };
    } catch (e) { if (isNotFound(e)) return null; throw e; }
  };
  const put = (path, body, o, etag) => blob.put(path, body, { access: ACCESS, contentType: o.type || 'application/json', addRandomSuffix: false, allowOverwrite: o.create ? false : true, cacheControlMaxAge: 60, ...(etag ? { ifMatch: etag } : {}), ...auth });
  /* Recusado por etag, mas o arquivo continua com o mesmo etag que lemos: não é conflito, é a CDN
     devolvendo um etag que o Blob não reconhece. Grava sem a condição, senão nunca mais gravaria. */
  const write = async (path, body, o = {}) => {
    try { return await put(path, body, o, o.etag); }
    catch (e) {
      if (!o.etag || !isStale(e)) throw e;
      const now = await read(path);
      if (!now || now.etag !== o.etag) throw e;
      return put(path, body, o);
    }
  };
  return {
    read,
    readJson: async path => { const r = await read(path); return r ? { json: JSON.parse(r.body.toString('utf8')), etag: r.etag } : null; },
    write,
    list: prefix => blob.list({ prefix, limit: 1000, ...auth }),
    del: paths => blob.del(paths, auth)
  };
}

/* A conta quase não muda: guardar por 1 min na memória da instância poupa leituras do Blob. */
let cached = { at: 0, account: null };
async function getAccount(req, fresh) {
  if (!fresh && cached.account && Date.now() - cached.at < 60000) return cached.account;
  const r = await store(req).readJson(ACCOUNT);
  cached = { at: Date.now(), account: r ? r.json : null };
  return cached.account;
}
async function saveAccount(req, account, create) {
  await store(req).write(ACCOUNT, JSON.stringify(account), { create });
  cached = { at: Date.now(), account };
}

const same = (a, b) => { const x = Buffer.from(String(a)), y = Buffer.from(String(b)); return x.length === y.length && crypto.timingSafeEqual(x, y); };
const sign = (secret, exp) => crypto.createHmac('sha256', secret).update('session:' + exp).digest('base64url');
const scrypt = (pw, salt) => new Promise((ok, no) => crypto.scrypt(String(pw).normalize('NFKC'), salt, 64, { N: 32768, r: 8, p: 1, maxmem: 64 * 1024 * 1024 }, (e, k) => (e ? no(e) : ok(k.toString('hex')))));

const isLocal = req => /^(localhost|127\.0\.0\.1)(:|$)/.test(String(req.headers.host || ''));
function setSession(req, res, account) {
  const exp = Date.now() + SESSION_DAYS * 86400000;
  res.setHeader('Set-Cookie', `co_session=${exp}.${sign(account.secret, exp)}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${SESSION_DAYS * 86400}${isLocal(req) ? '' : '; Secure'}`);
}
const clearSession = res => res.setHeader('Set-Cookie', 'co_session=; Path=/; HttpOnly; SameSite=Strict; Max-Age=0');
function hasSession(req, account) {
  const m = /(?:^|;\s*)co_session=(\d{10,16})\.([\w-]+)/.exec(String(req.headers.cookie || ''));
  return !!(account && m && +m[1] > Date.now() && same(m[2], sign(account.secret, m[1])));
}

/* → código que identifica os dados desta requisição, ou null se não autorizada. */
async function resolveCode(req) {
  const header = String(req.headers['x-sync-code'] || '').toUpperCase();
  const account = await getAccount(req);
  if (hasSession(req, account)) return account.code;
  if (!CODE_RE.test(header)) return null;
  return !account || same(header, account.code) ? header : null;
}

function newCode() {
  let s = '';
  while (s.length < 16) { const b = crypto.randomBytes(1)[0]; if (b < 248) s += ALPHA[b % 31]; }
  return s.match(/.{4}/g).join('-');
}

module.exports = { CODE_RE, send, configured, hashOf, localDay, isNotFound, isStale, rawBody, jsonBody, store, getAccount, saveAccount, scrypt, same, setSession, clearSession, hasSession, resolveCode, newCode };
