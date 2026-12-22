/* Conta única do app (usuário e senha).
   GET  /api/account                                → { exists, authed, user }
   POST { action: 'register', user, password, code? } cria a conta (só a primeira vez). `code` é o
        código de sincronização que o aparelho já usava, para manter os dados que estão na nuvem.
   POST { action: 'login', user, password }
   POST { action: 'logout' }
   POST { action: 'password', password, next }       troca a senha e encerra as outras sessões */
const crypto = require('crypto');
const L = require('./_lib');

const USER_RE = /^[\p{L}\p{N}._@-]{3,40}$/u;
const MIN_PASSWORD = 8;

/* Freio simples contra tentativa e erro (por instância); o scrypt já torna cada tentativa lenta. */
const fails = new Map();
const ipOf = req => String(req.headers['x-forwarded-for'] || '').split(',')[0].trim() || 'local';
const WINDOW = 10 * 60000;
function blocked(ip) {
  const f = fails.get(ip);
  if (!f || Date.now() - f.at > WINDOW) { fails.delete(ip); return false; }
  return f.n >= 8;
}
function fail(ip) {
  const f = fails.get(ip);
  fails.set(ip, f ? { n: f.n + 1, at: Date.now() } : { n: 1, at: Date.now() });
  if (fails.size > 5000) fails.clear();
}

module.exports = async (req, res) => {
  if (!L.configured()) return L.send(res, 503, { error: 'sync-not-configured' });
  try {
    if (req.method === 'GET') {
      const a = await L.getAccount(req);
      const authed = L.hasSession(req, a);
      return L.send(res, 200, { exists: !!a, authed, user: authed ? a.user : null });
    }
    if (req.method !== 'POST') { res.setHeader('Allow', 'GET, POST'); return L.send(res, 405, { error: 'method-not-allowed' }); }

    const b = await L.jsonBody(req);
    if (b.action === 'logout') { L.clearSession(res); return L.send(res, 200, { ok: true }); }

    const ip = ipOf(req);
    if (blocked(ip)) return L.send(res, 429, { error: 'too-many-attempts' });
    const password = String(b.password || '');
    if (password.length > 200) return L.send(res, 400, { error: 'weak-password' });

    if (b.action === 'register') {
      if (await L.getAccount(req, true)) return L.send(res, 409, { error: 'account-exists' });
      const user = String(b.user || '').trim();
      if (!USER_RE.test(user)) return L.send(res, 400, { error: 'invalid-user' });
      if (password.length < MIN_PASSWORD) return L.send(res, 400, { error: 'weak-password' });
      const salt = crypto.randomBytes(16).toString('hex');
      const account = {
        user, salt, hash: await L.scrypt(password, salt),
        secret: crypto.randomBytes(32).toString('hex'),
        code: L.CODE_RE.test(String(b.code || '')) ? b.code : L.newCode(),
        createdAt: Date.now()
      };
      try { await L.saveAccount(req, account, true); }
      catch (e) { if (/exist/i.test(String(e && e.message))) return L.send(res, 409, { error: 'account-exists' }); throw e; }
      L.setSession(req, res, account);
      return L.send(res, 200, { ok: true, user });
    }

    const a = await L.getAccount(req, true);
    if (!a) return L.send(res, 404, { error: 'no-account' });

    if (b.action === 'login') {
      const ok = L.same(await L.scrypt(password, a.salt), a.hash) && String(b.user || '').trim().toLowerCase() === a.user.toLowerCase();
      if (!ok) { fail(ip); return L.send(res, 401, { error: 'wrong-credentials' }); }
      fails.delete(ip);
      L.setSession(req, res, a);
      return L.send(res, 200, { ok: true, user: a.user });
    }

    if (b.action === 'password') {
      if (!L.hasSession(req, a)) return L.send(res, 401, { error: 'unauthorized' });
      if (!L.same(await L.scrypt(password, a.salt), a.hash)) { fail(ip); return L.send(res, 401, { error: 'wrong-credentials' }); }
      const next = String(b.next || '');
      if (next.length < MIN_PASSWORD || next.length > 200) return L.send(res, 400, { error: 'weak-password' });
      const salt = crypto.randomBytes(16).toString('hex');
      const upd = { ...a, salt, hash: await L.scrypt(next, salt), secret: crypto.randomBytes(32).toString('hex') };
      await L.saveAccount(req, upd);
      L.setSession(req, res, upd);
      return L.send(res, 200, { ok: true });
    }
    return L.send(res, 400, { error: 'invalid-action' });
  } catch (e) {
    console.error('account error', e && e.name, e && e.message);
    return L.send(res, 500, { error: 'storage-error' });
  }
};
