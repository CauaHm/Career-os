/* Lembrete diário por notificação (Web Push).
   GET  /api/push                         → { key } (chave pública VAPID; criada na primeira vez)
   POST /api/push { sub }                 inscreve este aparelho e manda uma notificação de teste
   POST /api/push { remove: endpoint }    cancela
   GET  /api/push?run=1                   chamado pelo cron da Vercel (vercel.json), uma vez por dia:
        avisa se a meta de hoje ainda não foi batida. Só envia uma vez por dia, então chamar de
        novo não tem efeito. */
const L = require('./_lib');

const CONFIG = 'push/config.json';
const MAX_SUBS = 10;
/* Só serviços de push conhecidos: o servidor nunca faz requisição para um endereço qualquer. */
const HOSTS = /^https:\/\/([\w-]+\.)*(googleapis\.com|push\.apple\.com|mozilla\.com|notify\.windows\.com)\//;

const clean = s => ({ endpoint: String(s.endpoint), keys: { p256dh: String(s.keys.p256dh), auth: String(s.keys.auth) } });

async function config(db) {
  const r = await db.readJson(CONFIG);
  if (r) return r.json;
  const c = { vapid: require('web-push').generateVAPIDKeys(), subs: [], last: '' };
  try { await db.write(CONFIG, JSON.stringify(c), { create: true }); return c; }
  catch (e) { const again = await db.readJson(CONFIG); if (again) return again.json; throw e; }
}

/* → inscrições que continuam válidas */
async function notify(c, payload) {
  const wp = require('web-push');
  const o = { vapidDetails: { subject: 'https://career-os-eight-eta.vercel.app', publicKey: c.vapid.publicKey, privateKey: c.vapid.privateKey }, TTL: 4 * 3600, timeout: 8000 };
  const alive = await Promise.all(c.subs.map(s => wp.sendNotification(s, JSON.stringify(payload), o).then(() => true, e => !(e && (e.statusCode === 404 || e.statusCode === 410)))));
  return c.subs.filter((_, i) => alive[i]);
}

function message(state, day) {
  const st = state && state.study;
  if (!st || !st.days) return null;
  const goal = st.goal || 60, d = st.days[day] || {};
  if (d.ok || (st.rest >= 0 && new Date(day + 'T12:00:00Z').getUTCDay() === st.rest)) return null;
  const worked = Object.keys(st.days).filter(k => st.days[k].p > 0).sort();
  const gap = worked.length ? Math.round((Date.parse(day) - Date.parse(worked[worked.length - 1])) / 86400000) : 0;
  if (gap > 3 && gap % 3) return null;      // sumiu: insiste menos
  const left = Math.max(1, goal - (d.p || 0));
  const n = st.streakNow || 0, pet = String(st.pet || 'Broto').slice(0, 24);
  if (n > 0 && gap <= 1) return { title: `🔥 ${n} ${n === 1 ? 'dia' : 'dias'} em jogo`, body: `Faltam ${left} pontos para salvar sua sequência hoje. Um Pomodoro vale 25.` };
  if (gap > 1) return { title: `${pet} está com saudade`, body: `Faz ${gap} dias. Dez minutos já começam a recuperar a ilha.` };
  return { title: 'Sua meta de hoje está esperando', body: `Faltam ${left} pontos. Comece com alguns flashcards.` };
}

module.exports = async (req, res) => {
  if (!L.configured()) return L.send(res, 503, { error: 'sync-not-configured' });
  try {
    const db = L.store(req);
    if (req.method === 'GET' && new URL(req.url, 'http://x').searchParams.get('run')) {
      const day = L.localDay();
      const r = await db.readJson(CONFIG);
      const account = await L.getAccount(req);
      if (!r || !r.json.subs.length || r.json.last === day || !account) return L.send(res, 200, { ok: true });
      const hour = +new Intl.DateTimeFormat('en-GB', { timeZone: 'America/Sao_Paulo', hour: '2-digit', hour12: false }).format(Date.now());
      if (hour < 18) return L.send(res, 200, { ok: true });
      const s = await db.readJson(`sync/${L.hashOf(account.code)}.json`);
      const msg = message(s && s.json.data, day);
      if (!msg) return L.send(res, 200, { ok: true });
      /* marca antes de enviar: duas chamadas juntas não viram duas notificações */
      const c = { ...r.json, last: day };
      try { await db.write(CONFIG, JSON.stringify(c), { etag: r.etag }); } catch (e) { if (L.isStale(e)) return L.send(res, 200, { ok: true }); throw e; }
      const subs = await notify(c, { ...msg, url: '/#/dashboard' });
      if (subs.length !== c.subs.length) await db.write(CONFIG, JSON.stringify({ ...c, subs }));
      return L.send(res, 200, { ok: true });
    }

    if (!L.hasSession(req, await L.getAccount(req))) return L.send(res, 401, { error: 'unauthorized' });
    const c = await config(db);
    if (req.method === 'GET') return L.send(res, 200, { key: c.vapid.publicKey });
    if (req.method === 'POST') {
      const b = await L.jsonBody(req);
      if (b.remove) {
        await db.write(CONFIG, JSON.stringify({ ...c, subs: c.subs.filter(s => s.endpoint !== b.remove) }));
        return L.send(res, 200, { ok: true });
      }
      if (!b.sub || !b.sub.keys || !HOSTS.test(String(b.sub.endpoint))) return L.send(res, 400, { error: 'invalid-sub' });
      const sub = clean(b.sub);
      const next = { ...c, subs: [sub, ...c.subs.filter(s => s.endpoint !== sub.endpoint)].slice(0, MAX_SUBS) };
      await db.write(CONFIG, JSON.stringify(next));
      await notify({ ...next, subs: [sub] }, { title: 'Lembretes ligados', body: 'Você recebe um aviso à noite nos dias em que a meta ainda não foi batida.', url: '/#/world' });
      return L.send(res, 200, { ok: true });
    }
    return L.send(res, 405, { error: 'method-not-allowed' });
  } catch (e) {
    console.error('push error', e && e.name, e && e.message);
    return L.send(res, 500, { error: 'storage-error' });
  }
};
module.exports.message = message;
