/* Career OS — estado, renderização e interações.
   O estado fica em localStorage["careerOS"]. Desde o roadmap v2 o checklist usa chaves estáveis
   `${fase.id}:${índice}`; o progresso no formato antigo (`mês-índice`) é preservado em `legacyV1`. */
(function () {
  'use strict';

  const D = window.CareerData;
  const FX = window.FX;
  const Scene = window.CareerScene || { mount() {}, update() {} };

  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const KEY = 'careerOS';
  const VIEWS = ['dashboard', 'daily', 'roadmap', 'skills', 'english', 'flash', 'achievements', 'learn', 'review', 'lab'];
  const TITLES = { dashboard: 'Visão geral', daily: 'Missão do dia', roadmap: 'Roadmap', skills: 'Skills', english: 'English lab', flash: 'Flashcards', achievements: 'Conquistas', learn: 'Estudo', review: 'Revisão', lab: 'Laboratório' };
  const reduced = FX.reduced;

  const pad = n => String(n).padStart(2, '0');
  const iso = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const count = obj => Object.values(obj || {}).filter(Boolean).length;
  const ck = (m, t) => `${D.months[m].id}:${t}`;
  const ROADMAP_VERSION = 2;
  const svg = (name, cls = '') => `<svg class="ic ${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${D.icons[name] || ''}</svg>`;
  const CHECK_SVG = '<svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';
  /* Ícones 3D das fases (assets/img/phases/<id>.webp em 320px e <id>-sm.webp em 160px). */
  const artSrc = (i, small) => `assets/img/phases/${D.months[i].id}${small ? '-sm' : ''}.webp`;
  const badgeArt = (i, small) => `assets/img/badges/${D.badges[i].id}${small ? '-sm' : ''}.webp`;
  const artImg = (i, sizes, cls = '') => `<img class="${cls}" src="${artSrc(i, true)}" srcset="${artSrc(i, true)} 160w, ${artSrc(i)} 320w" sizes="${sizes}" alt="" loading="lazy" decoding="async" width="160" height="160">`;

  /* =======================================================================
     Estado
     ======================================================================= */
  const blank = () => ({ checks: {}, challengeChecks: {}, extraChecks: {}, english: {}, notes: {}, sentences: [], journal: [], activity: [] });
  let migratedLegacy = false;
  function load() {
    try {
      const raw = JSON.parse(localStorage.getItem(KEY));
      return migrate(raw && typeof raw === 'object' ? Object.assign(blank(), raw) : blank());
    } catch (e) { return blank(); }
  }
  /* O roadmap v1 indexava tarefas e desafios por posição; o v2 tem outras fases.
     Em vez de atribuir o progresso antigo a tópicos errados, ele é guardado à parte. */
  function migrate(s) {
    if ((s.roadmapVersion || 1) >= ROADMAP_VERSION) return s;
    const oldKeys = Object.keys(s.checks || {}).filter(k => /^\d+-\d+$/.test(k));
    const oldCh = s.monthChallenges || {};
    if (oldKeys.length || Object.keys(oldCh).length) {
      s.legacyV1 = { checks: {}, monthChallenges: oldCh };
      oldKeys.forEach(k => { s.legacyV1.checks[k] = s.checks[k]; delete s.checks[k]; });
      s.monthChallenges = {};
      migratedLegacy = oldKeys.some(k => s.legacyV1.checks[k]);
    }
    s.roadmapVersion = ROADMAP_VERSION;
    return s;
  }
  let state = load();
  function persist(o = {}) {
    if (!o.keepStamp) state.updatedAt = Date.now();
    try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) { /* armazenamento indisponível */ }
    if (!o.keepStamp) scheduleCloudPush();
  }
  const logActivity = () => state.activity.push(iso());

  /* =======================================================================
     Modelo derivado
     ======================================================================= */
  function activeMonth() {
    const d = new Date();
    const idx = (d.getFullYear() - 2026) * 12 + d.getMonth() - 11;
    return Math.max(0, Math.min(D.months.length - 1, idx));
  }

  function streak() {
    const set = new Set(state.activity);
    if (!set.size) return 0;
    const d = new Date();
    if (!set.has(iso(d))) d.setDate(d.getDate() - 1);
    let n = 0;
    while (set.has(iso(d))) { n++; d.setDate(d.getDate() - 1); }
    return n;
  }

  function activityMap() {
    const m = {};
    state.activity.forEach(k => { m[k] = (m[k] || 0) + 1; });
    return m;
  }

  /* Tarefas do dia: versões antigas guardavam em dailyTasks (página) e dailyMain (dashboard). */
  function todayDone(i, day = iso()) {
    return !!((state.dailyTasks && state.dailyTasks[day + '-tasks'] && state.dailyTasks[day + '-tasks'][i]) ||
              (state.dailyMain && state.dailyMain[day + '-main'] && state.dailyMain[day + '-main'][i]));
  }
  function setTodayDone(i, val) {
    const k = iso();
    state.dailyTasks = state.dailyTasks || {};
    state.dailyTasks[k + '-tasks'] = state.dailyTasks[k + '-tasks'] || {};
    state.dailyTasks[k + '-tasks'][i] = val;
    if (state.dailyMain && state.dailyMain[k + '-main']) state.dailyMain[k + '-main'][i] = val;
  }
  function dailyTaskCount() {
    const days = {};
    const add = (obj, suffix) => Object.entries(obj || {}).forEach(([k, v]) => {
      const d = k.replace(suffix, '');
      days[d] = days[d] || new Set();
      Object.entries(v || {}).forEach(([i, b]) => { if (b) days[d].add(i); });
    });
    add(state.dailyTasks, '-tasks');
    add(state.dailyMain, '-main');
    return Object.values(days).reduce((n, s) => n + s.size, 0);
  }

  const LEVEL_TITLES = ['Iniciante', 'Aprendiz', 'Explorador', 'Praticante', 'Construtor', 'Investigador', 'Desenvolvedor', 'Solucionador', 'Engenheiro', 'Arquiteto', 'Especialista', 'Mestre'];
  function levelFor(xp) {
    let level = 1, need = 120, acc = 0;
    while (xp >= acc + need) { acc += need; level++; need = Math.round(need * 1.18); }
    return { level, into: xp - acc, need, ratio: (xp - acc) / need, title: LEVEL_TITLES[Math.min(Math.floor((level - 1) / 2), LEVEL_TITLES.length - 1)] };
  }

  function compute() {
    const phases = D.months.map((m, i) => {
      const done = m.tasks.filter((_, t) => state.checks[ck(i, t)]).length;
      return { done, total: m.tasks.length, ratio: done / m.tasks.length, complete: done === m.tasks.length };
    });
    const total = phases.reduce((n, p) => n + p.total, 0);
    const done = phases.reduce((n, p) => n + p.done, 0);
    const progress = done / total;
    const english = count(state.english);
    const monthCh = count(state.monthChallenges);
    const flashReviews = (state.flash && state.flash.total) || 0;
    const mastered = Object.values(state.qz || {}).filter(r => r.b >= 4).length;
    const quizReviews = state.qsTotal || 0;
    const labSolved = Object.values(state.lab || {}).filter(r => r.ok).length;
    const xp = done * 20 + dailyTaskCount() * 10 + count(state.challengeChecks) * 50 + count(state.extraChecks) * 30 + english * 15 + monthCh * 50 + Math.floor(flashReviews / 5) + mastered * 15 + Math.floor(quizReviews / 5) + labSolved * 30;
    const st = streak();
    const phasesDone = phases.filter(p => p.complete).length;
    const skills = D.skillGroups.map(g => {
      let d = 0, t = 0;
      const ph = [];
      D.months.forEach((m, i) => {
        if (g.skills.includes(m.skill)) { t += m.tasks.length; d += phases[i].done; ph.push(m.phase); }
      });
      return Object.assign({}, g, { done: d, total: t, ratio: t ? d / t : 0, phases: ph });
    });
    const model = {
      total, done, progress, pct: Math.round(progress * 100), phases, active: activeMonth(),
      xp, lvl: levelFor(xp), streak: st, english, monthCh, phasesDone, flashReviews, mastered,
      assessments: (state.assessments || []).length, checkup: lastCheckup(),
      nextIdx: phases.findIndex(p => !p.complete), skills,
      skillsAvg: skills.reduce((n, s) => n + s.ratio, 0) / skills.length
    };
    model.badges = D.badges.map(b => b.test(model));
    return model;
  }

  /* =======================================================================
     Componentes
     ======================================================================= */
  function checkRow({ kind, attrs = '', checked = false, text, xp }) {
    return `<label class="check-row${checked ? ' done' : ''}"><input type="checkbox" class="sr-only" data-kind="${kind}" ${attrs}${checked ? ' checked' : ''}><span class="cb" aria-hidden="true">${CHECK_SVG}</span><span class="check-text">${esc(text)}</span>${xp ? `<span class="xp-chip">+${xp} XP</span>` : ''}</label>`;
  }
  function setRing(circle, ratio) {
    if (!circle) return;
    const r = +circle.getAttribute('r');
    const c = 2 * Math.PI * r;
    circle.style.strokeDasharray = c.toFixed(2);
    circle.style.strokeDashoffset = (c * (1 - Math.max(0, Math.min(1, ratio)))).toFixed(2);
  }
  const setW = (el, ratio) => { if (el) el.style.width = (Math.max(0, Math.min(1, ratio)) * 100).toFixed(1) + '%'; };
  const setText = (sel, text) => { const el = typeof sel === 'string' ? $(sel) : sel; if (el && el.textContent !== String(text)) el.textContent = text; };

  function hydrateIcons(root = document) {
    $$('i[data-icon]', root).forEach(el => {
      const tpl = document.createElement('template');
      tpl.innerHTML = svg(el.dataset.icon, el.className);
      el.replaceWith(tpl.content.firstChild);
    });
  }

  /* Quebra títulos .split em palavras para a animação de entrada. */
  function splitText() {
    $$('.split').forEach(el => {
      let wi = 0;
      const walk = (node, inEm) => {
        Array.from(node.childNodes).forEach(child => {
          if (child.nodeType === 3) {
            const frag = document.createDocumentFragment();
            child.textContent.split(/(\s+)/).forEach(part => {
              if (!part) return;
              if (/^\s+$/.test(part)) { frag.appendChild(document.createTextNode(' ')); return; }
              const w = document.createElement('span');
              w.className = 'w' + (inEm ? ' w-em' : '');
              const inner = document.createElement('span');
              inner.textContent = part;
              inner.style.setProperty('--wi', wi++);
              w.appendChild(inner);
              frag.appendChild(w);
            });
            child.replaceWith(frag);
          } else if (child.nodeType === 1) {
            walk(child, inEm || child.tagName === 'EM');
          }
        });
      };
      el.setAttribute('aria-label', el.textContent.trim());
      walk(el, false);
      $$('.w', el).forEach(w => w.setAttribute('aria-hidden', 'true'));
    });
  }

  /* =======================================================================
     Toasts
     ======================================================================= */
  function toast(title, msg = '', o = {}) {
    const wrap = $('#toasts');
    const el = document.createElement('div');
    el.className = 'toast';
    const dur = o.duration || 3200;
    el.style.setProperty('--dur', dur + 'ms');
    if (o.color) el.style.setProperty('--t', o.color);
    el.innerHTML = `<span class="toast-ic${o.img ? ' has-img' : ''}">${o.img ? `<img src="${o.img}" alt="" width="40" height="40">` : svg(o.icon || 'check')}</span><div><b>${esc(title)}</b>${msg ? `<span>${esc(msg)}</span>` : ''}</div>`;
    wrap.appendChild(el);
    while (wrap.children.length > 3) wrap.firstChild.remove();
    setTimeout(() => { el.classList.add('out'); setTimeout(() => el.remove(), 400); }, dur);
  }

  /* =======================================================================
     Construção (uma vez / quando a estrutura muda)
     ======================================================================= */
  let builtDay = null;

  function buildToday() {
    const day = iso();
    builtDay = day;
    const p = D.dayPlans[new Date().getDay()];
    const rows = p.tasks.map((t, i) => checkRow({ kind: 'today', attrs: `data-i="${i}"`, checked: todayDone(i), text: t })).join('');
    $('#todayTasks').innerHTML = rows;
    $('#dailyTasks').innerHTML = rows;
    buildWeek();
  }

  function buildRoadmap() {
    const act = activeMonth();
    $('#phaseRail').innerHTML = D.months.map((m, i) => `
      <button class="rail-chip" data-action="goto-phase" data-i="${i}" title="Fase ${m.phase} · ${esc(m.title)}">
        <span class="rail-ring"><svg viewBox="0 0 42 42" aria-hidden="true"><circle class="track" cx="21" cy="21" r="17"/><circle class="fill" cx="21" cy="21" r="17" data-rail="${i}"/></svg><span class="rail-num">${m.phase}</span></span>
        <span class="rail-month">${esc(m.month.slice(0, 3))} ${m.month.slice(-2)}</span>
      </button>`).join('');

    $('#timeline').innerHTML = '<div class="spine" aria-hidden="true"><span id="spineFill"></span></div>' + D.months.map((m, i) => {
      const done = m.tasks.filter((_, t) => state.checks[ck(i, t)]).length;
      const open = i === act || (done > 0 && done < m.tasks.length);
      return `
      <article class="phase card spot${open ? ' open' : ''}" id="phase-${i}" data-phase="${i}">
        <div class="phase-node" aria-hidden="true">${m.phase}</div>
        <div class="phase-head" data-action="toggle-phase" data-i="${i}">
          <div class="phase-title">
            <span class="phase-kicker">Fase ${m.phase} · ${esc(m.month)}</span>
            <h3>${esc(m.title)}</h3>
            <p>${esc(m.desc)}</p>
          </div>
          <div class="phase-art" aria-hidden="true" style="--d:${i}">${artImg(i, '(max-width: 680px) 64px, 92px')}</div>
          <div class="phase-status">
            <span class="tag" data-phase-tag>${done}/${m.tasks.length}</span>
            <button class="icon-btn phase-toggle" data-action="toggle-phase" data-i="${i}" aria-expanded="${open}" aria-controls="phase-body-${i}" aria-label="Expandir fase ${m.phase}">${svg('chevron')}</button>
          </div>
        </div>
        <div class="phase-bar bar"><span data-phase-bar></span></div>
        <div class="phase-body" id="phase-body-${i}"><div><div class="phase-inner">
          <div class="phase-meta"><span><b>Foco</b>${esc(m.focus)}</span><span><b>Skill</b>${esc(m.skill)}</span><span data-phase-time hidden><b>Tempo</b><em></em></span><button class="phase-study" data-action="open-lesson" data-m="${i}" data-t="0">${svg('bookOpen')}Material de estudo</button></div>
          <div class="task-grid">${m.tasks.map((t, k) => `<div class="task-item">${checkRow({ kind: 'road', attrs: `data-m="${i}" data-t="${k}"`, checked: !!state.checks[ck(i, k)], text: t })}<span class="qz-badge" data-qzb="${i}:${k}" hidden></span><button class="lesson-btn" data-action="open-lesson" data-m="${i}" data-t="${k}" title="Abrir material de estudo" aria-label="Abrir material: ${esc(t)}">${svg('bookOpen')}</button></div>`).join('')}</div>
          <div class="phase-quiz" data-pq="${i}">
            <div class="pq-stats"><span data-pq-master>0/${m.tasks.length} dominados</span><span data-pq-exam>Prova: —</span><span data-pq-due hidden></span></div>
            <div class="pq-actions"><a class="btn btn-ghost btn-sm" href="#/lab/${m.id}">${svg('code')}Laboratório <span data-pl-count></span></a><a class="btn btn-ghost btn-sm" href="#/exam/${m.id}">${svg('target')}Prova do módulo</a><a class="btn btn-primary btn-sm" href="#/review/${m.id}" data-pq-review>${svg('rotate')}Revisar módulo</a></div>
          </div>
          <div class="phase-foot">
            <div>${svg('zap')}<span>Desafio do mês <span class="done-label" data-ch-label hidden>· concluído</span></span></div>
            <button class="btn btn-ghost btn-sm" data-action="challenge" data-i="${i}">Ver desafio${svg('arrowUR')}</button>
          </div>
        </div></div></div>
      </article>`;
    }).join('');
  }

  function buildSkills() {
    $('#skillGrid').innerHTML = D.skillGroups.map((g, i) => `
      <article class="card spot skill-card" style="--accent:${g.color}" data-skill="${i}">
        <div class="skill-head">
          <span class="skill-ic">${svg(g.icon)}</span>
          <div><h3>${esc(g.label)}</h3><small data-sk-count>0/0 tópicos</small></div>
          <div class="skill-pct"><span data-sk-pct>0</span><small>%</small></div>
        </div>
        <div class="bar"><span data-sk-bar></span></div>
        <div class="skill-foot"><div class="skill-phases" data-sk-phases></div><span class="sk-check" data-sk-check hidden></span></div>
      </article>`).join('');
  }

  let phraseFilter = 'Todas';
  function buildEnglish() {
    const tags = ['Todas', ...new Set(D.englishPhrases.map(p => p[2]))];
    $('#phraseFilters').innerHTML = tags.map(t => `<button class="chip${t === phraseFilter ? ' active' : ''}" data-action="phrase-filter" data-tag="${esc(t)}" aria-pressed="${t === phraseFilter}">${esc(t)}</button>`).join('');
    $('#phrases').innerHTML = D.englishPhrases.map((p, i) => {
      const done = !!(state.phraseChecks && state.phraseChecks[i]);
      const hidden = phraseFilter !== 'Todas' && p[2] !== phraseFilter;
      return `
      <div class="flip${done ? ' practiced' : ''}" data-flip data-tag="${esc(p[2])}"${hidden ? ' hidden' : ''} tabindex="0" role="button" aria-pressed="false" aria-label="Frase ${i + 1}: ${esc(p[0])}. Ative para ver a tradução.">
        <div class="flip-inner">
          <div class="face front card">
            <span class="face-kicker"><span>EN · ${pad(i + 1)} · ${esc(p[2])}</span><span class="face-done">${svg('check')}</span></span>
            <p class="phrase-en">${esc(p[0])}</p>
            <div class="face-foot">
              <button class="icon-btn speak-btn" data-action="speak" data-text="${esc(p[0])}" aria-label="Ouvir pronúncia">${svg('volume')}</button>
              <span class="hint">${svg('rotate')}Toque para traduzir</span>
            </div>
          </div>
          <div class="face back card">
            <span class="face-kicker"><span>PT · tradução</span></span>
            <p class="phrase-pt">${esc(p[1])}</p>
            ${checkRow({ kind: 'phrase', attrs: `data-i="${i}"`, checked: done, text: 'Pratiquei esta frase' })}
          </div>
        </div>
      </div>`;
    }).join('');
    buildEnglishRoutine();
    buildSentences();
  }
  function buildEnglishRoutine() {
    const today = (state.englishDaily && state.englishDaily[iso()]) || {};
    $('#englishTasks').innerHTML = D.englishRoutine.map((t, i) => checkRow({ kind: 'english', attrs: `data-i="${i}"`, checked: !!today[i], text: t })).join('');
  }
  function buildSentences(fresh) {
    const list = (state.sentences || []).slice(-5).reverse();
    $('#sentenceList').innerHTML = list.map((s, i) => `<li${fresh && i === 0 ? ' class="new"' : ''}>${esc(s)}</li>`).join('');
  }

  function buildBadges() {
    $('#badgeGrid').innerHTML = D.badges.map((b, i) => `
      <article class="badge tilt" data-badge="${i}">
        <span class="badge-shine" aria-hidden="true"></span>
        <div class="badge-medal" style="--d:${i}"><img src="${badgeArt(i, true)}" srcset="${badgeArt(i, true)} 160w, ${badgeArt(i)} 320w" sizes="(max-width: 680px) 84px, 112px" alt="" loading="lazy" decoding="async" width="160" height="160"><span class="badge-lock">${svg('lock')}</span></div>
        <strong>${esc(b.title)}</strong>
        <small>${esc(b.desc)}</small>
        <span class="badge-state" data-badge-state></span>
      </article>`).join('');
  }

  function buildJournal(fresh) {
    const entries = (state.journal || []).slice().reverse();
    $('#journalEntries').innerHTML = entries.map((j, i) => `<li${fresh && i === 0 ? ' class="new"' : ''}><time>${esc(j.date)}</time><p>${esc(j.text)}</p></li>`).join('');
  }

  /* Semana + heatmap: estrutura construída uma vez por dia, cores atualizadas no refresh. */
  const HEAT_WEEKS = 26;
  function buildWeek() {
    const names = ['SEG', 'TER', 'QUA', 'QUI', 'SEX', 'SÁB', 'DOM'];
    const today = new Date();
    const start = new Date(today);
    start.setDate(today.getDate() - ((today.getDay() + 6) % 7));
    $('#weekStrip').innerHTML = names.map((n, i) => {
      const d = new Date(start);
      d.setDate(start.getDate() + i);
      const k = iso(d);
      const isToday = k === iso(today);
      return `<div class="day${isToday ? ' today' : ''}${d > today && !isToday ? ' future' : ''}" data-date="${k}"><span class="day-name">${n}</span><b>${d.getDate()}</b><span class="day-dot">${svg('check')}</span></div>`;
    }).join('');

    const hmStart = new Date(start);
    hmStart.setDate(start.getDate() - (HEAT_WEEKS - 1) * 7);
    let cells = '';
    for (let w = 0; w < HEAT_WEEKS; w++) {
      for (let d = 0; d < 7; d++) {
        const day = new Date(hmStart);
        day.setDate(hmStart.getDate() + w * 7 + d);
        const k = iso(day);
        cells += `<i class="hm${day > today ? ' lf' : ''}${k === iso(today) ? ' today' : ''}" style="--w:${w}" data-date="${k}"></i>`;
      }
    }
    $('#heatmap').innerHTML = cells;
  }

  /* =======================================================================
     Refresh (valores dinâmicos)
     ======================================================================= */
  const HERO_STAGES = [
    [0, 'Construindo fundamentos', 'Comece pelos fundamentos. Cada missão concluída aumenta sua experiência e aproxima você do próximo nível.'],
    [0.1, 'Ganhando tração', 'A base está tomando forma. Mantenha o ritmo: consistência vale mais do que intensidade.'],
    [0.3, 'Autonomia em construção', 'Você já resolve problemas por conta própria. Hora de aprofundar e conectar os conceitos.'],
    [0.6, 'Rumo à maestria', 'Mais da metade do caminho. Revise, ensine e transforme conhecimento em projetos.'],
    [0.9, 'Reta final', 'Consolide o que aprendeu e comece a escolher seu próximo grande foco.'],
    [1, 'Roadmap concluído', 'Você completou todas as fases. Celebre — e defina a próxima grande meta.']
  ];

  function setArt(img, i) {
    if (!img || img._phase === i) return;
    img._phase = i;
    img.src = artSrc(i);
  }

  function renderChrome(M) {
    const m = D.months[M.active];
    setText('#phaseChipText', `Fase ${m.phase} · ${m.title}`);
    setText('#levelBadge', M.lvl.level);
    setRing($('#levelRing'), M.lvl.ratio);
    setRing($('#dockRing'), M.progress);
    FX.countUp($('#dockPct'), M.pct);
    setText('#dockLevel', `Lv ${M.lvl.level} · ${M.lvl.title}`);
    setW($('#dockXpBar'), M.lvl.ratio);
    setText('#dockXpText', `${M.lvl.into} / ${M.lvl.need} XP`);
  }

  function renderDashboard(M) {
    const stage = HERO_STAGES.slice().reverse().find(s => M.progress >= s[0]);
    setText('#heroTitle', stage[1]);
    setText('#heroDesc', stage[2]);
    setText('#heroPhase', `${D.months[M.active].phase} / ${D.months.length}`);
    setText('#heroPhaseTitle', D.months[M.active].title);
    setText('#heroPhaseMeta', `Fase ${D.months[M.active].phase} · ${M.phases[M.active].done}/${M.phases[M.active].total} tópicos`);
    setArt($('#heroPhaseArt'), M.active);
    $('#heroPhaseBtn').dataset.i = M.active;
    setText('#heroLevel', `Lv ${M.lvl.level}`);
    setText('#heroNextLv', `${M.lvl.need - M.lvl.into} XP`);
    setW($('#heroXpBar'), M.lvl.ratio);
    FX.countUp($('#heroPercent'), M.pct);
    setText('#orbPct', M.pct + '%');
    $('#orb').style.setProperty('--progress', M.pct + '%');

    FX.countUp($('#statDone'), M.done);
    FX.countUp($('#statXP'), M.xp);
    FX.countUp($('#statStreak'), M.streak);
    if (M.nextIdx >= 0) {
      const nm = D.months[M.nextIdx];
      setText('#statNext', nm.month.split(' ')[0]);
      setText('#statNextNote', `Fase ${nm.phase} · ${M.phases[M.nextIdx].done}/${M.phases[M.nextIdx].total} tópicos`);
    } else {
      setText('#statNext', 'Finalizado');
      setText('#statNextNote', 'todas as fases concluídas');
    }

    const p = D.dayPlans[new Date().getDay()];
    const m = D.months[M.active];
    setText('#todayLabel', new Date().toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' }));
    setText('#todayTag', `${m.month} · Fase ${m.phase}`);
    setText('#todayTopic', p.topic);
    setText('#todayInstruction', p.instruction);
    const n = p.tasks.filter((_, i) => todayDone(i)).length;
    setW($('#todayProgress'), n / p.tasks.length);
    setText('#todayProgressText', `${n}/${p.tasks.length} concluídos`);

    // Foco: próximas skills a partir da fase atual
    const order = [];
    for (let i = M.active; i < D.months.length && order.length < 4; i++) {
      const g = M.skills.findIndex(s => s.skills.includes(D.months[i].skill));
      if (g >= 0 && !order.includes(g)) order.push(g);
    }
    for (let g = 0; order.length < 4 && g < M.skills.length; g++) if (!order.includes(g)) order.push(g);
    const curSkill = M.skills.findIndex(s => s.skills.includes(D.months[M.active].skill));
    const focusHtml = order.map(g => {
      const s = M.skills[g];
      return `<div class="focus-row" style="--accent:${s.color}">
        <span class="focus-ic">${svg(s.icon)}</span>
        <div><strong>${esc(s.label)}${g === curSkill ? '<span class="now">agora</span>' : ''}</strong><small>${s.done}/${s.total} tópicos · fases ${s.phases.join(', ')}</small></div>
        <div><div class="focus-pct">${Math.round(s.ratio * 100)}%</div><div class="bar bar-thin"><span style="width:${(s.ratio * 100).toFixed(1)}%"></span></div></div>
      </div>`;
    }).join('');
    const fl = $('#focusList');
    if (fl._html !== focusHtml) { fl.innerHTML = focusHtml; fl._html = focusHtml; }

    // Semana + heatmap
    const map = activityMap();
    let activeDays = 0, total = 0;
    $$('#weekStrip .day').forEach(el => el.classList.toggle('active', !!map[el.dataset.date]));
    $$('#heatmap .hm').forEach(el => {
      const c = map[el.dataset.date] || 0;
      total += c;
      if (c) activeDays++;
      const lvl = c === 0 ? 0 : c < 3 ? 1 : c < 6 ? 2 : c < 10 ? 3 : 4;
      el.classList.remove('l0', 'l1', 'l2', 'l3', 'l4');
      if (!el.classList.contains('lf')) el.classList.add('l' + lvl);
      el.title = el.classList.contains('lf') ? '' : `${c} registro${c === 1 ? '' : 's'} · ${el.dataset.date.split('-').reverse().join('/')}`;
    });
    setText('#heatTotal', `${activeDays} dia${activeDays === 1 ? '' : 's'} ativo${activeDays === 1 ? '' : 's'} · ${total} registro${total === 1 ? '' : 's'} nas últimas ${HEAT_WEEKS} semanas`);
  }

  function renderDaily(M) {
    const d = new Date();
    const p = D.dayPlans[d.getDay()];
    const m = D.months[M.active];
    setText('#dailyDateNum', pad(d.getDate()));
    const wd = d.toLocaleDateString('pt-BR', { weekday: 'long' });
    setText('#dailyWeekday', wd.charAt(0).toUpperCase() + wd.slice(1));
    setText('#dailyMonth', d.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' }));
    setText('#dailyPhaseTag', `Fase ${m.phase} · ${m.title}`);
    setArt($('#dailyArt'), M.active);
    setText('#dailyTopic', p.topic);
    setText('#dailyInstruction', p.instruction);
    setText('#dailyChallenge', p.challenge);
    setText('#dailyExtra', p.extra);
    const n = p.tasks.filter((_, i) => todayDone(i)).length;
    setW($('#dailyBar'), n / p.tasks.length);
    setText('#dailyBarText', `${n}/${p.tasks.length} tarefas`);
    syncCheck($('#challengeCheck'), !!state.challengeChecks[iso()]);
    syncCheck($('#extraCheck'), !!state.extraChecks[iso()]);
    const pomos = (state.pomodoros && state.pomodoros[iso()]) || 0;
    const totalMin = Object.values(state.focusLog || {}).reduce((a, b) => a + b, 0);
    setText('#pomoCount', `${pomos} ${pomos === 1 ? 'sessão' : 'sessões'} hoje${totalMin ? ' · ' + fmtMin(totalMin) + ' no total' : ''}`);
    renderStudySlots();
    const notes = $('#notes');
    if (document.activeElement !== notes && notes._day !== iso()) { notes.value = state.notes[iso()] || ''; notes._day = iso(); }
  }
  function syncCheck(input, val) {
    if (!input) return;
    input.checked = val;
    const row = input.closest('.check-row');
    if (row) row.classList.toggle('done', val);
  }

  function renderRoadmap(M) {
    FX.countUp($('#roadPercent'), M.pct);
    setText('#monthsDone', `${M.phasesDone}/${D.months.length}`);
    FX.countUp($('#roadChecks'), M.done);
    setText('#roadNext', M.nextIdx >= 0 ? D.months[M.nextIdx].month.split(' ')[0] : 'Completo');
    M.phases.forEach((p, i) => {
      const card = $('#phase-' + i);
      if (!card) return;
      card.classList.toggle('is-complete', p.complete);
      card.classList.toggle('is-current', i === M.active && !p.complete);
      card.classList.toggle('has-progress', p.done > 0);
      setText(card.querySelector('[data-phase-tag]'), p.complete ? '✓ Concluída' : `${p.done}/${p.total}`);
      setW(card.querySelector('[data-phase-bar]'), p.ratio);
      const chl = card.querySelector('[data-ch-label]');
      if (chl) chl.hidden = !(state.monthChallenges && state.monthChallenges[D.months[i].id]);
      const tm = card.querySelector('[data-phase-time]');
      const mins = (state.focusLog || {})[D.months[i].id] || 0;
      if (tm) { tm.hidden = !mins; tm.querySelector('em').textContent = fmtMin(mins); }
      if (window.CareerQuiz) {
        D.months[i].tasks.forEach((_, k) => { const b = card.querySelector(`[data-qzb="${i}:${k}"]`); if (b) { const txt = window.CareerQuiz.topicBadge(i, k); b.hidden = !txt; b.textContent = txt; b.classList.toggle('master', txt.startsWith('★')); } });
        const sm = window.CareerQuiz.phaseSummary(i);
        setText(card.querySelector('[data-pq-master]'), `★ ${sm.mastered}/${sm.total} dominados`);
        setText(card.querySelector('[data-pq-exam]'), sm.exam ? `Prova: ${sm.exam.b}%` : 'Prova: ainda não feita');
      }
      const chip = $(`.rail-chip[data-i="${i}"]`);
      chip.classList.toggle('is-complete', p.complete);
      chip.classList.toggle('is-current', i === M.active);
      setRing($(`[data-rail="${i}"]`), p.ratio);
    });
    // Espinha: proporção de fases concluídas em sequência + parcial da próxima
    let fill = 0;
    for (let i = 0; i < M.phases.length; i++) {
      if (M.phases[i].complete) fill = i + 1;
      else { fill = i + M.phases[i].ratio; break; }
    }
    refreshPhaseDue();
    const spine = $('#spineFill');
    if (spine) spine.style.height = (fill / M.phases.length * 100).toFixed(1) + '%';
  }

  function renderSkills(M) {
    FX.countUp($('#skillsOverall'), Math.round(M.skillsAvg * 100));
    M.skills.forEach((s, i) => {
      const card = $(`.skill-card[data-skill="${i}"]`);
      if (!card) return;
      const pct = Math.round(s.ratio * 100);
      setText(card.querySelector('[data-sk-count]'), `${s.done}/${s.total} tópicos`);
      FX.countUp(card.querySelector('[data-sk-pct]'), pct);
      setW(card.querySelector('[data-sk-bar]'), s.ratio);
      const ph = card.querySelector('[data-sk-phases]');
      const html = s.phases.map(p => `<span>Fase ${p}</span>`).join('');
      if (ph.innerHTML !== html) ph.innerHTML = html;
      const chk = card.querySelector('[data-sk-check]');
      const r = M.checkup && s.skills.map(k => M.checkup.byArea[k]).find(Boolean);
      chk.hidden = !r;
      if (r) {
        chk.className = 'sk-check ' + (r.ok === r.n ? 'ok' : r.ok ? 'mid' : 'bad');
        chk.innerHTML = `${svg(r.ok === r.n ? 'check' : 'target')}Check-up ${r.ok}/${r.n}`;
      }
    });
    renderCheckup(M);
  }

  function renderEnglish(M) {
    FX.countUp($('#phrasesDone'), count(state.phraseChecks));
    setText('#phrasesTotal', '/' + D.englishPhrases.length);
    FX.countUp($('#englishXP'), M.english * 15);
  }

  function renderAchievements(M) {
    const unlocked = M.badges.filter(Boolean).length;
    FX.countUp($('#badgeCount'), unlocked);
    FX.countUp($('#trophyCount'), unlocked);
    FX.countUp($('#badgeXP'), M.xp);
    setText('#achLevel', M.lvl.level);
    setText('#achLevelTitle', M.lvl.title);
    setW($('#achLevelBar'), M.lvl.ratio);
    setText('#achLevelText', `${M.lvl.into} / ${M.lvl.need} XP para o nível ${M.lvl.level + 1}`);
    setText('#achStreak', `${M.streak} ${M.streak === 1 ? 'dia' : 'dias'} de sequência`);
    $$('#badgeGrid .badge').forEach((el, i) => {
      el.classList.toggle('unlocked', M.badges[i]);
      el.querySelector('[data-badge-state]').innerHTML = M.badges[i] ? `${svg('check')}Desbloqueada` : `${svg('lock')}Bloqueada`;
    });
  }

  function sceneData(M) {
    return {
      progress: M.progress,
      phases: M.phases.map((p, i) => Object.assign({}, p, { current: i === M.active, phase: D.months[i].phase, month: D.months[i].month, title: D.months[i].title, art: artSrc(i, true) })),
      skills: M.skills.map(s => ({ label: s.label, color: s.color, ratio: s.ratio, done: s.done, total: s.total })),
      skillsAvg: M.skillsAvg,
      badges: D.badges.map((b, i) => ({ title: b.title, desc: b.desc, unlocked: M.badges[i], art: badgeArt(i, true) }))
    };
  }

  let prev = null;
  function refresh() {
    if (builtDay !== iso()) { buildToday(); buildEnglishRoutine(); }
    const M = compute();
    renderChrome(M);
    renderDashboard(M);
    renderDaily(M);
    renderRoadmap(M);
    renderSkills(M);
    renderEnglish(M);
    renderAchievements(M);
    Scene.update(sceneData(M));
    if (current === 'learn') updateLessonSide();
    if (prev) celebrate(prev, M);
    prev = M;
    return M;
  }

  function celebrate(a, b) {
    b.badges.forEach((on, i) => {
      if (on && !a.badges[i]) {
        const bd = D.badges[i];
        setTimeout(() => {
          toast('Conquista desbloqueada!', bd.title, { icon: 'trophy', img: badgeArt(i, true), color: '#ffc46b', duration: 4200 });
          FX.celebrate(1);
          const el = $(`#badgeGrid .badge[data-badge="${i}"]`);
          if (el) { el.classList.remove('pop'); void el.offsetWidth; el.classList.add('pop'); setTimeout(() => el.classList.remove('pop'), 1500); }
        }, 350);
      }
    });
    if (b.lvl.level > a.lvl.level) {
      setTimeout(() => { toast(`Level up! Nível ${b.lvl.level}`, b.lvl.title, { icon: 'rocket', color: '#9d7bff', duration: 4200 }); FX.celebrate(1.4); }, 150);
    }
    b.phases.forEach((p, i) => {
      if (p.complete && !a.phases[i].complete) {
        toast(`Fase ${D.months[i].phase} concluída!`, D.months[i].title, { icon: 'flag', color: '#6dffb0', duration: 4200 });
        FX.celebrate(2);
      }
    });
  }

  /* =======================================================================
     Navegação
     ======================================================================= */
  let current = null;
  const parseHash = () => {
    const r = location.hash.replace(/^#\/?/, '');
    if (/^learn\/[\w-]+\/\d+$/.test(r)) return r;
    if (/^(review(\/[\w-]+)?|exam\/[\w-]+)$/.test(r)) return r;
    if (/^lab(\/[\w-]+(\/\d+)?)?$/.test(r)) return r;
    return VIEWS.includes(r) && r !== 'learn' ? r : 'dashboard';
  };
  let currentRoute = null;

  function showView(route, o = {}) {
    let v = String(route).split('/')[0];
    if (v === 'exam') v = 'review';
    if (v === 'learn') {
      const [, pid, ti] = String(route).split('/');
      const m = D.months.findIndex(x => x.id === pid);
      if (m < 0 || !D.months[m].tasks[+ti]) { route = v = 'roadmap'; }
      else learnTarget = { m, t: +ti };
    } else if (!VIEWS.includes(v)) route = v = 'dashboard';
    if (route === currentRoute) return;
    currentRoute = route;
    if (v === 'learn') renderLesson();
    current = v;
    if (v === 'flash' && window.CareerFlash) window.CareerFlash.open($('#flashRoot'));
    if (v === 'review' && window.CareerQuiz) window.CareerQuiz.openRoute($('#reviewRoot'), route);
    if (v === 'lab' && window.CareerLab) window.CareerLab.openRoute($('#labRoot'), route);
    if (v === 'daily') { renderFlashSlot(); renderQuizSlot(); }
    $$('.view').forEach(s => {
      const on = s.dataset.view === v;
      s.classList.toggle('active', on);
      s.classList.remove('in');
    });
    const sec = $('#view-' + v);
    let i = 0;
    $$('.reveal', sec).forEach(el => el.style.setProperty('--i', i++));
    void sec.offsetWidth;
    sec.classList.add('in');

    $$('.nav-item').forEach(b => {
      const on = b.dataset.nav === (v === 'learn' || v === 'lab' || String(route).startsWith('exam') || /^review\//.test(route) ? 'roadmap' : v === 'review' ? 'daily' : v);
      b.classList.toggle('active', on);
      if (on) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
    });
    moveIndicator();
    if (!o.initial) window.scrollTo({ top: 0, behavior: 'instant' });
    if (!o.fromHistory) {
      const h = '#/' + route;
      if (location.hash !== h) history[o.initial ? 'replaceState' : 'pushState'](null, '', h);
    }
    Scene.mount(v);
    $$('[data-count]', sec).forEach(el => FX.countUp(el, el._target != null ? el._target : 0, { from: 0 }));
    if (v === 'dashboard') {
      const hm = $('#heatmap');
      hm.classList.remove('animate');
      void hm.offsetWidth;
      hm.classList.add('animate');
      setTimeout(() => hm.classList.remove('animate'), 1400);
    }
    updateTitle();
  }

  function moveIndicator() {
    const ind = $('#dockIndicator');
    const btn = $('.nav-item.active');
    if (!ind || !btn) return;
    ind.style.width = btn.offsetWidth + 'px';
    ind.style.height = btn.offsetHeight + 'px';
    ind.style.transform = `translate(${btn.offsetLeft}px, ${btn.offsetTop}px)`;
    ind.classList.add('ready');
  }

  function updateTitle() {
    if (timer.running) document.title = `${fmtTime(timer.remaining)} · ${MODES[timer.mode].label}`;
    else document.title = `${TITLES[current] || 'Career OS'} · Career OS`;
  }

  function openPhase(i) {
    showView('roadmap');
    const card = $('#phase-' + i);
    if (!card) return;
    setPhaseOpen(card, true);
    setTimeout(() => {
      card.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' });
      card.classList.remove('flash');
      void card.offsetWidth;
      card.classList.add('flash');
    }, 120);
  }
  function setPhaseOpen(card, open) {
    card.classList.toggle('open', open);
    const t = card.querySelector('.phase-toggle');
    if (t) t.setAttribute('aria-expanded', String(open));
  }

  /* =======================================================================
     Modal
     ======================================================================= */
  let lastFocus = null;
  function openModal(html) {
    const md = $('#modal');
    $('#modalContent').innerHTML = html;
    lastFocus = document.activeElement;
    md.hidden = false;
    requestAnimationFrame(() => md.classList.add('show'));
    setTimeout(() => { const f = md.querySelector('.modal-panel [data-autofocus], .modal-panel .btn'); if (f) f.focus(); }, 60);
  }
  function closeModal() {
    const md = $('#modal');
    if (md.hidden) return;
    md.classList.remove('show');
    setTimeout(() => { md.hidden = true; }, 350);
    if (lastFocus && lastFocus.focus) lastFocus.focus();
  }

  function openChallenge(i) {
    const m = D.months[i];
    const done = !!(state.monthChallenges && state.monthChallenges[m.id]);
    openModal(`
      <div class="modal-art" aria-hidden="true"><img src="${artSrc(i)}" alt="" width="320" height="320" decoding="async"></div>
      <div class="eyebrow"><span class="eyebrow-dot"></span>Monthly challenge · ${esc(m.month)}</div>
      <h2 class="modal-title" id="modalTitle">${esc(m.title)}</h2>
      <p class="modal-lede">${esc(m.challenge)}</p>
      <div class="quest" style="--q:#9d7bff">
        <div class="quest-head"><span class="quest-ic">${svg('sparkle')}</span><h3>TD+ / Extra</h3></div>
        <p>${esc(m.extra)}</p>
      </div>
      ${checkRow({ kind: 'monthChallenge', attrs: `data-i="${i}"`, checked: done, text: 'Desafio mensal concluído', xp: 50 })}
      <div class="modal-actions"><button class="btn btn-ghost" data-action="goto-phase" data-i="${i}">Ver fase no roadmap</button><button class="btn btn-primary" data-action="close-modal">Concluir</button></div>`);
  }

  function confirmReset() {
    openModal(`
      <div class="modal-ic">${svg('reset')}</div>
      <h2 class="modal-title" id="modalTitle">Resetar todo o progresso?</h2>
      <p class="modal-lede">Isso apaga checklists, XP, conquistas, notas, frases e diário salvos neste navegador. Não dá para desfazer.</p>
      <div class="modal-actions"><button class="btn btn-ghost" data-action="close-modal" data-autofocus>Cancelar</button><button class="btn btn-solid-danger" data-action="confirm-reset">Resetar tudo</button></div>`);
  }

  function doReset() {
    try { localStorage.removeItem(KEY); } catch (e) { /* ok */ }
    state = blank();
    prev = null;
    buildAll();
    refresh();
    closeModal();
    toast('Progresso reiniciado', 'Um novo começo.', { icon: 'reset', color: '#ff7a8f' });
  }

  /* =======================================================================
     Dados: backup local e sincronização entre dispositivos
     O código de sincronização fica em localStorage["careerOS.sync"], fora do estado,
     para não ir junto em backups exportados. O servidor só vê o hash SHA-256 do código.
     ======================================================================= */
  const SYNC_KEY = 'careerOS.sync';
  const SYNC_ALPHA = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  const SYNC_RE = /^[A-HJKMNP-Z2-9]{4}(-[A-HJKMNP-Z2-9]{4}){3}$/;
  const canCloud = /^https?:$/.test(location.protocol);
  let sync = (() => { try { return JSON.parse(localStorage.getItem(SYNC_KEY)) || {}; } catch (e) { return {}; } })();
  const saveSync = () => { try { localStorage.setItem(SYNC_KEY, JSON.stringify(sync)); } catch (e) { /* ok */ } };
  function newSyncCode() {
    const b = new Uint8Array(16);
    crypto.getRandomValues(b);
    const c = Array.from(b, x => SYNC_ALPHA[x % SYNC_ALPHA.length]).join('');
    return c.match(/.{4}/g).join('-');
  }
  const normCode = c => String(c || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 16).replace(/(.{4})(?=.)/g, '$1-');
  const fmtWhen = ts => ts ? new Date(ts).toLocaleString('pt-BR', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }) : '—';

  function validState(d) {
    return d && typeof d === 'object' && !Array.isArray(d) && typeof d.checks === 'object' && Array.isArray(d.activity || []);
  }
  function applyState(d, msg) {
    state = migrate(Object.assign(blank(), d));
    persist({ keepStamp: true });
    prev = null;
    buildAll();
    refresh();
    if (current === 'learn') renderLesson();
    toast('Dados carregados', msg, { icon: 'cloud', color: '#5ef0ff' });
  }

  function exportData() {
    const payload = { app: 'career-os', version: 1, exportedAt: new Date().toISOString(), data: state };
    const url = URL.createObjectURL(new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' }));
    const a = Object.assign(document.createElement('a'), { href: url, download: `career-os-backup-${iso()}.json` });
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    toast('Backup exportado', 'Guarde o arquivo em um lugar seguro.', { icon: 'database', color: '#6dffb0' });
  }
  function importData(file) {
    if (!file) return;
    if (file.size > 2e6) { toast('Arquivo grande demais', '', { icon: 'x', color: '#ff7a8f' }); return; }
    file.text().then(txt => {
      const j = JSON.parse(txt);
      const d = j && j.app === 'career-os' ? j.data : j;
      if (!validState(d)) throw new Error('formato');
      openModal(`
        <div class="modal-ic info">${svg('database')}</div>
        <h2 class="modal-title" id="modalTitle">Substituir o progresso atual?</h2>
        <p class="modal-lede">O backup ${j.exportedAt ? `de ${esc(fmtWhen(Date.parse(j.exportedAt)))} ` : ''}tem ${count(d.checks)} tópicos concluídos. O progresso deste navegador (${count(state.checks)} tópicos) será substituído.</p>
        <div class="modal-actions"><button class="btn btn-ghost" data-action="open-data" data-autofocus>Cancelar</button><button class="btn btn-primary" data-action="confirm-import">Importar</button></div>`);
      pendingImport = d;
    }).catch(() => toast('Arquivo inválido', 'Não parece um backup do Career OS.', { icon: 'x', color: '#ff7a8f' }));
  }
  let pendingImport = null;

  async function cloud(method, body) {
    const payload = body ? JSON.stringify(body) : undefined;
    const r = await fetch('/api/sync', {
      method,
      headers: Object.assign({ 'x-sync-code': sync.code }, body ? { 'content-type': 'application/json' } : {}),
      body: payload,
      cache: 'no-store',
      /* keepalive deixa o envio terminar mesmo se o app for fechado (limite de 64 KB do navegador) */
      keepalive: !!payload && payload.length < 60000
    });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) { const e = new Error(j.error || `HTTP ${r.status}`); e.status = r.status; throw e; }
    return j;
  }
  const syncMsg = e => e.status === 503 ? 'Sincronização na nuvem ainda não configurada no servidor.' : e.status === 404 ? 'Nenhum dado salvo com este código ainda.' : navigator.onLine === false ? 'Sem conexão.' : 'Falha ao falar com o servidor.';
  function setSyncStatus(text, cls = '') {
    const el = $('#syncStatus');
    if (el) { el.textContent = text; el.className = 'sync-status ' + cls; }
  }
  /* Envio agrupado: espera 45 s sem mudanças (estudando flashcards, uma carta por vez não vira
     uma gravação por carta) e envia na hora ao sair/minimizar o app. Mantém o uso do plano
     gratuito do Vercel Blob baixo. */
  let pushTimer = null, pushing = false, pushPending = false;
  function scheduleCloudPush() {
    if (!canCloud || !sync.code || !sync.auto) return;
    pushPending = true;
    clearTimeout(pushTimer);
    pushTimer = setTimeout(() => flushCloudPush(), 45000);
  }
  function flushCloudPush() {
    clearTimeout(pushTimer);
    if (!pushPending || !canCloud || !sync.code || !sync.auto) return;
    pushPending = false;
    cloudPush(true);
  }
  document.addEventListener('visibilitychange', () => { if (document.hidden) flushCloudPush(); });
  addEventListener('pagehide', flushCloudPush);
  async function cloudPush(silent) {
    if (!sync.code || pushing) return;
    pushing = true;
    setSyncStatus('Enviando…');
    try {
      const j = await cloud('PUT', { data: state, updatedAt: state.updatedAt || Date.now() });
      sync.lastPush = j.savedAt || Date.now(); saveSync();
      setSyncStatus(`Enviado · ${fmtWhen(sync.lastPush)}`, 'ok');
      if (!silent) toast('Progresso enviado', 'Disponível nos outros dispositivos.', { icon: 'cloud', color: '#5ef0ff' });
    } catch (e) {
      pushPending = true;   // tenta de novo no próximo envio
      setSyncStatus(syncMsg(e), 'err');
      if (!silent) toast('Não foi possível enviar', syncMsg(e), { icon: 'x', color: '#ff7a8f' });
    } finally { pushing = false; }
  }
  async function cloudPull(o = {}) {
    if (!sync.code) return;
    setSyncStatus('Buscando…');
    try {
      const j = await cloud('GET');
      sync.lastPull = Date.now(); saveSync();
      const remoteAt = j.updatedAt || 0, localAt = state.updatedAt || 0;
      if (!validState(j.data)) throw new Error('formato');
      if (o.auto && remoteAt <= localAt) { setSyncStatus(`Em dia · ${fmtWhen(sync.lastPull)}`, 'ok'); if (remoteAt < localAt) scheduleCloudPush(); return; }
      applyState(j.data, `Versão da nuvem de ${fmtWhen(remoteAt)}.`);
      setSyncStatus(`Recebido · ${fmtWhen(sync.lastPull)}`, 'ok');
    } catch (e) {
      setSyncStatus(syncMsg(e), 'err');
      if (!o.auto) toast('Não foi possível buscar', syncMsg(e), { icon: 'x', color: '#ff7a8f' });
    }
  }

  function openData() {
    pendingImport = null;
    const has = !!sync.code;
    openModal(`
      <div class="modal-ic info">${svg('database')}</div>
      <h2 class="modal-title" id="modalTitle">Seus dados</h2>
      <p class="modal-lede">Tudo fica neste navegador. Faça backup ou sincronize para usar no celular e no PC.</p>
      <div class="data-sec">
        <h3>Backup em arquivo</h3>
        <p>Exporta um .json com todo o progresso, notas e diário. Importar substitui o progresso atual.</p>
        <div class="data-row">
          <button class="btn btn-ghost" data-action="export-data">${svg('arrowUR')}Exportar backup</button>
          <label class="btn btn-ghost">${svg('database')}Importar backup<input type="file" accept="application/json,.json" id="importFile" hidden></label>
        </div>
      </div>
      <div class="data-sec">
        <h3>Sincronizar entre dispositivos</h3>
        ${!canCloud ? '<p>Disponível quando o app é aberto pelo site (não via arquivo local).</p>' : has ? `
        <p>Use este código nos outros dispositivos. Quem tiver o código acessa seu progresso — não compartilhe.</p>
        <div class="data-row"><code class="sync-code" id="syncCodeShow">${esc(sync.code)}</code><button class="btn btn-ghost" data-action="copy-sync">Copiar</button></div>
        <div class="data-row">
          <button class="btn btn-primary" data-action="sync-push">${svg('cloud')}Enviar agora</button>
          <button class="btn btn-ghost" data-action="sync-pull">${svg('rotate')}Baixar da nuvem</button>
        </div>
        <label class="data-row check-inline"><input type="checkbox" id="syncAuto" ${sync.auto ? 'checked' : ''}> Enviar automaticamente e buscar ao abrir</label>
        <div class="data-row"><span class="sync-status" id="syncStatus">${sync.lastPush ? `Último envio · ${esc(fmtWhen(sync.lastPush))}` : 'Ainda não enviado'}</span><button class="btn btn-ghost btn-sm" data-action="sync-forget">Desconectar</button></div>` : `
        <p>Crie um código neste dispositivo e digite-o nos outros. O servidor guarda só um hash do código.</p>
        <div class="data-row"><button class="btn btn-primary" data-action="sync-create">${svg('cloud')}Criar código</button></div>
        <div class="data-row"><input class="sync-input" id="syncCodeIn" placeholder="XXXX-XXXX-XXXX-XXXX" maxlength="19" autocomplete="off" spellcheck="false" aria-label="Código de sincronização"><button class="btn btn-ghost" data-action="sync-join">Conectar</button></div>
        <span class="sync-status" id="syncStatus"></span>`}
      </div>
      <div class="modal-actions"><button class="btn btn-ghost" data-action="close-modal">Fechar</button></div>`);
  }

  /* =======================================================================
     Paleta de comandos
     ======================================================================= */
  let palItems = [], palIdx = 0;
  const norm = s => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

  function commands() {
    const nav = [['dashboard', 'Visão geral', 'home'], ['daily', 'Missão do dia', 'target'], ['roadmap', 'Roadmap', 'map'], ['skills', 'Skills', 'hex'], ['english', 'English lab', 'languages'], ['flash', 'Flashcards', 'layers'], ['achievements', 'Conquistas', 'trophy']];
    return [
      ...nav.map(([v, l, ic]) => ({ group: 'Navegar', label: l, icon: ic, run: () => showView(v) })),
      { group: 'Ações', label: 'Backup e sincronização', icon: 'database', hint: 'dados', run: openData },
      { group: 'Ações', label: 'Estudar flashcards (Anki)', icon: 'layers', hint: 'cards', run: () => showView('flash') },
      { group: 'Ações', label: 'Revisão geral (repetição espaçada)', icon: 'rotate', hint: 'revisar', run: () => showView('review') },
      { group: 'Ações', label: 'Laboratório (exercícios práticos com testes)', icon: 'code', hint: 'praticar', run: () => showView('lab') },
      { group: 'Ações', label: timer.running ? 'Pausar Pomodoro' : 'Iniciar Pomodoro', icon: 'timer', run: () => { showView('daily'); toggleTimer(); } },
      { group: 'Ações', label: 'Registrar prática de inglês', icon: 'check', run: englishCheckin },
      { group: 'Ações', label: 'Abrir desafio do mês atual', icon: 'zap', run: () => openChallenge(activeMonth()) },
      { group: 'Ações', label: 'Fazer check-up técnico', icon: 'target', run: () => { showView('skills'); setTimeout(startQuiz, 250); } },
      { group: 'Ações', label: 'Escrever no diário', icon: 'pen', run: () => { showView('achievements'); setTimeout(() => { const j = $('#journal'); j.scrollIntoView({ behavior: 'smooth', block: 'center' }); j.focus({ preventScroll: true }); }, 200); } },
      ...D.months.flatMap((m, i) => m.tasks.map((t, k) => ({ group: 'Tópicos', label: t, hint: `Fase ${m.phase}`, icon: 'bookOpen', run: () => openLesson(i, k) }))),
      ...D.months.map((m, i) => ({ group: 'Fases', label: `Fase ${m.phase} · ${m.title}`, hint: m.month, icon: 'flag', img: artSrc(i, true), run: () => openPhase(i) }))
    ];
  }

  function openPalette() {
    const p = $('#palette');
    if (!p.hidden) return;
    lastFocus = document.activeElement;
    p.hidden = false;
    $('#paletteInput').value = '';
    renderPalette();
    $('#paletteInput').focus();
    requestAnimationFrame(() => p.classList.add('show'));
  }
  function closePalette() {
    const p = $('#palette');
    if (p.hidden) return;
    p.classList.remove('show');
    setTimeout(() => { p.hidden = true; }, 300);
    if (lastFocus && lastFocus.focus) lastFocus.focus();
  }
  function renderPalette() {
    const q = norm($('#paletteInput').value.trim());
    palItems = commands().filter(c => q ? norm(`${c.label} ${c.hint || ''} ${c.group}`).includes(q) : c.group !== 'Tópicos').slice(0, 60);
    palIdx = 0;
    const list = $('#paletteList');
    if (!palItems.length) { list.innerHTML = '<li class="palette-empty">Nada encontrado.</li>'; return; }
    let html = '', group = '';
    palItems.forEach((c, i) => {
      if (c.group !== group) { group = c.group; html += `<li class="palette-group" role="presentation">${esc(group)}</li>`; }
      html += `<li class="palette-item${i === 0 ? ' active' : ''}" role="option" id="pal-${i}" data-pal="${i}" aria-selected="${i === 0}">${c.img ? `<img class="pal-img" src="${c.img}" alt="" width="26" height="26" decoding="async">` : svg(c.icon)}<span>${esc(c.label)}</span>${c.hint ? `<small>${esc(c.hint)}</small>` : ''}</li>`;
    });
    list.innerHTML = html;
    $('#paletteInput').setAttribute('aria-activedescendant', 'pal-0');
  }
  function movePalette(d) {
    if (!palItems.length) return;
    palIdx = (palIdx + d + palItems.length) % palItems.length;
    $$('.palette-item').forEach(el => {
      const on = +el.dataset.pal === palIdx;
      el.classList.toggle('active', on);
      el.setAttribute('aria-selected', String(on));
      if (on) el.scrollIntoView({ block: 'nearest' });
    });
    $('#paletteInput').setAttribute('aria-activedescendant', 'pal-' + palIdx);
  }
  function runPalette(i) {
    const c = palItems[i];
    if (!c) return;
    closePalette();
    setTimeout(c.run, 60);
  }

  /* =======================================================================
     Pomodoro
     ======================================================================= */
  const MODES = { focus: { min: 25, label: 'Foco profundo' }, short: { min: 5, label: 'Pausa curta' }, long: { min: 15, label: 'Pausa longa' } };
  const timer = { mode: 'focus', total: 1500, remaining: 1500, endAt: 0, running: false, iv: 0 };
  const fmtTime = s => `${pad(Math.floor(s / 60))}:${pad(s % 60)}`;

  function renderTimer() {
    setText('#timer', fmtTime(timer.remaining));
    setRing($('#timerRing'), 1 - timer.remaining / timer.total);
    $('#focusCard').classList.toggle('running', timer.running);
    const btn = $('#timerStart');
    const label = timer.running ? 'Pausar' : timer.remaining < timer.total ? 'Continuar' : 'Iniciar';
    if (btn._label !== label) {
      btn._label = label;
      btn.innerHTML = `${svg(timer.running ? 'pause' : 'play')}<span>${label}</span>`;
    }
    setText('#timerLabel', timer.running ? MODES[timer.mode].label : timer.remaining < timer.total ? 'Pausado' : timer.mode === 'focus' ? 'Pronto para focar' : 'Hora de respirar');
    updateTitle();
  }
  function toggleTimer() {
    if (timer.running) {
      clearInterval(timer.iv);
      timer.running = false;
    } else {
      if (timer.remaining <= 0) timer.remaining = timer.total;
      timer.endAt = Date.now() + timer.remaining * 1000;
      timer.running = true;
      timer.iv = setInterval(tickTimer, 250);
    }
    renderTimer();
  }
  function tickTimer() {
    const left = Math.max(0, Math.ceil((timer.endAt - Date.now()) / 1000));
    if (left !== timer.remaining) { timer.remaining = left; renderTimer(); }
    if (left <= 0) finishTimer();
  }
  function finishTimer() {
    clearInterval(timer.iv);
    timer.running = false;
    FX.chime();
    if (timer.mode === 'focus') {
      state.pomodoros = state.pomodoros || {};
      state.pomodoros[iso()] = (state.pomodoros[iso()] || 0) + 1;
      // atribui o tempo à fase da última lição aberta hoje (ou à fase atual)
      const lp = state.lastLesson && state.lastLesson.day === iso() ? state.lastLesson.m : activeMonth();
      state.focusLog = state.focusLog || {};
      state.focusLog[D.months[lp].id] = (state.focusLog[D.months[lp].id] || 0) + MODES.focus.min;
      logActivity();
      persist();
      refresh();
      toast('Pomodoro concluído!', 'Faça uma pausa curta — você merece.', { icon: 'coffee', color: '#ffc46b', duration: 4500 });
      FX.celebrate(1);
      setMode('short');
    } else {
      toast('Pausa encerrada', 'Bora para o próximo foco?', { icon: 'timer' });
      setMode('focus');
    }
  }
  function setMode(mode) {
    clearInterval(timer.iv);
    timer.mode = mode;
    timer.total = timer.remaining = MODES[mode].min * 60;
    timer.running = false;
    $$('.mode-tabs button').forEach((b, i) => {
      const on = b.dataset.mode === mode;
      b.classList.toggle('active', on);
      b.setAttribute('aria-selected', String(on));
      if (on) $('#modePill').style.transform = `translateX(${i * 100}%)`;
    });
    renderTimer();
  }

  /* =======================================================================
     Check-up técnico (nivelamento)
     ======================================================================= */
  const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const fmtQ = s => esc(s).replace(/`([^`]+)`/g, '<code>$1</code>');
  const groupOf = area => D.skillGroups.find(g => g.skills.includes(area));
  const areaOrder = area => D.skillGroups.findIndex(g => g.skills.includes(area));
  let quiz = null;

  function lastCheckup() {
    const list = state.assessments || [];
    const a = list[list.length - 1];
    if (!a) return null;
    const byArea = {};
    a.results.forEach(r => {
      const b = byArea[r.area] = byArea[r.area] || { ok: 0, n: 0, idk: 0 };
      b.n++;
      if (r.r === 'ok') b.ok++;
      if (r.r === 'idk') b.idk++;
    });
    const ok = a.results.filter(r => r.r === 'ok').length;
    const best = Math.max(...list.map(x => x.results.filter(r => r.r === 'ok').length / x.results.length));
    return { date: a.date, ok, total: a.results.length, byArea, count: list.length, best };
  }

  function startQuiz() {
    const byArea = {};
    D.quiz.forEach((q, i) => { (byArea[q.area] = byArea[q.area] || []).push(i); });
    const picks = [];
    Object.keys(byArea).forEach(area => shuffle(byArea[area].slice()).slice(0, area === 'Rust' ? 2 : 1).forEach(i => picks.push(i)));
    picks.sort((a, b) => areaOrder(D.quiz[a].area) - areaOrder(D.quiz[b].area));
    quiz = { items: picks.map(id => ({ id, order: shuffle(D.quiz[id].options.map((_, k) => k)) })), idx: 0, answers: [], saved: false };
    openModal('');
    renderQuiz();
  }

  function renderQuiz() {
    if (!quiz) return;
    const root = $('#modalContent');
    if (quiz.idx >= quiz.items.length) { renderQuizResult(); return; }
    const it = quiz.items[quiz.idx];
    const q = D.quiz[it.id];
    const ans = quiz.answers[quiz.idx];
    const g = groupOf(q.area);
    const optCls = oi => !ans ? '' : oi === q.correct ? ' correct' : oi === ans.o ? ' wrong' : ' dim';
    const opts = it.order.map((oi, k) =>
      `<button class="quiz-opt${optCls(oi)}" data-action="quiz-answer" data-o="${oi}"${ans ? ' disabled' : ''}><span class="quiz-key">${'ABC'[k]}</span><span>${fmtQ(q.options[oi])}</span></button>`).join('') +
      `<button class="quiz-opt quiz-idk${ans && ans.o === -1 ? ' chosen' : ans ? ' dim' : ''}" data-action="quiz-answer" data-o="-1"${ans ? ' disabled' : ''}><span class="quiz-key">?</span><span>Não sei</span></button>`;
    const fb = !ans ? '' : `
      <div class="quiz-feedback ${ans.ok ? 'ok' : ans.o === -1 ? 'idk' : 'bad'}">
        <b>${ans.ok ? 'Correto!' : ans.o === -1 ? 'Tudo bem não saber — agora você sabe:' : 'Não foi dessa vez.'}</b>
        <p>${fmtQ(q.explain)}</p>
      </div>
      <div class="modal-actions"><button class="btn btn-primary" data-action="quiz-next" data-autofocus>${quiz.idx + 1 < quiz.items.length ? 'Próxima' : 'Ver resultado'}${svg('arrowR')}</button></div>`;
    root.innerHTML = `
      <div class="quiz" style="--accent:${g ? g.color : '#5ef0ff'}">
        <div class="quiz-top"><span class="eyebrow"><span class="eyebrow-dot"></span>Check-up · ${esc(g ? g.label : q.area)}</span><span class="quiz-count">${quiz.idx + 1}/${quiz.items.length}</span></div>
        <div class="bar bar-thin quiz-bar"><span style="width:${((quiz.idx + (ans ? 1 : 0)) / quiz.items.length * 100).toFixed(1)}%"></span></div>
        <h2 class="quiz-q" id="modalTitle">${fmtQ(q.q)}</h2>
        <div class="quiz-options" role="group" aria-label="Alternativas">${opts}</div>
        ${fb}
      </div>`;
    const f = root.querySelector(ans ? '[data-action="quiz-next"]' : '.quiz-opt');
    if (f) f.focus({ preventScroll: true });
    const panel = $('#modal .modal-panel');
    if (!ans) panel.scrollTop = 0;
    else root.querySelector('.modal-actions').scrollIntoView({ block: 'nearest', behavior: reduced ? 'auto' : 'smooth' });
  }

  function answerQuiz(o) {
    if (!quiz || quiz.answers[quiz.idx]) return;
    const q = D.quiz[quiz.items[quiz.idx].id];
    const ok = o === q.correct;
    quiz.answers[quiz.idx] = { o, ok };
    renderQuiz();
    if (ok) FX.burstFrom($('.quiz-opt.correct'), { count: 14, power: 5 });
  }

  function renderQuizResult() {
    const results = quiz.items.map((it, i) => ({ q: it.id, area: D.quiz[it.id].area, r: quiz.answers[i].ok ? 'ok' : quiz.answers[i].o === -1 ? 'idk' : 'wrong' }));
    if (!quiz.saved) {
      quiz.saved = true;
      state.assessments = state.assessments || [];
      state.assessments.push({ date: iso(), results });
      logActivity();
      persist();
      refresh();
    }
    const ok = results.filter(r => r.r === 'ok').length;
    const byArea = {};
    results.forEach(r => { const b = byArea[r.area] = byArea[r.area] || { ok: 0, n: 0 }; b.n++; if (r.r === 'ok') b.ok++; });
    const areas = Object.keys(byArea).sort((a, b) => areaOrder(a) - areaOrder(b));
    const weak = areas.filter(a => byArea[a].ok < byArea[a].n);
    const recs = weak.flatMap(a => D.months.map((m, i) => ({ m, i })).filter(x => x.m.skill === a));
    const prevList = state.assessments.slice(0, -1);
    const prev = prevList[prevList.length - 1];
    const prevOk = prev ? prev.results.filter(r => r.r === 'ok').length : null;
    const verdict = ok >= 9 ? 'Excelente domínio.' : ok >= 7 ? 'Base sólida — ajuste os pontos fracos.' : ok >= 4 ? 'Bom ponto de partida: o roadmap cobre as lacunas.' : 'Lacunas claras — ótimo, agora você sabe por onde começar.';
    $('#modalContent').innerHTML = `
      <div class="quiz quiz-result">
        <div class="eyebrow"><span class="eyebrow-dot"></span>Resultado do check-up</div>
        <div class="result-head">
          <div class="score-ring big"><svg viewBox="0 0 80 80" aria-hidden="true"><circle class="ring-track" cx="40" cy="40" r="34"/><circle class="ring-fill" id="quizRing" cx="40" cy="40" r="34" stroke="url(#gradCV)"/></svg><b>${ok}<small>/${results.length}</small></b></div>
          <div><h2 class="modal-title" id="modalTitle">${verdict}</h2><p class="modal-lede">${prevOk == null ? 'Este é o seu primeiro check-up registrado — refaça ao fim de cada fase para medir a evolução.' : `No check-up anterior (${prev.date.split('-').reverse().join('/')}) foram ${prevOk}/${prev.results.length}.`}</p></div>
        </div>
        <div class="checkup-areas">${areas.map(a => { const g = groupOf(a); const b = byArea[a]; return `<span class="area-chip ${b.ok === b.n ? 'ok' : b.ok ? 'mid' : 'bad'}" style="--accent:${g.color}">${svg(g.icon)}${esc(g.label)}<b>${b.ok}/${b.n}</b></span>`; }).join('')}</div>
        ${recs.length ? `<div class="mini-title quiz-recs-title">Para revisar no roadmap</div><div class="quiz-recs">${recs.map(x => `<button class="rec" data-action="goto-phase" data-i="${x.i}"><span>Fase ${x.m.phase}</span>${esc(x.m.title)}${svg('arrowUR')}</button>`).join('')}</div>` : ''}
        <div class="modal-actions"><button class="btn btn-ghost" data-action="quiz-start">Refazer</button><button class="btn btn-primary" data-action="close-modal" data-autofocus>Concluir</button></div>
      </div>`;
    $('#modal .modal-panel').scrollTop = 0;
    requestAnimationFrame(() => setRing($('#quizRing'), ok / results.length));
    if (ok >= 7) FX.celebrate(ok >= 9 ? 1.4 : 1);
    quiz = null;
  }

  function renderCheckup(M) {
    const el = $('#checkupResult');
    if (!el) return;
    const c = M.checkup;
    setText('#checkupBtnLabel', c ? 'Refazer check-up' : 'Fazer check-up');
    let html;
    if (!c) {
      html = `<div class="checkup-empty">${svg('target')}<b>Nenhum check-up ainda</b><span>Seu primeiro resultado aparece aqui, com o desempenho por área.</span></div>`;
    } else {
      const hist = (state.assessments || []).slice(-10);
      html = `
        <div class="checkup-score">
          <div class="score-ring"><svg viewBox="0 0 80 80" aria-hidden="true"><circle class="ring-track" cx="40" cy="40" r="34"/><circle class="ring-fill" data-ring-checkup cx="40" cy="40" r="34" stroke="url(#gradCV)"/></svg><b>${c.ok}<small>/${c.total}</small></b></div>
          <div><span class="stat-label">Último check-up</span><strong>${c.date.split('-').reverse().join('/')}</strong><small>${c.count} ${c.count === 1 ? 'check-up' : 'check-ups'} · melhor: ${Math.round(c.best * 100)}%</small></div>
          <div class="checkup-history" aria-label="Histórico de resultados">${hist.map(h => { const k = h.results.filter(r => r.r === 'ok').length; return `<i style="height:${Math.max(8, k / h.results.length * 100)}%" title="${h.date.split('-').reverse().join('/')}: ${k}/${h.results.length}"></i>`; }).join('')}</div>
        </div>
        <div class="checkup-areas">${Object.keys(c.byArea).sort((a, b) => areaOrder(a) - areaOrder(b)).map(a => { const g = groupOf(a); const b = c.byArea[a]; return `<span class="area-chip ${b.ok === b.n ? 'ok' : b.ok ? 'mid' : 'bad'}" style="--accent:${g.color}">${svg(g.icon)}${esc(g.label)}<b>${b.ok}/${b.n}</b></span>`; }).join('')}</div>`;
    }
    if (el._html !== html) {
      el.innerHTML = html;
      el._html = html;
      const ring = el.querySelector('[data-ring-checkup]');
      if (ring) setRing(ring, c.ok / c.total);
    }
  }

  /* =======================================================================
     Material de estudo (lições por tópico)
     ======================================================================= */
  const Lessons = window.CareerLessons = window.CareerLessons || { data: {} };
  const lessonLoads = {};
  function loadLessons(id) {
    if (Lessons.data[id]) return Promise.resolve(Lessons.data[id]);
    if (!lessonLoads[id]) {
      lessonLoads[id] = new Promise(resolve => {
        const s = document.createElement('script');
        s.src = `assets/lessons/${id}.js`;
        s.onload = () => resolve(Lessons.data[id] || null);
        s.onerror = () => { delete lessonLoads[id]; resolve(null); };
        document.head.appendChild(s);
      });
    }
    return lessonLoads[id];
  }
  const inlineMd = s => esc(s)
    .replace(/`([^`]+)`/g, '<code>$1</code>')
    .replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>')
    .replace(/\*([^*\s][^*]*)\*/g, '<em>$1</em>')
    .replace(/\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)/g, '<a href="$2" target="_blank" rel="noopener">$1</a>')
    .replace(/\[([^\]]+)\]\((#\/[\w\/-]+)\)/g, '<a href="$2" class="lesson-link">$1</a>');
  function md(src) {
    if (!src) return '';
    const out = [];
    const blocks = String(src).replace(/\r/g, '').split(/\n{2,}/);
    blocks.forEach(b => {
      const t = b.trim();
      if (!t) return;
      const fence = t.match(/^```(\w*)\n([\s\S]*?)\n?```$/);
      if (fence) { out.push(codeBlock(fence[2], fence[1] || 'rust')); return; }
      const lines = t.split('\n');
      if (lines.every(l => /^\s*[-•] /.test(l))) { out.push('<ul>' + lines.map(l => `<li>${inlineMd(l.replace(/^\s*[-•] /, ''))}</li>`).join('') + '</ul>'); return; }
      if (lines.every(l => /^\d+\. /.test(l))) { out.push('<ol>' + lines.map(l => `<li>${inlineMd(l.replace(/^\d+\. /, ''))}</li>`).join('') + '</ol>'); return; }
      if (/^> /.test(t)) { out.push(`<div class="callout">${inlineMd(t.replace(/^> ?/gm, ''))}</div>`); return; }
      out.push(`<p>${inlineMd(t).replace(/\n/g, '<br>')}</p>`);
    });
    return out.join('');
  }
  const LANG_LABEL = { rust: 'Rust', bash: 'Terminal', ts: 'TypeScript', proto: 'Protobuf', docker: 'Dockerfile', yaml: 'YAML', text: 'Texto', toml: 'TOML' };
  function codeBlock(code, lang) {
    const hl = window.CareerWidgets ? window.CareerWidgets.highlight(code, lang) : esc(code);
    return `<div class="code-card"><div class="code-bar"><span>${LANG_LABEL[lang] || lang}</span><button class="code-copy" data-action="copy-code">${svg('book')}Copiar</button></div><pre class="wg-code"><code>${hl}</code></pre></div>`;
  }

  let learnTarget = { m: 0, t: 0 };
  function lessonRoute(m, t) { return `learn/${D.months[m].id}/${t}`; }
  function openLesson(m, t) { state.lastLesson = { m, day: iso() }; persist(); showView(lessonRoute(m, t)); }

  function nextTopic() {
    const order = [activeMonth(), ...D.months.map((_, i) => i).filter(i => i !== activeMonth())];
    for (const m of order) {
      const t = D.months[m].tasks.findIndex((_, k) => !state.checks[ck(m, k)]);
      if (t >= 0) return { m, t };
    }
    return null;
  }

  const addDays = (n, from = new Date()) => { const d = new Date(from); d.setDate(d.getDate() + n); return iso(d); };
  const REVIEW_GAPS = [1, 7, 30];
  function dueReviews() {
    const today = iso();
    const out = [];
    Object.entries(state.reviews || {}).forEach(([key, r]) => {
      if (!r || r.due > today || !state.checks[key]) return;
      const [pid, t] = key.split(':');
      const m = D.months.findIndex(x => x.id === pid);
      if (m >= 0 && D.months[m].tasks[+t]) out.push({ m, t: +t, key, stage: r.stage });
    });
    return out.sort((a, b) => a.m - b.m || a.t - b.t);
  }
  function markReviewed(key) {
    const r = state.reviews && state.reviews[key];
    if (!r) return;
    const next = r.stage + 1;
    if (next >= REVIEW_GAPS.length) delete state.reviews[key];
    else state.reviews[key] = { stage: next, due: addDays(REVIEW_GAPS[next]) };
    logActivity();
    persist();
    refresh();
  }

  const fmtMin = m => m < 60 ? `${m} min` : `${Math.floor(m / 60)}h${m % 60 ? ' ' + pad(m % 60) : ''}`;

  function topicCard(nt, compact) {
    if (!nt) return `<div class="next-topic done">${svg('flag')}<div><small>Roadmap</small><b>Todos os tópicos concluídos!</b></div></div>`;
    const m = D.months[nt.m];
    return `<div class="next-topic${compact ? ' compact' : ''}">
      <span class="nt-art">${artImg(nt.m, '72px')}</span>
      <div class="nt-text"><small>Próximo tópico · Fase ${m.phase}</small><b>${esc(m.tasks[nt.t])}</b></div>
      <button class="btn btn-primary btn-sm" data-action="open-lesson" data-m="${nt.m}" data-t="${nt.t}">${svg('bookOpen')}Estudar</button>
    </div>`;
  }

  async function renderLesson() {
    const { m, t } = learnTarget;
    const month = D.months[m];
    const root = $('#learnRoot');
    window.CareerWidgets && window.CareerWidgets.unmountAll();
    root.innerHTML = `<div class="learn-loading">${svg('bookOpen')}Carregando material…</div>`;
    const data = await loadLessons(month.id);
    if (learnTarget.m !== m || learnTarget.t !== t) return;
    const L = data && data[t];
    const done = !!state.checks[ck(m, t)];
    const words = L ? [L.d, L.why, ...(L.ex || []).map(e => e.n || ''), ...(L.key || [])].join(' ').split(/\s+/).length : 0;
    const mins = Math.max(3, Math.round(words / 160) + (L && L.ex ? L.ex.length * 2 : 0) + (L && L.viz ? 3 : 0));
    const sec = (ic, title, body, cls = '') => `<section class="learn-sec ${cls}"><h2><span class="ls-ic">${svg(ic)}</span>${title}</h2>${body}</section>`;
    const prev = t > 0 ? { m, t: t - 1 } : m > 0 ? { m: m - 1, t: D.months[m - 1].tasks.length - 1 } : null;
    const next = t < month.tasks.length - 1 ? { m, t: t + 1 } : m < D.months.length - 1 ? { m: m + 1, t: 0 } : null;
    const navBtn = (x, dir) => x ? `<button class="learn-nav ${dir}" data-action="open-lesson" data-m="${x.m}" data-t="${x.t}"><small>${dir === 'prev' ? '← Anterior' : 'Próximo →'}</small><b>${esc(D.months[x.m].tasks[x.t])}</b></button>` : '<span></span>';
    const minutes = (state.focusLog || {})[month.id] || 0;

    root.innerHTML = `
      <div class="learn-grid">
        <article class="learn-main">
          <nav class="crumbs reveal"><button data-go="roadmap">Roadmap</button><span>/</span><button data-action="goto-phase" data-i="${m}">Fase ${month.phase} · ${esc(month.title)}</button></nav>
          <header class="learn-head card glow-border reveal">
            <span class="lh-art">${artImg(m, '140px')}</span>
            <div class="lh-text">
              <div class="eyebrow"><span class="eyebrow-dot"></span>Tópico ${t + 1} de ${month.tasks.length} · ${esc(month.skill)}</div>
              <h1>${esc(month.tasks[t])}</h1>
              <div class="lh-meta"><span>${svg('timer')}~${mins} min</span>${L && L.viz ? `<span>${svg('sparkle')}visual interativo</span>` : ''}<span class="${done ? 'ok' : ''}">${svg(done ? 'check' : 'target')}${done ? 'Estudado' : 'A estudar'}</span>${minutes ? `<span>${svg('flame')}${fmtMin(minutes)} na fase</span>` : ''}</div>
            </div>
          </header>
          ${!L ? `<div class="card learn-empty reveal">${svg('pen')}<b>Material deste tópico ainda não foi escrito.</b><span>Use os links da fase e marque quando estudar.</span></div>` : `
          ${sec('bookOpen', 'O que é', md(L.d), 'reveal')}
          ${L.why ? sec('wrench', 'No seu dia a dia', md(L.why), 'why reveal') : ''}
          ${L.viz ? sec('sparkle', 'Veja funcionando', '<div class="wg-host" id="lessonViz"></div>', 'reveal') : ''}
          ${L.ex && L.ex.length ? sec('code', 'Exemplos', L.ex.map(e => `<div class="ex">${e.t ? `<h3>${esc(e.t)}</h3>` : ''}${codeBlock(e.code, e.lang || 'rust')}${e.n ? `<div class="ex-note">${md(e.n)}</div>` : ''}</div>`).join(''), 'reveal') : ''}
          ${L.key && L.key.length ? sec('check', 'Pontos-chave', `<ul class="keys">${L.key.map(k => `<li>${inlineMd(k)}</li>`).join('')}</ul>`, 'reveal') : ''}
          ${sec('target', 'Teste do tópico', `<div class="topic-quiz" data-topic-quiz></div>`, 'reveal')}
          ${sec('code', 'Prática no laboratório', `<div data-topic-lab></div>`, 'reveal lab-sec')}
          ${L.links && L.links.length ? sec('globe', 'Para ir além', `<div class="links">${L.links.map(([label, url]) => { const inApp = url.startsWith('#/'); return `<a class="link-card${inApp ? ' in-app' : ''}" href="${esc(url)}"${inApp ? '' : ' target="_blank" rel="noopener"'}><span>${esc(label)}</span><small>${inApp ? 'Career OS' : esc(url.replace(/^https?:\/\//, '').split('/')[0])}</small>${svg(inApp ? 'book' : 'arrowUR')}</a>`; }).join('')}</div>`, 'reveal') : ''}`}
          <footer class="learn-foot card reveal">
            ${checkRow({ kind: 'road', attrs: `data-m="${m}" data-t="${t}"`, checked: done, text: 'Estudei e pratiquei este tópico', xp: 20 })}
            <div class="learn-navs">${navBtn(prev, 'prev')}${navBtn(next, 'next')}</div>
          </footer>
        </article>
        <aside class="learn-side card reveal">
          <div class="mini-title">Fase ${month.phase} · ${esc(month.title)}</div>
          <ol class="topic-list">${month.tasks.map((x, k) => `<li><button class="${k === t ? 'on' : ''}${state.checks[ck(m, k)] ? ' done' : ''}" data-action="open-lesson" data-m="${m}" data-t="${k}"><i>${state.checks[ck(m, k)] ? svg('check') : k + 1}</i><span>${esc(x)}</span></button></li>`).join('')}</ol>
          <button class="btn btn-ghost btn-sm" data-action="challenge" data-i="${m}">${svg('zap')}Desafio do mês</button>
        </aside>
      </div>`;
    if (L && L.viz) window.CareerWidgets && window.CareerWidgets.mount($('#lessonViz'), L.viz);
    let i = 0;
    $$('.reveal', root).forEach(el => el.style.setProperty('--i', Math.min(i++, 8)));
    root.classList.remove('in'); void root.offsetWidth; root.classList.add('in');
    const tq = root.querySelector('[data-topic-quiz]');
    if (tq && window.CareerQuiz) window.CareerQuiz.mountTopic(tq, m, t);
    const tl = root.querySelector('[data-topic-lab]');
    if (tl && window.CareerLab) window.CareerLab.mountTopic(tl, m, t);
    loadLessons(D.months[next ? next.m : m].id);
  }

  function updateLessonSide() {
    const { m } = learnTarget;
    $$('#learnRoot .topic-list button').forEach((b, k) => {
      const d = !!state.checks[ck(m, k)];
      if (b.classList.contains('done') !== d) { b.classList.toggle('done', d); b.querySelector('i').innerHTML = d ? svg('check') : k + 1; }
    });
  }

  /* Próximo tópico (dashboard e missão do dia) + revisões espaçadas */
  function renderStudySlots() {
    const nt = nextTopic();
    const key = nt ? `${nt.m}:${nt.t}` : 'done';
    ['#todayNext', '#dailyNext'].forEach(sel => {
      const el = $(sel);
      if (el && el._k !== key) { el._k = key; el.innerHTML = topicCard(nt, sel === '#todayNext'); }
    });
    renderFlashSlot();
    renderQuizSlot();
  }

  /* Revisão espaçada de perguntas: geral (Hoje) e por módulo (roadmap). */
  let quizSlotBusy = false;
  function renderQuizSlot() {
    const box = $('#dailyReviews');
    if (!box || !window.CareerQuiz || quizSlotBusy) return;
    quizSlotBusy = true;
    window.CareerQuiz.counts(null).then(c => {
      const k = [c.due, c.neu, c.pool].join(':');
      if (box._k === k) return;
      box._k = k;
      box.hidden = false;
      box.className = 'study-slot';
      box.innerHTML = `<a class="quiz-slot" href="#/review">
        <span class="flash-slot-ic">${svg('rotate')}</span>
        <span class="flash-slot-text"><small>Revisão espaçada</small><b>${!c.pool ? 'Estude um tópico para começar' : c.due + c.neu ? `${c.due} para revisar · ${c.neu} novas` : 'Tudo em dia'}</b><em>${c.pool} perguntas dos tópicos estudados</em></span>
        <span class="btn btn-ghost btn-sm">${svg('play')}Revisão geral</span></a>`;
    }).catch(() => {}).finally(() => { quizSlotBusy = false; });
  }
  let phaseDueTimer = 0;
  function refreshPhaseDue() {
    if (!window.CareerQuiz) return;
    clearTimeout(phaseDueTimer);
    phaseDueTimer = setTimeout(async () => {
      for (let i = 0; i < D.months.length; i++) {
        const card = $('#phase-' + i);
        if (!card) continue;
        const pl = card.querySelector('[data-pl-count]');
        if (pl && window.CareerLab && card.classList.contains('open')) window.CareerLab.phaseCounts(i).then(c => { pl.textContent = c.total ? `${c.ok}/${c.total}` : ''; }).catch(() => {});
        const el = card.querySelector('[data-pq-due]');
        const btn = card.querySelector('[data-pq-review]');
        const any = D.months[i].tasks.some((_, k) => state.checks[ck(i, k)] || (state.qz || {})[ck(i, k)]);
        if (!any) { el.hidden = true; btn.classList.add('btn-ghost'); btn.classList.remove('btn-primary'); continue; }
        try {
          const c = await window.CareerQuiz.counts(i);
          el.hidden = false;
          el.textContent = c.due + c.neu ? `${c.due + c.neu} para revisar hoje` : 'Revisão em dia';
          btn.classList.toggle('btn-primary', c.due + c.neu > 0);
          btn.classList.toggle('btn-ghost', !(c.due + c.neu));
        } catch (e) { /* ok */ }
      }
    }, 400);
  }

  let flashSlotBusy = false;
  function renderFlashSlot() {
    const el = $('#dailyFlash');
    if (!el || !window.CareerFlash || flashSlotBusy) return;
    flashSlotBusy = true;
    window.CareerFlash.summary().then(s => {
      const k = [s.due, s.neu, s.today, s.any].join(':');
      if (el._k === k) return;
      el._k = k;
      el.innerHTML = `<button class="flash-slot" data-go="flash">
        <span class="flash-slot-ic">${svg('layers')}</span>
        <span class="flash-slot-text"><small>Flashcards de hoje</small><b>${!s.any ? 'Comece seu baralho de inglês' : s.due + s.neu ? `${s.due} para revisar · ${s.neu} novas` : 'Tudo em dia'}</b>${s.today ? `<em>${s.today} feitas hoje</em>` : ''}</span>
        <span class="btn btn-ghost btn-sm">${svg('play')}Estudar</span></button>`;
    }).catch(() => {}).finally(() => { flashSlotBusy = false; });
  }

  function lessonQuiz(btn) {
    const box = btn.closest('[data-lq]');
    const q = box._q;
    if (!q || box.dataset.done) return;
    box.dataset.done = '1';
    const o = +btn.dataset.o;
    box.querySelectorAll('.quiz-opt').forEach((b, i) => { b.disabled = true; b.classList.add(i === q.a ? 'correct' : i === o ? 'wrong' : 'dim'); });
    const fb = box.querySelector('.lq-fb');
    fb.hidden = false;
    fb.className = 'lq-fb quiz-feedback ' + (o === q.a ? 'ok' : 'bad');
    fb.innerHTML = `<b>${o === q.a ? 'Correto!' : 'Não foi dessa vez.'}</b><p>${inlineMd(q.e || '')}</p>`;
    if (o === q.a) FX.burstFrom(btn, { count: 14, power: 5 });
  }

  /* =======================================================================
     Ações
     ======================================================================= */
  function englishCheckin() {
    state.english[iso() + '-checkin'] = true;
    logActivity();
    persist();
    refresh();
    toast('Prática de inglês registrada', '+15 XP', { icon: 'languages', color: '#9d7bff' });
  }

  let notesTimer = 0;
  function saveNotes(silent) {
    state.notes[iso()] = $('#notes').value;
    persist();
    const t = new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
    setText('#notesStatus', `Salvo às ${t}`);
    if (!silent) toast('Notas salvas', 'Guardadas neste navegador.', { icon: 'cloud' });
  }

  function saveSentence() {
    const input = $('#englishSentence');
    const s = input.value.trim();
    if (!s) { input.focus(); return; }
    state.sentences.push(s);
    persist();
    input.value = '';
    buildSentences(true);
    toast('Frase salva', s.length > 48 ? s.slice(0, 48) + '…' : s, { icon: 'pen', color: '#6dffb0' });
  }

  function saveJournal() {
    const ta = $('#journal');
    const t = ta.value.trim();
    if (!t) { ta.focus(); return; }
    state.journal.push({ date: new Date().toLocaleDateString('pt-BR'), text: t });
    ta.value = '';
    persist();
    buildJournal(true);
    toast('Entrada registrada', 'Seu diário de evolução cresceu.', { icon: 'book', color: '#9d7bff' });
  }

  function speak(btn) {
    if (!('speechSynthesis' in window)) { toast('Áudio indisponível', 'Seu navegador não suporta síntese de voz.', { icon: 'volume', color: '#ff7a8f' }); return; }
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(btn.dataset.text);
    u.lang = 'en-US';
    u.rate = 0.92;
    const voice = speechSynthesis.getVoices().find(v => /^en(-|_)US/i.test(v.lang));
    if (voice) u.voice = voice;
    $$('.speak-btn.speaking').forEach(b => b.classList.remove('speaking'));
    btn.classList.add('speaking');
    u.onend = u.onerror = () => btn.classList.remove('speaking');
    speechSynthesis.speak(u);
  }

  const ACTIONS = {
    'palette': openPalette,
    'close-palette': closePalette,
    'close-modal': () => { quiz = null; closeModal(); },
    'toggle-phase': el => { const card = el.closest('.phase'); setPhaseOpen(card, !card.classList.contains('open')); },
    'goto-phase': el => { closeModal(); openPhase(+el.dataset.i); },
    'challenge': el => openChallenge(+el.dataset.i),
    'open-current-challenge': () => openChallenge(activeMonth()),
    'reset': confirmReset,
    'open-data': openData,
    'export-data': exportData,
    'confirm-import': () => { if (pendingImport) { const d = pendingImport; pendingImport = null; closeModal(); applyState(d, 'Backup importado.'); persist(); } },
    'sync-create': () => { sync = { code: newSyncCode(), auto: true }; saveSync(); openData(); cloudPush(false); },
    'sync-join': () => {
      const c = normCode($('#syncCodeIn').value);
      if (!SYNC_RE.test(c)) { setSyncStatus('Código inválido: 16 letras/números.', 'err'); return; }
      sync = { code: c, auto: true }; saveSync(); openData(); cloudPull({});
    },
    'sync-push': () => cloudPush(false),
    'sync-pull': () => cloudPull({}),
    'sync-forget': () => { sync = {}; saveSync(); openData(); toast('Sincronização desligada', 'Os dados continuam neste navegador.', { icon: 'cloud', color: '#ffc46b' }); },
    'copy-sync': el => { (navigator.clipboard ? navigator.clipboard.writeText(sync.code) : Promise.reject()).then(() => { el.textContent = 'Copiado!'; setTimeout(() => { el.textContent = 'Copiar'; }, 1400); }).catch(() => {}); },
    'confirm-reset': doReset,
    'save-notes': () => saveNotes(false),
    'english-checkin': englishCheckin,
    'save-sentence': saveSentence,
    'save-journal': saveJournal,
    'speak': speak,
    'open-lesson': el => { closeModal(); openLesson(+el.dataset.m, +el.dataset.t); },
    'lesson-quiz': lessonQuiz,
    'review-done': el => { markReviewed(el.dataset.key); toast('Revisão registrada', 'Próxima revisão agendada.', { icon: 'rotate', color: '#9d7bff' }); },
    'copy-code': el => {
      const code = el.closest('.code-card').querySelector('code').textContent;
      (navigator.clipboard ? navigator.clipboard.writeText(code) : Promise.reject()).then(() => { el.lastChild.textContent = 'Copiado!'; setTimeout(() => { el.lastChild.textContent = 'Copiar'; }, 1400); }).catch(() => toast('Não foi possível copiar', '', { icon: 'x', color: '#ff7a8f' }));
    },
    'quiz-start': startQuiz,
    'quiz-answer': el => answerQuiz(+el.dataset.o),
    'quiz-next': () => { if (quiz) { quiz.idx++; renderQuiz(); } },
    'phrase-filter': el => {
      phraseFilter = el.dataset.tag;
      $$('#phraseFilters .chip').forEach(c => { const on = c.dataset.tag === phraseFilter; c.classList.toggle('active', on); c.setAttribute('aria-pressed', String(on)); });
      $$('#phrases .flip').forEach(f => { f.hidden = phraseFilter !== 'Todas' && f.dataset.tag !== phraseFilter; });
    }
  };

  const XP_BY_KIND = { road: 20, today: 10, challenge: 50, extra: 30, english: 15, monthChallenge: 50 };

  function onCheck(el) {
    const on = el.checked;
    const i = +el.dataset.i;
    const kind = el.dataset.kind;
    let xp = XP_BY_KIND[kind] || 0;
    switch (kind) {
      case 'road': {
        const key = ck(+el.dataset.m, +el.dataset.t);
        state.checks[key] = on;
        state.reviews = state.reviews || {};
        if (on) state.reviews[key] = { stage: 0, due: addDays(REVIEW_GAPS[0]) }; else delete state.reviews[key];
        $$(`input[data-kind="road"][data-m="${el.dataset.m}"][data-t="${el.dataset.t}"]`).forEach(x => { if (x !== el) syncCheck(x, on); });
        break;
      }
      case 'today':
        setTodayDone(i, on);
        $$(`input[data-kind="today"][data-i="${i}"]`).forEach(x => syncCheck(x, on));
        break;
      case 'challenge': state.challengeChecks[iso()] = on; break;
      case 'extra': state.extraChecks[iso()] = on; break;
      case 'phrase': {
        state.phraseChecks = state.phraseChecks || {};
        state.phraseChecks[i] = on;
        const card = el.closest('.flip');
        if (card) card.classList.toggle('practiced', on);
        break;
      }
      case 'english': {
        const k = iso() + '-' + i;
        state.englishDaily = state.englishDaily || {};
        state.englishDaily[iso()] = state.englishDaily[iso()] || {};
        state.englishDaily[iso()][i] = on;
        // Como na versão original, a prática conta uma vez por item/dia (desmarcar não remove o XP).
        if (state.english[k]) xp = 0;
        if (on) state.english[k] = true;
        break;
      }
      case 'monthChallenge':
        state.monthChallenges = state.monthChallenges || {};
        state.monthChallenges[D.months[i].id] = on;
        break;
      default: return;
    }
    const row = el.closest('.check-row');
    if (row) {
      row.classList.toggle('done', on);
      if (on) { row.classList.remove('just'); void row.offsetWidth; row.classList.add('just'); }
    }
    if (on) {
      logActivity();
      const cb = row && row.querySelector('.cb');
      FX.burstFrom(cb);
      if (xp) FX.floatText(cb, `+${xp} XP`);
    }
    persist();
    refresh();
  }

  /* =======================================================================
     Eventos
     ======================================================================= */
  function bindEvents() {
    document.addEventListener('click', e => {
      const t = e.target instanceof Element ? e.target : null;
      if (!t) return;
      const nav = t.closest('[data-nav]');
      if (nav) { showView(nav.dataset.nav); return; }
      const go = t.closest('[data-go]');
      if (go) { e.preventDefault(); showView(go.dataset.go); return; }
      const act = t.closest('[data-action]');
      if (act && !ACTIONS[act.dataset.action] && window.CareerFlash && window.CareerFlash.actions[act.dataset.action]) { window.CareerFlash.actions[act.dataset.action](act, e); return; }
      if (act && ACTIONS[act.dataset.action]) {
        if (act.dataset.action === 'toggle-phase' && t.closest('label, input, .phase-body')) return;
        ACTIONS[act.dataset.action](act, e);
        return;
      }
      const pal = t.closest('[data-pal]');
      if (pal) { runPalette(+pal.dataset.pal); return; }
      const flip = t.closest('[data-flip]');
      if (flip && !t.closest('label, button, input')) toggleFlip(flip);
    });

    document.addEventListener('change', e => {
      const el = e.target;
      if (el.id === 'importFile') { importData(el.files[0]); el.value = ''; return; }
      if (el.id === 'syncAuto') { sync.auto = el.checked; saveSync(); if (el.checked) scheduleCloudPush(); return; }
      if (el instanceof HTMLInputElement && el.type === 'checkbox' && el.dataset.kind) onCheck(el);
    });

    document.addEventListener('keydown', e => {
      const typing = e.target instanceof Element && e.target.matches('input, textarea');
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); $('#palette').hidden ? openPalette() : closePalette(); return; }
      if (e.key === 'Escape') { if (!$('#palette').hidden) closePalette(); else { quiz = null; closeModal(); } return; }
      if (quiz && !$('#modal').hidden && !typing) {
        const k = e.key.toLowerCase();
        const pos = { a: 0, b: 1, c: 2, '1': 0, '2': 1, '3': 2 }[k];
        if (pos != null && !quiz.answers[quiz.idx]) { e.preventDefault(); answerQuiz(quiz.items[quiz.idx].order[pos]); return; }
        if ((k === '?' || k === '4' || k === 'd') && !quiz.answers[quiz.idx]) { e.preventDefault(); answerQuiz(-1); return; }
      }
      if (!$('#palette').hidden) {
        if (e.key === 'ArrowDown') { e.preventDefault(); movePalette(1); }
        else if (e.key === 'ArrowUp') { e.preventDefault(); movePalette(-1); }
        else if (e.key === 'Enter') { e.preventDefault(); runPalette(palIdx); }
        return;
      }
      if (!typing && e.key === '/' ) { e.preventDefault(); openPalette(); return; }
      const flip = e.target instanceof Element && e.target.matches('[data-flip]') ? e.target : null;
      if (flip && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); toggleFlip(flip); }
      if (e.target.id === 'englishSentence' && e.key === 'Enter') { e.preventDefault(); saveSentence(); }
      if (e.target.id === 'journal' && e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); saveJournal(); }
    });

    $('#paletteInput').addEventListener('input', renderPalette);
    $('#paletteList').addEventListener('pointermove', e => {
      const it = e.target instanceof Element && e.target.closest('[data-pal]');
      if (it && +it.dataset.pal !== palIdx) movePalette(+it.dataset.pal - palIdx);
    });

    $('#notes').addEventListener('input', () => {
      setText('#notesStatus', 'Salvando…');
      clearTimeout(notesTimer);
      notesTimer = setTimeout(() => saveNotes(true), 700);
    });

    $('#timerStart').addEventListener('click', toggleTimer);
    $('#timerReset').addEventListener('click', () => setMode(timer.mode));
    $$('.mode-tabs button').forEach(b => b.addEventListener('click', () => setMode(b.dataset.mode)));

    window.addEventListener('popstate', () => showView(parseHash(), { fromHistory: true }));
    window.addEventListener('hashchange', () => showView(parseHash(), { fromHistory: true }));
    window.addEventListener('career:open-phase', e => openPhase(e.detail));
    let rz = 0;
    window.addEventListener('resize', () => { cancelAnimationFrame(rz); rz = requestAnimationFrame(moveIndicator); });
    document.addEventListener('visibilitychange', () => { if (!document.hidden) { if (timer.running) tickTimer(); if (builtDay !== iso()) refresh(); } });
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(moveIndicator);
  }

  function toggleFlip(card) {
    const on = !card.classList.contains('flipped');
    card.classList.toggle('flipped', on);
    card.setAttribute('aria-pressed', String(on));
  }

  /* =======================================================================
     Init
     ======================================================================= */
  function buildAll() {
    buildToday();
    buildRoadmap();
    buildSkills();
    buildEnglish();
    buildBadges();
    buildJournal();
  }

  function boot() {
    const el = $('#boot');
    let seen = false;
    try { seen = sessionStorage.getItem('careerOS.booted') === '1'; sessionStorage.setItem('careerOS.booted', '1'); } catch (e) { /* ok */ }
    const minTime = reduced || seen ? 0 : 1250;
    const wait = Math.max(0, minTime - performance.now());
    setTimeout(() => {
      document.documentElement.classList.add('booted');
      if (el) { el.classList.add('out'); setTimeout(() => el.remove(), 900); }
      const sec = $('#view-' + current);
      if (sec) {
        sec.classList.remove('in');
        void sec.offsetWidth;
        sec.classList.add('in');
        $$('[data-count]', sec).forEach(c => FX.countUp(c, c._target != null ? c._target : 0, { from: 0 }));
      }
    }, wait);
  }

  function init() {
    hydrateIcons();
    splitText();
    const isMac = /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);
    setText('#kbdHint', isMac ? '⌘ K' : 'Ctrl K');
    setText('#headerDate', new Date().toLocaleDateString('pt-BR', { weekday: 'short', day: '2-digit', month: 'short', year: 'numeric' }).replace(/\./g, '').toUpperCase());
    buildAll();
    bindEvents();
    refresh();
    setMode('focus');
    showView(parseHash(), { initial: true });
    boot();
    if ('serviceWorker' in navigator && canCloud && !/^(localhost|127\.0\.0\.1)$/.test(location.hostname) || 'serviceWorker' in navigator && /[?&]sw=1/.test(location.search)) {
      window.addEventListener('load', () => navigator.serviceWorker.register('/sw.js').catch(() => {}));
    }
    if (canCloud && sync.code && sync.auto) setTimeout(() => cloudPull({ auto: true }), 1800);
    if (migratedLegacy) {
      persist();
      setTimeout(() => toast('Roadmap atualizado', 'As fases mudaram; seu checklist antigo foi guardado à parte.', { icon: 'map', color: '#9d7bff', duration: 6000 }), 1600);
    }
  }

  /* Ponte para módulos carregados à parte (flash.js). */
  window.CareerApp = {
    state: () => state, persist, toast, svg, iso, refresh, openModal, closeModal,
    hydrate: hydrateIcons, go: v => showView(v), current: () => current,
    logActivity: () => { logActivity(); persist(); },
    flushSync: () => flushCloudPush(),
    lessons: id => loadLessons(id), md: s => inlineMd(s), mdBlock: s => md(s), data: D,
    syncCode: () => (canCloud && sync.code ? sync.code : null)
  };

  init();
})();
