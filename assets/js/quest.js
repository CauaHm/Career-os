/* Career OS — meta diária, sequência e a ilha (parte de regras e interface; o 3D está em world.js).
   Tudo fica em state.study e vai junto na sincronização:
     days[AAAA-MM-DD] = { p: pontos, ok: meta batida, fz: congelado, rs: folga, rp: recuperado, w, d }
     coins, freezes, goal, rest (dia da semana de folga, -1 = nenhum), vit (vitalidade 0–100),
     settled (último dia fechado), lost (sequência que ainda dá para recuperar), bet (aposta em andamento)
   Antes de `since` vale a regra antiga: qualquer atividade no dia mantinha a sequência. */
(function () {
  'use strict';

  const App = () => window.CareerApp;
  const $ = (s, r = document) => r.querySelector(s);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const svg = (n, c) => App().svg(n, c);
  const plural = (n, a, b) => `${n} ${n === 1 ? a : b}`;

  const GOALS = [[30, 'Leve', '1 Pomodoro e alguns cards'], [60, 'Normal', '2 Pomodoros e uma revisão'], [120, 'Intensa', 'cerca de 2 horas de estudo']];
  const COST = { freeze: 40, repair: 80, bet: 50 };
  const BET_DAYS = 7, BET_PRIZE = 120, MAX_FREEZES = 2, REPAIR_DAYS = 2;
  const MILESTONES = { 3: 15, 7: 40, 14: 60, 30: 120, 50: 150, 100: 300, 200: 500, 365: 1000 };
  /* limite por dia do que é fácil de repetir */
  const CAP = { note: 40, sketch: 15 };

  const pad = n => String(n).padStart(2, '0');
  const iso = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const dateOf = k => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d, 12); };
  const shift = (k, n) => { const d = dateOf(k); d.setDate(d.getDate() + n); return iso(d); };
  const diff = (a, b) => Math.round((dateOf(b) - dateOf(a)) / 86400000);

  function S() {
    const s = App().state();
    if (!s.study) s.study = {};
    const t = s.study;
    if (!t.since) Object.assign(t, { since: iso(), goal: 60, rest: -1, coins: 30, freezes: 1, vit: 70, settled: shift(iso(), -1), best: 0, xp: 0, pet: 'Broto' });
    t.days = t.days || {};
    return t;
  }
  const day = k => { const d = S().days; return d[k] || (d[k] = { p: 0 }); };

  /* ----------------------------------------------------------------------
     Sequência
     ---------------------------------------------------------------------- */
  function streakAt(end) {
    const t = S(), legacy = new Set(App().state().activity || []);
    let n = 0, k = end;
    for (let guard = 0; guard < 4000; guard++, k = shift(k, -1)) {
      const d = t.days[k];
      if (d && d.ok) { n++; continue; }
      if (d && (d.fz || d.rs || d.rp)) continue;
      if (k < t.since) { if (legacy.has(k)) { n++; continue; } break; }
      if (k > t.settled) continue;            // dia ainda não fechado (esperando a nuvem)
      break;
    }
    return n;
  }
  const streak = () => streakAt(iso());

  /* Fecha os dias que passaram: folga e congelamento seguram; sem eles, a sequência cai. */
  function settle() {
    const t = S(), today = iso();
    if (t.lost && (diff(t.lost.day, today) > REPAIR_DAYS || (t.days[t.lost.day] || {}).ok)) t.lost = null;
    const yesterday = shift(today, -1);
    if (t.settled >= yesterday) { t.streakNow = streak(); return; }
    let used = 0, broke = null;
    if (diff(t.settled, yesterday) > 400) t.settled = shift(yesterday, -400);
    for (let k = shift(t.settled, 1); k <= yesterday; k = shift(k, 1)) {
      const d = day(k), before = streakAt(shift(k, -1));
      if (!d.ok) {
        if (t.rest >= 0 && dateOf(k).getDay() === t.rest) d.rs = 1;
        else if (before > 0 && t.freezes > 0) { t.freezes--; d.fz = 1; used++; }
        else {
          if (before > 0) broke = { n: before, day: k };
          t.vit = Math.max(0, t.vit - (before > 0 ? 25 : 15));
        }
      }
      t.settled = k;
    }
    let lostBet = false;
    if (broke) {
      t.lost = diff(broke.day, today) <= REPAIR_DAYS ? broke : null;
      if (t.bet) { t.bet = null; lostBet = true; }
    }
    t.streakNow = streak();
    App().persist();
    if (used) setTimeout(() => App().toast('Congelamento usado', `Sua sequência de ${plural(t.streakNow, 'dia', 'dias')} foi salva. ${t.freezes ? `Resta ${t.freezes}.` : 'Não resta nenhum.'}`, { icon: 'snow', color: '#8fd3ff', duration: 6000 }), 1800);
    if (broke) setTimeout(() => showBroken(broke, lostBet), 1600);
  }

  function repairable() {
    const t = S();
    return t.lost && diff(t.lost.day, iso()) <= REPAIR_DAYS ? t.lost : null;
  }
  function repair() {
    const t = S(), l = repairable();
    if (!l) return;
    for (let k = l.day; k < iso(); k = shift(k, 1)) { const d = day(k); if (!d.ok) d.rp = 1; }
    t.lost = null;
    t.vit = Math.min(100, t.vit + 20);
    t.streakNow = streak();
    App().persist(); App().refresh();
    App().toast('Sequência recuperada', `${plural(t.streakNow, 'dia', 'dias')} de volta. Não deixe cair de novo.`, { icon: 'flame', color: '#ffc46b', duration: 5000 });
    if (window.FX) window.FX.celebrate(1.4);
  }

  /* ----------------------------------------------------------------------
     Pontos
     ---------------------------------------------------------------------- */
  function award(kind, pts) {
    const t = S(), k = iso(), d = day(k);
    if (CAP[kind] && pts > 0) {
      const key = kind === 'note' ? 'w' : 'd';
      const room = CAP[kind] - (d[key] || 0);
      pts = Math.min(pts, room);
      if (pts <= 0) return;
      d[key] = (d[key] || 0) + pts;
      t.xp = (t.xp || 0) + pts;               // notas e desenhos não têm outro XP
    }
    const before = d.p || 0;
    d.p = Math.max(0, before + pts);
    if (kind === 'focus') t.coins += 2;
    if (!d.ok && d.p >= t.goal) reachGoal(d);
    if (d.ok && before < t.goal * 2 && d.p >= t.goal * 2 && !d.x2) {
      d.x2 = 1; t.coins += 5;
      if (repairable()) repair();
      else App().toast('Meta em dobro', '+5 cristais', { icon: 'gem', color: '#8fd3ff' });
    }
    render();
  }
  function reachGoal(d) {
    const t = S();
    d.ok = 1;
    let coins = 10;
    const n = streak();
    if (MILESTONES[n]) coins += MILESTONES[n];
    if (t.bet && Object.keys(t.days).filter(k => k >= t.bet.start && t.days[k].ok).length >= BET_DAYS) {
      coins += BET_PRIZE; t.bet = null;
      setTimeout(() => App().toast('Aposta vencida', `+${BET_PRIZE} cristais`, { icon: 'gem', color: '#6dffb0', duration: 5000 }), 3200);
    }
    t.coins += coins;
    t.vit = Math.min(100, t.vit + 20);
    t.best = Math.max(t.best || 0, n);
    t.streakNow = n;
    goalPop(n, coins, !!MILESTONES[n]);
    if (window.CareerWorld) window.CareerWorld.cheer();
  }

  /* ----------------------------------------------------------------------
     Mascote (SVG)
     ---------------------------------------------------------------------- */
  function mood() {
    const t = S(), d = t.days[iso()] || {}, h = new Date().getHours();
    if (d.ok) return 'happy';
    if (t.vit < 30) return 'sad';
    if (streak() > 0 && h >= 18) return 'worried';
    if (h < 6) return 'sleepy';
    return 'calm';
  }
  function petSvg(m = mood(), cls = '') {
    const v = S().vit / 100, leaf = `hsl(${40 + 100 * v} ${45 + 25 * v}% ${42 + 14 * v}%)`;
    const droop = m === 'sad' ? 42 : m === 'worried' ? 16 : 0;
    const eye = { happy: '<path d="M38 62q5-7 10 0M72 62q5-7 10 0"/>', sleepy: '<path d="M38 60q5 5 10 0M72 60q5 5 10 0"/>',
      sad: '<circle cx="43" cy="62" r="4" class="f"/><circle cx="77" cy="62" r="4" class="f"/><path d="M36 53l10-4M84 53l-10-4"/>' }[m]
      || '<circle cx="43" cy="60" r="5" class="f"/><circle cx="77" cy="60" r="5" class="f"/><circle cx="45" cy="58" r="1.7" fill="#fff" stroke="none"/><circle cx="79" cy="58" r="1.7" fill="#fff" stroke="none"/>';
    const mouth = { happy: '<path d="M52 70q8 11 16 0z" class="f"/>', sad: '<path d="M53 77q7-7 14 0"/>', worried: '<path d="M54 74h12"/>', sleepy: '<circle cx="60" cy="73" r="2.6" class="f"/>' }[m] || '<path d="M54 71q6 5 12 0"/>';
    return `<svg class="pet pet-${m} ${cls}" viewBox="0 0 120 112" aria-hidden="true">
      <ellipse cx="60" cy="105" rx="30" ry="4" fill="#000" opacity=".28"/>
      <g class="pet-body"><g transform="rotate(${droop} 60 34)"><path d="M60 36V20" stroke="${leaf}" stroke-width="4" stroke-linecap="round"/><path d="M60 22C46 22 39 13 38 3c13-1 22 6 22 19zM60 22c1-11 9-17 22-15-1 11-9 17-22 15z" fill="${leaf}"/></g>
      <path d="M60 32c25 0 38 18 38 40 0 20-15 32-38 32S22 92 22 72c0-22 13-40 38-40z" fill="#8ff0e0"/><path d="M60 104c23 0 38-12 38-32 0-5-1-10-2-14-3 22-17 33-40 33-15 0-26-5-32-13 3 17 17 26 36 26z" fill="#4fc4bd" opacity=".55"/>
      <ellipse cx="34" cy="71" rx="6" ry="3.6" fill="#ff8fb8" opacity=".6"/><ellipse cx="86" cy="71" rx="6" ry="3.6" fill="#ff8fb8" opacity=".6"/>
      <g class="face">${eye}${mouth}</g></g></svg>`;
  }

  function line() {
    const t = S(), d = t.days[iso()] || { p: 0 }, n = streak(), left = Math.max(0, t.goal - (d.p || 0)), h = new Date().getHours();
    if (d.ok) return d.x2 ? 'Meta em dobro. Hoje foi grande.' : `Meta batida. ${repairable() ? `Chegue a ${t.goal * 2} pontos e a sequência de ${repairable().n} dias volta.` : 'O que vier agora é bônus.'}`;
    if (repairable()) return `Sua sequência de ${repairable().n} dias caiu, mas ainda dá para recuperar.`;
    if (n > 0 && h >= 18) return `${plural(n, 'dia', 'dias')} em jogo. Faltam ${left} pontos até a meia-noite.`;
    if (t.vit < 30) return 'A ilha está secando. Um dia de meta já traz o verde de volta.';
    if (d.p > 0) return `Faltam ${left} pontos para a meta.`;
    return n > 0 ? `${plural(n, 'dia', 'dias')} seguidos. Comece por algo pequeno.` : 'Bata a meta hoje e comece uma sequência.';
  }
  function timeLeft() {
    const now = new Date(), end = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
    const m = Math.floor((end - now) / 60000);
    return `${Math.floor(m / 60)}h${pad(m % 60)}`;
  }

  function goalPop(n, coins, milestone) {
    const el = document.createElement('div');
    el.className = 'goal-pop';
    el.setAttribute('role', 'status');
    el.innerHTML = `${petSvg('happy')}<div><small>Meta de hoje batida</small><b>${svg('flame')}${plural(n, 'dia', 'dias')}</b><span>+${coins} cristais${milestone ? ' · marco da sequência' : ''}</span></div>`;
    document.body.appendChild(el);
    if (window.FX) window.FX.celebrate(milestone ? 2 : 1.2);
    setTimeout(() => { el.classList.add('out'); setTimeout(() => el.remove(), 500); }, 4200);
  }
  function showBroken(b, lostBet) {
    const t = S(), can = t.coins >= COST.repair;
    App().openModal(`
      <div class="broken">${petSvg('sad')}</div>
      <h2 class="modal-title" id="modalTitle">Sua sequência de ${plural(b.n, 'dia', 'dias')} caiu</h2>
      <p class="modal-lede">Você ficou sem bater a meta em ${dateOf(b.day).toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' })}, e não havia congelamento guardado.${lostBet ? ' A aposta em andamento também foi perdida.' : ''}</p>
      ${repairable() ? `<p class="modal-lede">Para recuperar: use ${COST.repair} cristais (você tem ${t.coins}) ou faça o dobro da meta hoje, ${t.goal * 2} pontos.</p>` : '<p class="modal-lede">O prazo para recuperar já passou. A ilha continua sua: comece uma nova hoje.</p>'}
      <div class="modal-actions"><button class="btn btn-ghost" data-action="close-modal">Vou estudar</button>${repairable() ? `<button class="btn btn-primary" data-action="q-repair" ${can ? '' : 'disabled'}>${svg('gem')}Recuperar por ${COST.repair}</button>` : ''}</div>`);
  }

  /* ----------------------------------------------------------------------
     O que a ilha mostra (derivado do que você já estudou)
     ---------------------------------------------------------------------- */
  function facts() {
    const s = App().state(), m = App().model(), t = S();
    const n = window.CareerNotes ? window.CareerNotes.stats() : { notes: 0, draws: 0 };
    return {
      pomos: Object.values(s.pomodoros || {}).reduce((a, b) => a + b, 0),
      reviews: (s.flash && s.flash.total) || 0,
      notes: n.notes, draws: n.draws, topics: m.done, topicsTotal: m.total, english: m.english,
      streak: m.streak, best: Math.max(t.best || 0, m.streak), vit: t.vit, ok: !!(t.days[iso()] || {}).ok, mood: mood()
    };
  }
  const UNLOCKS = [
    { id: 'tent', name: 'Barraca', by: 'best', n: 3, how: 'dias de sequência' },
    { id: 'lamps', name: 'Lampiões', by: 'notes', n: 5, how: 'notas escritas' },
    { id: 'mill', name: 'Moinho', by: 'best', n: 7, how: 'dias de sequência' },
    { id: 'lake', name: 'Lago', by: 'reviews', n: 200, how: 'flashcards revisados' },
    { id: 'scope', name: 'Telescópio', by: 'draws', n: 5, how: 'desenhos' },
    { id: 'balloon', name: 'Balão', by: 'best', n: 14, how: 'dias de sequência' },
    { id: 'library', name: 'Biblioteca', by: 'notes', n: 30, how: 'notas escritas' },
    { id: 'moon', name: 'Segunda lua', by: 'pomos', n: 50, how: 'Pomodoros' },
    { id: 'whale', name: 'Baleia do céu', by: 'best', n: 30, how: 'dias de sequência' }
  ];
  function worldData() {
    const f = facts();
    return Object.assign(f, {
      trees: Math.min(70, 2 + f.pomos), flowers: Math.min(140, Math.floor(f.reviews / 10)),
      rocket: f.topicsTotal ? f.topics / f.topicsTotal : 0,
      has: Object.fromEntries(UNLOCKS.map(u => [u.id, f[u.by] >= u.n]))
    });
  }

  /* ----------------------------------------------------------------------
     Interface
     ---------------------------------------------------------------------- */
  const ring = (r, ratio, cls) => { const c = 2 * Math.PI * r; return `<circle class="${cls}" cx="50%" cy="50%" r="${r}" style="stroke-dasharray:${c.toFixed(1)};stroke-dashoffset:${(c * (1 - Math.max(0, Math.min(1, ratio)))).toFixed(1)}"/>`; };
  function put(el, html) { if (el && el._html !== html) { el._html = html; el.innerHTML = html; } }

  function render() {
    if (!App()) return;
    const t = S(), d = t.days[iso()] || { p: 0 }, n = streak(), ratio = (d.p || 0) / t.goal, m = mood();
    const risk = !d.ok && n > 0 && new Date().getHours() >= 18;
    const chip = $('#questChip');
    if (chip) {
      chip.classList.toggle('lit', !!d.ok);
      chip.classList.toggle('risk', risk);
      chip.setAttribute('aria-label', `Sequência de ${plural(n, 'dia', 'dias')}. ${d.p || 0} de ${t.goal} pontos hoje.`);
      put(chip, `<span class="qc-ring"><svg viewBox="0 0 30 30" aria-hidden="true">${ring(12.5, 1, 'ring-track')}${ring(12.5, ratio, 'ring-fill')}</svg>${svg('flame')}</span><b>${n}</b>`);
    }
    put($('#questCard'), `
      <button class="qk-pet" data-action="q-poke" aria-label="${esc(t.pet)}">${petSvg(m)}</button>
      <div class="qk-main">
        <div class="qk-top"><h2>${d.ok ? 'Meta de hoje batida' : 'Meta de hoje'}</h2><span><b>${d.p || 0}</b> / ${t.goal} pontos</span></div>
        <div class="qk-bar${d.ok ? ' ok' : ''}"><span style="width:${Math.min(100, ratio * 100).toFixed(1)}%"></span></div>
        <p>${esc(line())}</p>
      </div>
      <div class="qk-side">
        <div class="qk-stat flame${d.ok ? ' lit' : ''}">${svg('flame')}<b>${n}</b><small>${n === 1 ? 'dia' : 'dias'}</small></div>
        <div class="qk-stat ice">${svg('snow')}<b>${t.freezes}</b><small>congel.</small></div>
        <div class="qk-stat gem">${svg('gem')}<b>${t.coins}</b><small>cristais</small></div>
      </div>
      <div class="qk-actions">
        ${d.ok ? '' : `<button class="btn btn-primary" data-action="q-focus">${svg('play')}Focar 25 min</button>`}
        ${repairable() ? `<button class="btn btn-ghost" data-action="q-repair" ${t.coins >= COST.repair ? '' : 'disabled'}>${svg('gem')}Recuperar por ${COST.repair}</button>` : ''}
        <button class="btn btn-ghost" data-go="world">${svg('island')}Ver a ilha</button>
      </div>`);
    const card = $('#questCard');
    if (card) card.classList.toggle('risk', risk);
    if (App().current() === 'world') renderWorld();
  }

  function renderWorld() {
    const t = S(), d = t.days[iso()] || { p: 0 }, n = streak(), f = facts();
    put($('#worldHud'), `
      <div class="wh-name"><b>Ilha de ${esc(t.pet)}</b><button class="wh-edit" data-action="q-rename" aria-label="Mudar o nome do mascote">${svg('pen')}</button></div>
      <div class="wh-vit"><span>Vitalidade</span><div class="wh-bar"><i style="width:${t.vit}%;background:${t.vit < 30 ? 'var(--danger)' : t.vit < 60 ? 'var(--amber)' : 'var(--green)'}"></i></div><b>${t.vit}%</b></div>`);
    put($('#worldSay'), esc(line()));

    const bd = t.bet ? Object.keys(t.days).filter(k => k >= t.bet.start && t.days[k].ok).length : 0;
    const l = repairable();
    put($('#worldStreak'), `
      <div class="ws-head"><div class="ws-flame${d.ok ? ' lit' : ''}">${svg('flame')}<b>${n}</b></div>
        <div><h3>${n === 1 ? 'dia' : 'dias'} de sequência</h3><p>${d.ok ? 'Garantida por hoje' : `Fecha em ${timeLeft()}`} · recorde ${plural(f.best, 'dia', 'dias')}</p></div></div>
      <div class="ws-week">${week()}</div>
      <div class="ws-rows">
        <div class="ws-row"><span class="ws-ic ice">${svg('snow')}</span><div><b>Congelamento · ${t.freezes} de ${MAX_FREEZES}</b><small>Segura a sequência se você faltar um dia.</small></div>
          <button class="btn btn-ghost btn-sm" data-action="q-freeze" ${t.freezes < MAX_FREEZES && t.coins >= COST.freeze ? '' : 'disabled'}>${t.freezes >= MAX_FREEZES ? 'Cheio' : `${svg('gem')}${COST.freeze}`}</button></div>
        ${t.bet ? `<div class="ws-row on"><span class="ws-ic">${svg('target')}</span><div><b>Aposta: ${bd} de ${BET_DAYS} dias</b><small>${t.bet.stake} cristais em jogo. Se a sequência cair, você perde.</small></div></div>`
        : `<div class="ws-row"><span class="ws-ic">${svg('target')}</span><div><b>Apostar em 7 dias</b><small>Bata a meta em 7 dias sem quebrar e receba ${BET_PRIZE}.</small></div>
          <button class="btn btn-ghost btn-sm" data-action="q-bet" ${t.coins >= COST.bet ? '' : 'disabled'}>${svg('gem')}${COST.bet}</button></div>`}
        ${l ? `<div class="ws-row on"><span class="ws-ic">${svg('rotate')}</span><div><b>Recuperar ${plural(l.n, 'dia', 'dias')}</b><small>Ou faça ${t.goal * 2} pontos hoje.</small></div><button class="btn btn-primary btn-sm" data-action="q-repair" ${t.coins >= COST.repair ? '' : 'disabled'}>${svg('gem')}${COST.repair}</button></div>` : ''}
      </div>
      <p class="ws-coins">${svg('gem')}Você tem <b>${t.coins}</b> cristais. Meta batida vale 10; Pomodoro, 2; marcos da sequência, mais.</p>`);

    put($('#worldGrow'), `
      <h3>Como a ilha cresce</h3>
      <ul class="wg-list">
        <li><i style="--c:#6dd68f"></i><b>${Math.min(70, 2 + f.pomos)}</b> árvores <small>uma por Pomodoro</small></li>
        <li><i style="--c:#ff9ed0"></i><b>${Math.min(140, Math.floor(f.reviews / 10))}</b> flores <small>uma a cada 10 flashcards</small></li>
        <li><i style="--c:#c9d4ff"></i><b>${Math.round(f.topicsTotal ? f.topics / f.topicsTotal * 100 : 0)}%</b> do foguete <small>avança com o roadmap</small></li>
        <li><i style="--c:#ffb35c"></i>Fogueira <small>cresce com a sequência</small></li>
      </ul>
      <h3>Para desbloquear</h3>
      <ul class="wu-list">${UNLOCKS.map(u => { const v = f[u.by], on = v >= u.n; return `<li class="${on ? 'on' : ''}"><span>${svg(on ? 'check' : 'lock')}</span><div><b>${u.name}</b><small>${on ? 'Na ilha' : `${v} de ${u.n} ${u.how}`}</small>${on ? '' : `<div class="wu-bar"><i style="width:${Math.min(100, v / u.n * 100)}%"></i></div>`}</div></li>`; }).join('')}</ul>`);

    put($('#worldGoal'), `
      <h3>Meta diária</h3>
      <div class="wq-goals" role="group" aria-label="Meta diária">${GOALS.map(([p, name, how]) => `<button data-action="q-goal" data-g="${p}" class="${t.goal === p ? 'on' : ''}" aria-pressed="${t.goal === p}"><b>${name}</b><span>${p} pontos</span><small>${how}</small></button>`).join('')}</div>
      <label class="wq-rest"><span>Dia de folga fixo<small>Nesse dia a sequência não cai.</small></span>
        <select id="questRest">${[[-1, 'Nenhum'], [0, 'Domingo'], [1, 'Segunda'], [2, 'Terça'], [3, 'Quarta'], [4, 'Quinta'], [5, 'Sexta'], [6, 'Sábado']].map(([v, x]) => `<option value="${v}" ${t.rest === v ? 'selected' : ''}>${x}</option>`).join('')}</select></label>
      <div class="wq-rest"><span>Lembrete à noite<small id="pushInfo">${pushInfo()}</small></span><button class="btn btn-ghost btn-sm" data-action="q-push" ${pushState === 'busy' || pushState === 'no' ? 'disabled' : ''}>${pushState === 'on' ? 'Desligar' : 'Ligar'}</button></div>
      <details class="wq-table"><summary>Quanto vale cada coisa</summary><table><tbody>
        ${[['Pomodoro completo', 25], ['Tópico do roadmap', 20], ['Desafio do dia', 50], ['Extra do dia', 30], ['Check-up técnico', 20], ['Prática de inglês', 15], ['Tarefa do dia', 10], ['Revisão de tópico', 5], ['Flashcard', 1], ['A cada 10 palavras em notas', `1 (até ${CAP.note})`], ['Desenho', `5 (até ${CAP.sketch})`]].map(([a, b]) => `<tr><td>${a}</td><td>${b}</td></tr>`).join('')}</tbody></table></details>`);
    const sel = $('#questRest');
    if (sel) sel.onchange = () => { t.rest = +sel.value; App().persist(); };
    if (window.CareerWorld) window.CareerWorld.update(worldData());
  }
  function week() {
    const t = S(), today = iso(), mon = shift(today, -((new Date().getDay() + 6) % 7)), legacy = new Set(App().state().activity || []);
    return ['S', 'T', 'Q', 'Q', 'S', 'S', 'D'].map((l, i) => {
      const k = shift(mon, i), d = t.days[k] || {};
      const c = d.ok || (k < t.since && legacy.has(k)) ? 'ok' : d.fz ? 'fz' : d.rs ? 'rs' : d.rp ? 'rp' : k > today ? 'future' : k === today ? 'now' : 'miss';
      const lab = { ok: 'meta batida', fz: 'congelado', rs: 'folga', rp: 'recuperado', future: '', now: 'hoje', miss: 'sem meta' }[c];
      return `<span class="${c}" title="${lab}"><small>${l}</small><i>${{ ok: svg('flame'), fz: svg('snow'), rs: svg('coffee'), rp: svg('rotate') }[c] || ''}</i></span>`;
    }).join('');
  }

  function open() { renderWorld(); if (window.CareerWorld) window.CareerWorld.mount($('#worldStage'), worldData()); checkPush(); }

  /* ----------------------------------------------------------------------
     Lembrete por notificação
     ---------------------------------------------------------------------- */
  let pushState = 'off', pushSub = null;
  const canPush = 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
  const pushInfo = () => pushState === 'on' ? 'Ligado neste aparelho: avisa por volta das 19h se faltar a meta.'
    : !App().account() ? 'Entre na sua conta para ligar.'
    : !canPush ? (/iPhone|iPad/.test(navigator.userAgent) ? 'No iPhone, adicione o app à Tela de Início primeiro.' : 'Este navegador não tem suporte.')
    : Notification.permission === 'denied' ? 'As notificações deste site estão bloqueadas no navegador.' : 'Avisa por volta das 19h se faltar a meta.';
  async function checkPush() {
    if (!canPush || !App().account()) pushState = 'no';
    else {
      const reg = await navigator.serviceWorker.getRegistration();
      pushSub = reg && await reg.pushManager.getSubscription();
      pushState = pushSub ? 'on' : Notification.permission === 'denied' || !reg ? 'no' : 'off';
    }
    if (App().current() === 'world') renderWorld();
  }
  async function togglePush() {
    if (pushState === 'busy') return;
    const was = pushState;
    pushState = 'busy'; renderWorld();
    const api = async body => { const r = await fetch('/api/push', body ? { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) } : {}); if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); };
    try {
      if (was === 'on') { await api({ remove: pushSub.endpoint }); await pushSub.unsubscribe(); }
      else if (await Notification.requestPermission() === 'granted') {
        const { key } = await api();
        const raw = Uint8Array.from(atob(key.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
        const reg = await navigator.serviceWorker.ready;
        const sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: raw });
        await api({ sub: sub.toJSON() });
      }
    } catch (e) { App().toast('Não foi possível mudar o lembrete', navigator.onLine ? 'Tente de novo em instantes.' : 'Você está sem conexão.', { icon: 'x', color: '#ff7a8f' }); }
    pushState = 'off';
    checkPush();
  }

  /* ---------------------------------------------------------------------- */
  const PHRASES = ['Bora mais um?', 'Gostei desse ritmo.', 'Cada Pomodoro planta uma árvore.', 'Anota isso, vai esquecer.', 'Já revisou os cards hoje?', 'Um pouco por dia.'];
  const spend = (cost, fn, title, msg) => { const t = S(); if (t.coins < cost) return; t.coins -= cost; fn(t); App().persist(); App().refresh(); App().toast(title, msg, { icon: 'gem', color: '#8fd3ff' }); };
  const actions = {
    'q-focus': () => App().startFocus(),
    'q-poke': el => { const p = $('.pet', el); if (p) { p.classList.remove('hop'); void p.getBoundingClientRect(); p.classList.add('hop'); } if (window.FX) window.FX.floatText(el, PHRASES[Math.floor(Math.random() * PHRASES.length)], '#8ff0e0'); },
    'q-freeze': () => { if (S().freezes < MAX_FREEZES) spend(COST.freeze, t => { t.freezes++; }, 'Congelamento guardado', 'Ele é usado sozinho no dia em que você faltar.'); },
    'q-bet': () => { if (!S().bet) spend(COST.bet, t => { t.bet = { stake: COST.bet, start: (t.days[iso()] || {}).ok ? shift(iso(), 1) : iso() }; }, 'Aposta feita', `${BET_DAYS} dias de meta sem quebrar.`); },
    'q-repair': () => { const t = S(); if (!repairable() || t.coins < COST.repair) return; t.coins -= COST.repair; App().closeModal(); repair(); },
    'q-goal': el => { const t = S(), d = day(iso()); t.goal = +el.dataset.g; if (!d.ok && d.p >= t.goal) reachGoal(d); App().persist(); App().refresh(); },
    'q-push': togglePush,
    'q-rename': () => {
      App().openModal(`<h2 class="modal-title" id="modalTitle">Nome do mascote</h2><form id="petForm"><input class="sync-input" id="petName" maxlength="24" value="${esc(S().pet)}" aria-label="Nome do mascote" data-autofocus><div class="modal-actions"><button type="button" class="btn btn-ghost" data-action="close-modal">Cancelar</button><button class="btn btn-primary">Salvar</button></div></form>`);
      $('#petForm').onsubmit = e => { e.preventDefault(); const v = $('#petName').value.trim(); if (v) { S().pet = v; App().persist(); } App().closeModal(); render(); };
    }
  };
  setInterval(() => { if (!document.hidden) render(); }, 60000);

  window.CareerQuest = { streak, settle, award, render, open, actions, worldData, S, close: () => window.CareerWorld && window.CareerWorld.unmount() };
})();
