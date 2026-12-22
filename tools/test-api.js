/* Testes das Functions (conta, sincronização, notas, lembrete): node --test tools/test-api.js */
const test = require('node:test'), assert = require('node:assert');
const { server, files } = require('./dev-server');
let base, cookie = '';
const call = async (m, p, body, h = {}) => {
  const r = await fetch(base + p, { method: m, headers: { ...(body && !Buffer.isBuffer(body) ? { 'content-type': 'application/json' } : {}), cookie, ...h }, body: body && !Buffer.isBuffer(body) ? JSON.stringify(body) : body });
  const set = r.headers.get('set-cookie');
  const t = Buffer.from(await r.arrayBuffer()); let j = null; try { j = JSON.parse(t); } catch (e) { /* binário */ }
  return { s: r.status, j, t, set, type: r.headers.get('content-type') };
};
const CODE = 'ABCD-EFGH-JKMN-PQRS';
test.before(() => new Promise(r => server.listen(0, () => { base = 'http://localhost:' + server.address().port; r(); })));
test.after(() => server.close());

test('sem conta: código antigo funciona; sem código, não', async () => {
  assert.equal((await call('PUT', '/api/sync', { data: { checks: { a: 1 } }, updatedAt: 5 }, { 'x-sync-code': CODE })).s, 200);
  assert.equal((await call('GET', '/api/sync')).s, 401);
});
test('cadastro único, mantendo os dados do código', async () => {
  assert.equal((await call('POST', '/api/account', { action: 'register', user: 'ana', password: 'curta' })).s, 400);
  const r = await call('POST', '/api/account', { action: 'register', user: 'ana', password: 'senha-longa', code: CODE });
  assert.equal(r.s, 200); assert.match(r.set, /HttpOnly; SameSite=Strict/);
  cookie = r.set.split(';')[0];
  assert.equal((await call('POST', '/api/account', { action: 'register', user: 'bia', password: 'senha-longa' })).s, 409);
  assert.deepEqual((await call('GET', '/api/sync')).j.data.checks, { a: 1 });
  const acc = files.get('account/owner.json').body.toString();
  assert.ok(!acc.includes('senha-longa'));
});
test('com a conta criada, outros códigos e cookies forjados são recusados', async () => {
  assert.equal((await call('GET', '/api/sync', null, { cookie: '', 'x-sync-code': 'ZZZZ-ZZZZ-ZZZZ-ZZZZ' })).s, 401);
  assert.equal((await call('GET', '/api/notes?history=abcd', null, { cookie: '' })).s, 401);
  assert.equal((await call('GET', '/api/decks', null, { cookie: '' })).s, 401);
  assert.equal((await call('GET', '/api/sync', null, { cookie: cookie.replace(/=\d/, '=9') })).s, 401);
  assert.equal((await call('GET', '/api/sync', null, { cookie: '', 'x-sync-code': CODE })).s, 200);
});
test('conflito de progresso devolve a versão da nuvem', async () => {
  const a = await call('GET', '/api/sync');
  const ok = await call('PUT', '/api/sync', { data: { checks: { b: 1 } }, updatedAt: 9, base: a.j.savedAt });
  assert.equal(ok.s, 200);
  const late = await call('PUT', '/api/sync', { data: { checks: { c: 1 } }, updatedAt: 10, base: a.j.savedAt });
  assert.equal(late.s, 409); assert.deepEqual(late.j.data.checks, { b: 1 });
});
test('retrato diário', async () => {
  const k = [...files.keys()].find(x => x.startsWith('sync/')), f = files.get(k), j = JSON.parse(f.body); j.snapDay = '2020-01-01'; f.body = Buffer.from(JSON.stringify(j));
  await call('PUT', '/api/sync', { data: { checks: { z: 1 } }, base: j.savedAt });
  const d = (await call('GET', '/api/sync?history=1')).j.days;
  assert.equal(d.length, 1);
  assert.deepEqual((await call('GET', '/api/sync?history=' + d[0])).j.data.checks, { b: 1 });
  assert.equal((await call('GET', '/api/sync?history=../x')).s, 400);
});
const doc = t => ({ type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: t }] }] });
test('notas: envio, busca incremental, conflito e histórico', async () => {
  const one = await call('POST', '/api/notes', { since: 0, notes: [{ id: 'n-aaaa', title: 'A', doc: doc('1'), u: 100 }] });
  const s1 = one.j.accepted['n-aaaa']; assert.ok(s1); assert.equal(one.j.notes.length, 0);
  const b = await call('POST', '/api/notes', { since: 0, notes: [] });
  assert.equal(b.j.notes[0].title, 'A');
  assert.equal((await call('POST', '/api/notes', { since: b.j.s, notes: [] })).j.notes.length, 0);
  /* aparelho 1 edita; aparelho 2, sem saber, tinha editado antes */
  const s2 = (await call('POST', '/api/notes', { since: s1, notes: [{ id: 'n-aaaa', title: 'A', doc: doc('novo'), u: 300, s: s1 }] })).j.accepted['n-aaaa'];
  const old = await call('POST', '/api/notes', { since: s1, notes: [{ id: 'n-aaaa', title: 'A', doc: doc('perdido?'), u: 200, s: s1 }] });
  assert.equal(old.j.notes[0].doc.content[0].content[0].text, 'novo');
  /* aparelho 3, também desatualizado, mas com edição mais nova: vence, e a outra vira histórico */
  assert.ok((await call('POST', '/api/notes', { since: s1, notes: [{ id: 'n-aaaa', title: 'A', doc: doc('final'), u: 400, s: s1 }] })).j.accepted['n-aaaa'] > s2);
  const v = (await call('GET', '/api/notes?history=n-aaaa')).j.versions.map(x => x.doc.content[0].content[0].text);
  assert.ok(v.includes('perdido?') && v.includes('novo'), v.join());
});
test('notas: envios simultâneos não se apagam', async () => {
  await Promise.all(Array.from({ length: 3 }, (_, i) => call('POST', '/api/notes', { since: 0, notes: [{ id: 'n-par' + i, title: 'P', u: 50 }] })));
  const ids = (await call('POST', '/api/notes', { since: 0, notes: [] })).j.notes.map(n => n.id);
  [0, 1, 2].forEach(i => assert.ok(ids.includes('n-par' + i)));
});
test('anexos: só tipos conhecidos', async () => {
  assert.equal((await call('PUT', '/api/notes?asset=i-teste', Buffer.from('x'), { 'content-type': 'text/html' })).s, 415);
  assert.equal((await call('PUT', '/api/notes?asset=i-teste', Buffer.from('img'), { 'content-type': 'image/webp' })).s, 200);
  const r = await call('GET', '/api/notes?asset=i-teste'); assert.equal(r.type, 'image/webp'); assert.equal(r.t.toString(), 'img');
});
test('etag alterado pela CDN não trava as gravações', async () => {
  const blob = require('@vercel/blob'), get = blob.get;
  for (const fix of [t => `W/${t}`, t => `${t}-gzip`]) {
    blob.get = async p => { const r = await get(p); if (r) r.blob.etag = fix(r.blob.etag); return r; };
    try {
      const a = await call('GET', '/api/sync');
      assert.equal((await call('PUT', '/api/sync', { data: { checks: { z: 1 } }, updatedAt: Date.now(), base: a.j.savedAt })).s, 200);
      assert.equal((await call('POST', '/api/notes', { since: 0, notes: [{ id: 'nota-etag', title: 'x', u: Date.now() }] })).s, 200);
    } finally { blob.get = get; }
  }
});
test('lembrete: mensagem certa para cada situação', () => {
  const { message } = require('../api/push.js');
  const st = (days, o) => ({ study: { goal: 60, rest: -1, days, ...o } });
  assert.equal(message(st({ '2026-12-22': { p: 60, ok: 1 } }), '2026-12-22'), null);
  assert.match(message(st({ '2026-12-21': { p: 60, ok: 1 }, '2026-12-22': { p: 20 } }, { streakNow: 4 }), '2026-12-22').title, /4 dias/);
  assert.match(message(st({ '2026-12-19': { p: 60, ok: 1 } }), '2026-12-22').body, /3 dias/);
  assert.equal(message(st({ '2026-12-17': { p: 60, ok: 1 } }), '2026-12-22'), null);
  assert.equal(message(st({}, { rest: 2 }), '2026-12-22'), null);
});
test('push: precisa de sessão e recusa endereço desconhecido', async () => {
  assert.equal((await call('GET', '/api/push', null, { cookie: '' })).s, 401);
  assert.ok((await call('GET', '/api/push')).j.key.length > 60);
  assert.equal((await call('POST', '/api/push', { sub: { endpoint: 'https://evil.example/x', keys: { p256dh: 'a', auth: 'b' } } })).s, 400);
  assert.equal((await call('GET', '/api/push?run=1', null, { cookie: '' })).s, 200);
});
test('troca de senha encerra a sessão antiga; senha errada é recusada e limitada', async () => {
  const old = cookie;
  const r = await call('POST', '/api/account', { action: 'password', password: 'senha-longa', next: 'outra-senha' });
  assert.equal(r.s, 200); cookie = r.set.split(';')[0];
  assert.equal((await call('GET', '/api/sync', null, { cookie: old })).s, 401);
  assert.equal((await call('GET', '/api/sync')).s, 200);
  assert.equal((await call('POST', '/api/account', { action: 'login', user: 'ANA', password: 'outra-senha' })).s, 200);
  let last; for (let i = 0; i < 9; i++) last = await call('POST', '/api/account', { action: 'login', user: 'ana', password: 'x' });
  assert.equal(last.s, 429);
});
