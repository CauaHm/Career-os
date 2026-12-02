/* Career OS — testes por tópico, prova do módulo e revisão espaçada de perguntas.
   Banco de perguntas: a pergunta da lição (assets/lessons/<fase>.js, campo q) + 4 de assets/quiz/<fase>.js.
   Estado (sincronizado):
     state.qz[fase:tópico] = { b: melhor nota, l: última, n: tentativas, at }   teste do tópico (0–5)
     state.qx[fase]        = { b, l, n, at }                                    prova do módulo (%)
     state.qs[idPergunta]  = [vencimento(dia), intervalo, facilidade×100, revisões, lapsos]
     state.qsNew           = { day, n }  perguntas novas introduzidas hoje
     state.qsTotal         = total de respostas na revisão espaçada
   Entram na revisão as perguntas dos tópicos estudados (checklist) ou já testados. */
(function () {
  'use strict';

  const App = () => window.CareerApp;
  const $ = (s, r = document) => r.querySelector(s);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const svg = n => App().svg(n);
  const md = s => App().md(String(s || ''));
  const D = () => App().data;
  const dayOf = ms => Math.floor((ms - new Date(ms).getTimezoneOffset() * 60000 - 4 * 3600000) / 86400000);
  const today = () => dayOf(Date.now());
  const NEW_PER_DAY = 12, SESSION_MAX = 40, EXAM_SIZE = 15, MASTER = 4;

  function S() {
    const s = App().state();
    s.qz = s.qz || {}; s.qx = s.qx || {}; s.qs = s.qs || {}; s.qsTotal = s.qsTotal || 0;
    if (!s.qsNew || s.qsNew.day !== today()) s.qsNew = { day: today(), n: 0 };
    return s;
  }
  const tkey = (m, t) => `${D().months[m].id}:${t}`;

  /* ---------------- banco de perguntas ---------------- */
  window.CareerQuizData = window.CareerQuizData || {};
  const banks = {};
  const scripts = {};
  function loadScript(src) {
    if (!scripts[src]) scripts[src] = new Promise((res, rej) => {
      const el = document.createElement('script');
      el.src = src; el.async = true;
      el.onload = () => res(); el.onerror = () => { delete scripts[src]; rej(new Error(src)); };
      document.head.appendChild(el);
    });
    return scripts[src];
  }
  async function bank(m) {
    const ph = D().months[m];
    if (banks[ph.id]) return banks[ph.id];
    const [lessons] = await Promise.all([App().lessons(ph.id).catch(() => null), loadScript(`assets/quiz/${ph.id}.js`).catch(() => null)]);
    const extra = window.CareerQuizData[ph.id] || [];
    banks[ph.id] = ph.tasks.map((title, t) => {
      const list = [];
      const L = lessons && lessons[t];
      if (L && L.q) list.push({ q: L.q.q, o: L.q.o, a: L.q.a, e: L.q.e });
      (extra[t] || []).forEach(x => list.push({ q: x[0], o: x[1], a: x[2], e: x[3] }));
      return list.map((x, k) => Object.assign(x, { id: `${ph.id}:${t}:${k}`, m, t, title }));
    });
    return banks[ph.id];
  }
  const eligible = (m, t) => !!(App().state().checks[tkey(m, t)] || S().qz[tkey(m, t)]);

  async function pool(scope) {
    const ms = scope == null ? D().months.map((_, i) => i) : [scope];
    const out = [];
    for (const m of ms) {
      if (!D().months[m].tasks.some((_, t) => eligible(m, t))) continue;
      const b = await bank(m);
      b.forEach((qs, t) => { if (eligible(m, t)) out.push(...qs); });
    }
    return out;
  }
  async function counts(scope) {
    const p = await pool(scope);
    const d = today(), s = S();
    const due = p.filter(q => s.qs[q.id] && s.qs[q.id][0] <= d).length;
    const fresh = p.filter(q => !s.qs[q.id]).length;
    return { due, neu: Math.min(fresh, Math.max(0, NEW_PER_DAY - s.qsNew.n)), pool: p.length, fresh };
  }

  /* ---------------- agendamento ---------------- */
  function schedule(id, g) {
    const s = S(), d = today();
    const cur = s.qs[id];
    let next;
    if (!cur) {
      const ivl = [0, 1, 1, 3, 7][g];
      next = [d + ivl, ivl, g === 1 ? 230 : g === 4 ? 265 : 250, 1, g === 1 ? 1 : 0];
      s.qsNew.n++;
    } else {
      let [, i, e, r, l] = cur;
      r++;
      if (g === 1) { l++; e = Math.max(130, e - 20); i = 1; }
      else if (g === 2) { i = Math.max(i + 1, Math.round(i * 1.2)); e = Math.max(130, e - 15); }
      else if (g === 3) i = Math.max(i + 1, Math.round(i * e / 100));
      else { i = Math.max(i + 2, Math.round(i * e / 100 * 1.3)); e += 15; }
      i = Math.min(3650, i);
      next = [d + i, i, e, r, l];
    }
    s.qs[id] = next;
    s.qsTotal++;
    return next;
  }
  function preview(id, g) {
    const cur = S().qs[id];
    if (!cur) return [0, 1, 1, 3, 7][g];
    const [, i, e] = cur;
    if (g === 1) return 1;
    if (g === 2) return Math.max(i + 1, Math.round(i * 1.2));
    if (g === 3) return Math.max(i + 1, Math.round(i * e / 100));
    return Math.max(i + 2, Math.round(i * e / 100 * 1.3));
  }
  const fmtDays = n => n < 31 ? `${n}d` : n < 365 ? `${Math.round(n / 30)}m` : `${(n / 365).toFixed(1).replace('.0', '')}a`;
  /* Primeira vez que a pergunta aparece (teste ou prova) já a coloca na revisão. */
  function seed(q, ok) { if (!S().qs[q.id]) schedule(q.id, ok ? 3 : 1); }

  /* ---------------- cartão de pergunta (compartilhado) ---------------- */
  function shuffleIdx(n) { const a = [...Array(n).keys()]; for (let i = n - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
  function cardHtml(q, pos, total, label, order) {
    return `
      <div class="qz-card">
        <div class="qz-top"><span class="qz-topic">${esc(label)}</span><span class="qz-count">${pos}/${total}</span></div>
        <div class="qz-bar"><span style="width:${Math.round((pos - 1) / total * 100)}%"></span></div>
        <div class="qz-q">${md(q.q)}</div>
        <div class="quiz-options">${order.map((oi, k) => `<button class="quiz-opt" data-qo="${oi}"><span class="quiz-key">${'ABCD'[k]}</span><span>${md(q.o[oi])}</span></button>`).join('')}</div>
        <div class="qz-fb" hidden></div>
        <div class="qz-actions"></div>
      </div>`;
  }
  function reveal(box, q, chosen) {
    const ok = chosen === q.a;
    box.querySelectorAll('.quiz-opt').forEach(b => { const i = +b.dataset.qo; b.disabled = true; b.classList.add(i === q.a ? 'correct' : i === chosen ? 'wrong' : 'dim'); });
    const fb = box.querySelector('.qz-fb');
    fb.hidden = false;
    fb.className = 'qz-fb quiz-feedback ' + (ok ? 'ok' : 'bad');
    fb.innerHTML = `<b>${ok ? 'Correto!' : 'Não foi dessa vez.'}</b>${q.e ? `<p>${md(q.e)}</p>` : ''}`;
    return ok;
  }
  /* Teclas 1–4 / A–D escolhem a opção; Enter avança. */
  let keyTarget = null;
  document.addEventListener('keydown', e => {
    if (!keyTarget || !keyTarget.isConnected) return;
    const t = e.target;
    if (t && /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName)) return;
    if (document.querySelector('#modal:not([hidden]), #palette:not([hidden])')) return;
    const k = e.key.toLowerCase();
    const idx = '1234'.indexOf(k) >= 0 ? '1234'.indexOf(k) : 'abcd'.indexOf(k);
    const opts = keyTarget.querySelectorAll('.quiz-opt:not([disabled])');
    if (idx >= 0 && opts[idx] && !e.repeat) { e.preventDefault(); opts[idx].click(); return; }
    if ((k === 'enter' || k === ' ') && !e.repeat) { const nx = keyTarget.querySelector('[data-qz-next]'); if (nx) { e.preventDefault(); nx.click(); } }
  });

  /* ======================================================================
     Teste do tópico (dentro da lição)
     ====================================================================== */
  async function mountTopic(el, m, t) {
    const key = tkey(m, t);
    const render = () => {
      const r = S().qz[key];
      el.innerHTML = `
        <div class="qz-intro">
          <div class="qz-score ${r && r.b >= MASTER ? 'master' : ''}">${r ? `<b>${r.b}/5</b><span>${r.b >= MASTER ? '★ Dominado' : 'melhor nota'}</span>` : `<b>5</b><span>perguntas</span>`}</div>
          <div class="qz-intro-text">
            <p>${r ? `Última tentativa: <b>${r.l}/5</b> · ${r.n} tentativa${r.n > 1 ? 's' : ''}. Acerte 4 ou mais para marcar o tópico como dominado.` : 'Teste o que aprendeu: 5 perguntas com explicação. Acertando 4 ou mais, o tópico fica marcado como dominado.'}</p>
            <p class="qz-hint">As perguntas entram na sua revisão espaçada e voltam nos dias certos.</p>
          </div>
          <button class="btn btn-primary" data-qz-start>${svg('target')}${r ? 'Refazer teste' : 'Começar teste'}</button>
        </div>`;
      el.querySelector('[data-qz-start]').onclick = start;
    };
    const start = async () => {
      const qs = (await bank(m))[t] || [];
      if (!qs.length) { el.innerHTML = '<p class="wg-muted">Sem perguntas para este tópico.</p>'; return; }
      let i = 0, right = 0;
      const answers = [];
      const step = () => {
        const q = qs[i];
        el.innerHTML = cardHtml(q, i + 1, qs.length, 'Teste do tópico', shuffleIdx(q.o.length));
        keyTarget = el;
        el.querySelectorAll('.quiz-opt').forEach(b => b.onclick = () => {
          const ok = reveal(el, q, +b.dataset.qo);
          if (ok) right++;
          answers.push({ q, ok });
          seed(q, ok);
          if (ok && window.FX) window.FX.burstFrom(b, { count: 10, power: 4 });
          const last = i === qs.length - 1;
          el.querySelector('.qz-actions').innerHTML = `<button class="btn btn-primary" data-qz-next>${last ? 'Ver resultado' : 'Próxima'}${svg('arrowR')}</button>`;
          el.querySelector('[data-qz-next]').onclick = () => { i++; if (last) finish(); else step(); };
        });
      };
      const finish = () => {
        const s = S();
        const prev = s.qz[key];
        const wasMaster = prev && prev.b >= MASTER;
        s.qz[key] = { b: Math.max(prev ? prev.b : 0, right), l: right, n: (prev ? prev.n : 0) + 1, at: Date.now() };
        App().persist();
        const master = right >= MASTER;
        el.innerHTML = `
          <div class="qz-result ${master ? 'master' : ''}">
            <div class="qz-score ${master ? 'master' : ''}"><b>${right}/${qs.length}</b><span>${master ? '★ Dominado' : 'acertos'}</span></div>
            <div class="qz-result-text">
              <h4>${master ? 'Mandou bem!' : right >= 3 ? 'Quase lá.' : 'Vale revisar.'}</h4>
              <p>${master ? 'Tópico dominado. As perguntas voltam na revisão espaçada para fixar.' : 'Releia as seções acima, principalmente os pontos-chave, e tente de novo. As perguntas que errou voltam amanhã na revisão.'}</p>
              <ul class="qz-review-list">${answers.map(a => `<li class="${a.ok ? 'ok' : 'bad'}">${a.ok ? '✓' : '✗'} ${md(a.q.q)}</li>`).join('')}</ul>
            </div>
          </div>
          <div class="qz-actions"><button class="btn btn-ghost" data-qz-again>${svg('rotate')}Refazer</button><a class="btn btn-ghost" href="#/review/${D().months[m].id}">${svg('layers')}Revisar o módulo</a></div>`;
        el.querySelector('[data-qz-again]').onclick = start;
        if (master && !wasMaster) {
          App().toast('Tópico dominado', D().months[m].tasks[t], { icon: 'sparkle', color: '#ffc46b' });
          if (window.FX) window.FX.celebrate(1);
        }
        App().refresh();
      };
      step();
    };
    render();
  }

  /* ======================================================================
     Revisão espaçada (geral ou por módulo) e prova do módulo — view #/review
     ====================================================================== */
  let sess = null;
  async function openRoute(root, route) {
    const [kind, pid] = String(route).split('/');
    const m = pid ? D().months.findIndex(x => x.id === pid) : -1;
    if (kind === 'exam' && m >= 0) return startExam(root, m);
    return startReview(root, m >= 0 ? m : null);
  }
  function header(root, title, sub, back) {
    return `
      <div class="page-head reveal in-review">
        <div>
          <div class="eyebrow"><span class="eyebrow-dot"></span>${esc(sub)}</div>
          <h1 class="display">${title}</h1>
        </div>
        <div class="head-actions"><a class="btn btn-ghost" href="${back}">${svg('x')}Sair</a></div>
      </div>`;
  }

  async function startReview(root, m) {
    const label = m == null ? 'Revisão geral' : `Fase ${D().months[m].phase} · ${D().months[m].title}`;
    const back = m == null ? '#/daily' : '#/roadmap';
    root.innerHTML = header(root, 'Revisão <em>espaçada.</em>', label, back) + `<div class="qz-wrap" id="qzWrap"><p class="wg-muted">Carregando perguntas…</p></div>`;
    const p = await pool(m);
    const s = S(), d = today();
    const due = p.filter(q => s.qs[q.id] && s.qs[q.id][0] <= d).sort((a, b) => s.qs[a.id][0] - s.qs[b.id][0]);
    const fresh = p.filter(q => !s.qs[q.id]).slice(0, Math.max(0, NEW_PER_DAY - s.qsNew.n));
    const queue = [];
    let ni = 0;
    due.forEach((q, i) => { queue.push(q); if (i % 3 === 2 && ni < fresh.length) queue.push(fresh[ni++]); });
    while (ni < fresh.length) queue.push(fresh[ni++]);
    sess = { kind: 'review', m, queue: queue.slice(0, SESSION_MAX), done: 0, right: 0, again: new Set(), total: Math.min(queue.length, SESSION_MAX) };
    const wrap = $('#qzWrap', root);
    if (!sess.queue.length) {
      wrap.innerHTML = `<div class="fc-done"><div class="fc-done-ic">${svg('check')}</div><h2>Nada para revisar agora</h2>
        <p>${p.length ? 'Todas as perguntas estão em dia. Volte amanhã.' : 'Ainda não há perguntas na revisão: marque tópicos como estudados ou faça o teste de um tópico.'}</p>
        <a class="btn btn-primary" href="${back}">${svg('arrowR')}Voltar</a></div>`;
      return;
    }
    nextReview(wrap);
  }
  function nextReview(wrap) {
    const s = sess;
    const q = s.queue.shift();
    if (!q) return finishReview(wrap);
    const isNew = !S().qs[q.id];
    const label = `Fase ${D().months[q.m].phase} · ${q.title}${isNew ? ' · nova' : ''}`;
    wrap.innerHTML = cardHtml(q, s.done + 1, s.total + s.again.size, label, shuffleIdx(q.o.length));
    keyTarget = wrap;
    wrap.querySelectorAll('.quiz-opt').forEach(b => b.onclick = () => {
      const ok = reveal(wrap, q, +b.dataset.qo);
      const act = wrap.querySelector('.qz-actions');
      if (!ok) {
        schedule(q.id, 1);
        if (!s.again.has(q.id)) { s.again.add(q.id); s.queue.splice(Math.min(3, s.queue.length), 0, q); }
        act.innerHTML = `<button class="btn btn-primary" data-qz-next>Continuar${svg('arrowR')}</button><small class="qz-note">Ela volta daqui a pouco e de novo amanhã.</small>`;
        act.querySelector('[data-qz-next]').onclick = () => { s.done++; App().persist(); nextReview(wrap); };
        return;
      }
      if (window.FX) window.FX.burstFrom(b, { count: 10, power: 4 });
      act.innerHTML = `<div class="qz-grades">
        <button class="fc-grade g2" data-g="2"><b>Difícil</b><small>${fmtDays(preview(q.id, 2))}</small></button>
        <button class="fc-grade g3" data-g="3" data-qz-next><b>Bom</b><small>${fmtDays(preview(q.id, 3))}</small></button>
        <button class="fc-grade g4" data-g="4"><b>Fácil</b><small>${fmtDays(preview(q.id, 4))}</small></button></div>`;
      act.querySelectorAll('[data-g]').forEach(g => g.onclick = () => { schedule(q.id, +g.dataset.g); s.done++; s.right++; App().persist(); nextReview(wrap); });
    });
  }
  function finishReview(wrap) {
    const s = sess; sess = null; keyTarget = null;
    const pct = s.done ? Math.round(s.right / s.done * 100) : 0;
    App().refresh();
    App().flushSync && App().flushSync();
    wrap.innerHTML = `<div class="fc-done"><div class="fc-done-ic">${svg('check')}</div><h2>Revisão concluída</h2>
      <p>${s.done} respostas · ${pct}% de acerto de primeira</p>
      <p class="fc-done-sub">As próximas revisões já estão agendadas. Errou alguma? Ela volta amanhã.</p>
      <a class="btn btn-primary" href="${s.m == null ? '#/daily' : '#/roadmap'}">${svg('arrowR')}Voltar</a></div>`;
    if (s.done && window.FX) window.FX.celebrate(1);
  }

  async function startExam(root, m) {
    const ph = D().months[m];
    root.innerHTML = header(root, 'Prova do <em>módulo.</em>', `Fase ${ph.phase} · ${ph.title}`, '#/roadmap') + `<div class="qz-wrap" id="qzWrap"><p class="wg-muted">Sorteando perguntas…</p></div>`;
    const b = await bank(m);
    /* sorteia distribuindo entre os tópicos */
    const per = b.map(qs => shuffleIdx(qs.length).map(i => qs[i]));
    const picked = [];
    for (let round = 0; picked.length < EXAM_SIZE && round < 5; round++) per.forEach(list => { if (list[round] && picked.length < EXAM_SIZE) picked.push(list[round]); });
    const qs = shuffleIdx(picked.length).map(i => picked[i]);
    const wrap = $('#qzWrap', root);
    let i = 0, right = 0;
    const wrongs = [];
    const step = () => {
      const q = qs[i];
      wrap.innerHTML = cardHtml(q, i + 1, qs.length, `Fase ${ph.phase} · ${q.title}`, shuffleIdx(q.o.length));
      keyTarget = wrap;
      wrap.querySelectorAll('.quiz-opt').forEach(btn => btn.onclick = () => {
        const ok = reveal(wrap, q, +btn.dataset.qo);
        if (ok) right++; else wrongs.push(q);
        seed(q, ok);
        const last = i === qs.length - 1;
        wrap.querySelector('.qz-actions').innerHTML = `<button class="btn btn-primary" data-qz-next>${last ? 'Ver resultado' : 'Próxima'}${svg('arrowR')}</button>`;
        wrap.querySelector('[data-qz-next]').onclick = () => { i++; if (last) finish(); else step(); };
      });
    };
    const finish = () => {
      keyTarget = null;
      const s = S();
      const pct = Math.round(right / qs.length * 100);
      const prev = s.qx[ph.id];
      s.qx[ph.id] = { b: Math.max(prev ? prev.b : 0, pct), l: pct, n: (prev ? prev.n : 0) + 1, at: Date.now() };
      App().persist();
      App().refresh();
      const byTopic = {};
      wrongs.forEach(q => { byTopic[q.t] = (byTopic[q.t] || 0) + 1; });
      wrap.innerHTML = `<div class="fc-done ${pct >= 80 ? '' : 'warn'}"><div class="fc-done-ic">${svg(pct >= 80 ? 'trophy' : 'target')}</div>
        <h2>${right}/${qs.length} · ${pct}%</h2>
        <p>${pct >= 80 ? 'Módulo bem fixado.' : pct >= 60 ? 'Bom caminho. Revise os tópicos abaixo.' : 'Vale revisar este módulo antes de seguir.'}${prev ? ` Melhor nota: ${Math.max(prev.b, pct)}%.` : ''}</p>
        ${wrongs.length ? `<div class="qz-weak"><b>Para revisar</b>${Object.keys(byTopic).map(t => `<a href="#/learn/${ph.id}/${t}">${svg('bookOpen')}${esc(ph.tasks[t])}<small>${byTopic[t]} erro${byTopic[t] > 1 ? 's' : ''}</small></a>`).join('')}</div>` : ''}
        <div class="qz-actions center"><a class="btn btn-ghost" href="#/exam/${ph.id}">${svg('rotate')}Nova prova</a><a class="btn btn-primary" href="#/roadmap">${svg('arrowR')}Voltar ao roadmap</a></div></div>`;
      if (pct >= 80 && window.FX) window.FX.celebrate(2);
    };
    step();
  }

  /* ---------------- resumo para roadmap/missão ---------------- */
  function topicBadge(m, t) {
    const r = S().qz[tkey(m, t)];
    if (!r) return '';
    return r.b >= MASTER ? `★ ${r.b}/5` : `${r.b}/5`;
  }
  function phaseSummary(m) {
    const ph = D().months[m], s = S();
    let mastered = 0, tested = 0;
    ph.tasks.forEach((_, t) => { const r = s.qz[`${ph.id}:${t}`]; if (r) { tested++; if (r.b >= MASTER) mastered++; } });
    return { mastered, tested, total: ph.tasks.length, exam: s.qx[ph.id] || null };
  }
  function masteredTotal() { return Object.values(S().qz).filter(r => r.b >= MASTER).length; }

  window.CareerQuiz = { mountTopic, openRoute, counts, topicBadge, phaseSummary, masteredTotal, bank, active: () => !!sess };
})();
