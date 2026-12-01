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
  const VIEWS = ['dashboard', 'daily', 'roadmap', 'skills', 'english', 'achievements'];
  const TITLES = { dashboard: 'Visão geral', daily: 'Missão do dia', roadmap: 'Roadmap', skills: 'Skills', english: 'English lab', achievements: 'Conquistas' };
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
  function persist() {
    try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) { /* armazenamento indisponível */ }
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
    const xp = done * 20 + dailyTaskCount() * 10 + count(state.challengeChecks) * 50 + count(state.extraChecks) * 30 + english * 15 + monthCh * 50;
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
      xp, lvl: levelFor(xp), streak: st, english, monthCh, phasesDone,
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
          <div class="phase-meta"><span><b>Foco</b>${esc(m.focus)}</span><span><b>Skill</b>${esc(m.skill)}</span></div>
          <div class="task-grid">${m.tasks.map((t, k) => checkRow({ kind: 'road', attrs: `data-m="${i}" data-t="${k}"`, checked: !!state.checks[ck(i, k)], text: t })).join('')}</div>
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
    setText('#pomoCount', `${pomos} ${pomos === 1 ? 'sessão' : 'sessões'} hoje`);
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
  const parseHash = () => { const v = location.hash.replace(/^#\/?/, ''); return VIEWS.includes(v) ? v : 'dashboard'; };

  function showView(v, o = {}) {
    if (!VIEWS.includes(v)) v = 'dashboard';
    if (v === current) return;
    current = v;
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
      const on = b.dataset.nav === v;
      b.classList.toggle('active', on);
      if (on) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
    });
    moveIndicator();
    if (!o.initial) window.scrollTo({ top: 0, behavior: 'instant' });
    if (!o.fromHistory) {
      const h = '#/' + v;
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
     Paleta de comandos
     ======================================================================= */
  let palItems = [], palIdx = 0;
  const norm = s => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

  function commands() {
    const nav = [['dashboard', 'Visão geral', 'home'], ['daily', 'Missão do dia', 'target'], ['roadmap', 'Roadmap', 'map'], ['skills', 'Skills', 'hex'], ['english', 'English lab', 'languages'], ['achievements', 'Conquistas', 'trophy']];
    return [
      ...nav.map(([v, l, ic]) => ({ group: 'Navegar', label: l, icon: ic, run: () => showView(v) })),
      { group: 'Ações', label: timer.running ? 'Pausar Pomodoro' : 'Iniciar Pomodoro', icon: 'timer', run: () => { showView('daily'); toggleTimer(); } },
      { group: 'Ações', label: 'Registrar prática de inglês', icon: 'check', run: englishCheckin },
      { group: 'Ações', label: 'Abrir desafio do mês atual', icon: 'zap', run: () => openChallenge(activeMonth()) },
      { group: 'Ações', label: 'Fazer check-up técnico', icon: 'target', run: () => { showView('skills'); setTimeout(startQuiz, 250); } },
      { group: 'Ações', label: 'Escrever no diário', icon: 'pen', run: () => { showView('achievements'); setTimeout(() => { const j = $('#journal'); j.scrollIntoView({ behavior: 'smooth', block: 'center' }); j.focus({ preventScroll: true }); }, 200); } },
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
    palItems = commands().filter(c => !q || norm(`${c.label} ${c.hint || ''} ${c.group}`).includes(q));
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
    'confirm-reset': doReset,
    'save-notes': () => saveNotes(false),
    'english-checkin': englishCheckin,
    'save-sentence': saveSentence,
    'save-journal': saveJournal,
    'speak': speak,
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
      case 'road': state.checks[ck(+el.dataset.m, +el.dataset.t)] = on; break;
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
    if (migratedLegacy) {
      persist();
      setTimeout(() => toast('Roadmap atualizado', 'As fases mudaram; seu checklist antigo foi guardado à parte.', { icon: 'map', color: '#9d7bff', duration: 6000 }), 1600);
    }
  }

  init();
})();
