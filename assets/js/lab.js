/* Career OS — Laboratório: exercícios práticos com uma IDE no navegador e testes já definidos.
   - Rust: o programa (seu código + testes + executor) roda no Rust Playground oficial via /api/run.
   - JavaScript: roda num Web Worker isolado no próprio navegador.
   - Configuração (udev, Dockerfile, CI, .proto, comandos): verificações automáticas do conteúdo.
   Estado (sincronizado): state.lab[id] = { ok, at, n }   state.labCode[id] = rascunho do código */
(function () {
  'use strict';

  const App = () => window.CareerApp;
  const Core = () => window.CareerLabCore;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const svg = n => App().svg(n);
  const D = () => App().data;
  const LANG = { rust: 'Rust', js: 'JavaScript', text: 'Configuração' };
  const HL = { rust: 'rust', js: 'ts' };
  const hlFor = ex => HL[ex.lang] || (/\.proto$/.test(ex.file) ? 'proto' : /Dockerfile/.test(ex.file) ? 'docker' : /\.ya?ml$/.test(ex.file) ? 'yaml' : /\.(sh|rules)$/.test(ex.file) ? 'bash' : 'text');

  function S() {
    const s = App().state();
    s.lab = s.lab || {}; s.labCode = s.labCode || {};
    return s;
  }

  /* ---------------- dados ---------------- */
  window.CareerLabData = window.CareerLabData || {};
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
  async function exercises(m) {
    const id = D().months[m].id;
    if (!window.CareerLabData[id]) await loadScript(`assets/lab/${id}.js`).catch(() => {});
    return window.CareerLabData[id] || [];
  }
  const done = id => !!(S().lab[id] && S().lab[id].ok);

  /* ======================================================================
     Editor (textarea + camada de destaque + números de linha)
     ====================================================================== */
  function createEditor(host, { code, lang, readOnly, onChange, onRun }) {
    host.innerHTML = `<div class="ide-ed${readOnly ? ' ro' : ''}"><div class="ide-gutter" aria-hidden="true"></div><div class="ide-area"><pre class="ide-hl" aria-hidden="true"><code></code></pre><textarea spellcheck="false" autocapitalize="off" autocomplete="off" autocorrect="off" wrap="off" aria-label="Editor de código" ${readOnly ? 'readonly' : ''}></textarea></div></div>`;
    const ta = $('textarea', host), hl = $('.ide-hl code', host), pre = $('.ide-hl', host), gut = $('.ide-gutter', host);
    ta.value = code;
    const paint = () => {
      const v = ta.value;
      hl.innerHTML = (window.CareerWidgets ? window.CareerWidgets.highlight(v, lang) : esc(v)) + '\n';
      const n = v.split('\n').length;
      if (gut._n !== n) { gut._n = n; gut.innerHTML = Array.from({ length: n }, (_, i) => `<span>${i + 1}</span>`).join(''); }
      ta.style.height = 'auto';
      ta.style.height = Math.max(ta.scrollHeight, 220) + 'px';
    };
    const insert = text => {
      ta.focus();
      if (!document.execCommand || !document.execCommand('insertText', false, text)) ta.setRangeText(text, ta.selectionStart, ta.selectionEnd, 'end');
    };
    ta.addEventListener('input', () => { paint(); if (onChange) onChange(ta.value); });
    ta.addEventListener('scroll', () => { pre.scrollLeft = ta.scrollLeft; });
    ta.addEventListener('keydown', e => {
      if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') { e.preventDefault(); if (onRun) onRun(); return; }
      if (readOnly) return;
      const v = ta.value, s = ta.selectionStart, en = ta.selectionEnd;
      if (e.key === 'Tab') {
        e.preventDefault();
        const ls = v.lastIndexOf('\n', s - 1) + 1;
        if (s === en && !e.shiftKey) return insert('    ');
        /* indenta/desindenta as linhas selecionadas */
        const le = v.indexOf('\n', en - (en > s && v[en - 1] === '\n' ? 1 : 0));
        const end = le < 0 ? v.length : le;
        const block = v.slice(ls, end);
        const out = e.shiftKey ? block.replace(/^ {1,4}/gm, '') : block.replace(/^/gm, '    ');
        ta.setSelectionRange(ls, end);
        insert(out);
        ta.setSelectionRange(ls, ls + out.length);
        return;
      }
      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        const ls = v.lastIndexOf('\n', s - 1) + 1;
        const indent = (v.slice(ls, s).match(/^\s*/) || [''])[0];
        const prev = v.slice(0, s).trimEnd().slice(-1);
        const next = v.slice(en).trimStart()[0];
        if ('{[('.includes(prev) && prev && '}])'.includes(next || '') && next) insert('\n' + indent + '    \n' + indent), ta.setSelectionRange(s + indent.length + 5, s + indent.length + 5);
        else insert('\n' + indent + ('{[('.includes(prev) && prev ? '    ' : ''));
        return;
      }
      if (e.key === '}' && /^\s+$/.test(v.slice(v.lastIndexOf('\n', s - 1) + 1, s)) && s === en) {
        const ls = v.lastIndexOf('\n', s - 1) + 1;
        const cur = v.slice(ls, s);
        if (cur.length >= 4) { e.preventDefault(); ta.setSelectionRange(s - 4, s); insert('}'); }
      }
    });
    paint();
    return { get value() { return ta.value; }, set value(x) { ta.value = x; paint(); }, focus: () => ta.focus(), paint };
  }

  /* ======================================================================
     Execução
     ====================================================================== */
  async function runRust(ex, code) {
    if (!/^https?:$/.test(location.protocol)) return { compiled: false, results: [], log: 'Para rodar Rust, abra o app pelo site (o código é executado no Rust Playground).' };
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 40000);
    try {
      const r = await fetch('/api/run', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ code: Core().rustProgram(ex, code) }), signal: ctrl.signal });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) return { compiled: false, results: [], log: j.error === 'timeout' ? 'O Rust Playground demorou demais para responder. Tente de novo.' : 'Não foi possível falar com o Rust Playground agora. Verifique a conexão e tente de novo.' };
      return Core().parseRust(ex, j);
    } catch (e) {
      return { compiled: false, results: [], log: navigator.onLine === false ? 'Sem conexão: exercícios de Rust precisam de internet (os de configuração e JavaScript funcionam offline).' : 'Tempo esgotado ao executar. Tente de novo.' };
    } finally { clearTimeout(timer); }
  }
  function runJs(ex, code) {
    return new Promise(resolve => {
      const url = URL.createObjectURL(new Blob([Core().jsWorkerSource(ex, code)], { type: 'text/javascript' }));
      const w = new Worker(url);
      const end = r => { clearTimeout(t); w.terminate(); URL.revokeObjectURL(url); resolve(r); };
      const t = setTimeout(() => end({ compiled: false, results: [], log: 'Tempo esgotado (4 s). Há um loop infinito ou uma Promise que nunca termina?' }), 4000);
      w.onmessage = e => end(e.data);
      w.onerror = e => { e.preventDefault(); end({ compiled: false, results: [], log: String(e.message || 'Erro de sintaxe') }); };
    });
  }
  const run = (ex, code) => ex.lang === 'rust' ? runRust(ex, code) : ex.lang === 'js' ? runJs(ex, code) : Promise.resolve(Core().checkText(ex, code));

  /* ======================================================================
     Telas
     ====================================================================== */
  let ctx = null;   // exercício aberto
  async function openRoute(root, route) {
    const [, pid, n] = String(route).split('/');
    const m = pid ? D().months.findIndex(x => x.id === pid) : -1;
    if (m >= 0 && n != null) return openExercise(root, m, +n);
    return listAll(root, m >= 0 ? m : null);
  }

  async function listAll(root, only) {
    ctx = null;
    const ms = only == null ? D().months.map((_, i) => i) : [only];
    root.innerHTML = `<div class="page-head reveal"><div><div class="eyebrow"><span class="eyebrow-dot"></span>Prática com testes</div><h1 class="display">Labora<em>tório.</em></h1><p class="lede">Exercícios práticos numa IDE no navegador. Cada um vem com testes prontos: escreva o código, rode e veja o que passou.</p></div></div><div class="lab-list" id="labList"><p class="wg-muted">Carregando exercícios…</p></div>`;
    const blocks = [];
    let total = 0, ok = 0;
    for (const m of ms) {
      const list = await exercises(m);
      if (!list.length) continue;
      const ph = D().months[m];
      total += list.length; ok += list.filter(x => done(x.id)).length;
      blocks.push(`<section class="lab-phase"><div class="lab-phase-head"><span>Fase ${ph.phase} · ${esc(ph.title)}</span><small>${list.filter(x => done(x.id)).length}/${list.length}</small></div><div class="lab-cards">${list.map((x, i) => cardHtml(m, i, x)).join('')}</div></section>`);
    }
    const el = $('#labList', root);
    if (!el) return;
    el.innerHTML = `<div class="lab-summary"><b>${ok}/${total}</b><span>exercícios resolvidos</span></div>` + blocks.join('');
  }
  function cardHtml(m, i, x) {
    const ph = D().months[m];
    return `<a class="lab-card${done(x.id) ? ' done' : ''}" href="#/lab/${ph.id}/${i}">
      <span class="lab-lang ${x.lang}">${LANG[x.lang]}</span>
      <b>${esc(x.title)}</b>
      <small>${esc(ph.tasks[x.t] || '')}</small>
      <span class="lab-state">${done(x.id) ? `${svg('check')}Resolvido` : `${svg('code')}${x.tests.length} testes`}</span></a>`;
  }

  function testsView(ex) {
    if (ex.lang === 'text') return `<ul class="ide-checks">${ex.tests.map(t => `<li>${svg('target')}${esc(t.n)}</li>`).join('')}</ul>`;
    const code = ex.lang === 'rust'
      ? ex.tests.map(t => `#[test]\nfn ${t.n.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '')}() {\n${t.c.replace(/^/gm, '    ')}\n}`).join('\n\n')
      : ex.tests.map(t => `test(${JSON.stringify(t.n)}, async () => {\n${t.c.replace(/^/gm, '  ')}\n});`).join('\n\n');
    return `<pre class="wg-code ide-ro"><code>${window.CareerWidgets ? window.CareerWidgets.highlight(code, hlFor(ex)) : esc(code)}</code></pre>`;
  }

  async function openExercise(root, m, n) {
    const list = await exercises(m);
    const ex = list[n];
    const ph = D().months[m];
    if (!ex) { root.innerHTML = '<p class="wg-muted">Exercício não encontrado.</p>'; return; }
    const s = S();
    const draft = s.labCode[ex.id];
    root.innerHTML = `
      <div class="ide">
        <aside class="ide-side">
          <a class="ide-back" href="#/lab/${ph.id}">${svg('arrowR')}Fase ${ph.phase} · Laboratório</a>
          <div class="ide-meta"><span class="lab-lang ${ex.lang}">${LANG[ex.lang]}</span><span>${n + 1}/${list.length}</span>${done(ex.id) ? `<span class="ide-done">${svg('check')}Resolvido</span>` : ''}</div>
          <h1 class="ide-title">${esc(ex.title)}</h1>
          <a class="ide-topic" href="#/learn/${ph.id}/${ex.t}">${svg('bookOpen')}${esc(ph.tasks[ex.t] || '')}</a>
          <div class="ide-desc">${App().mdBlock(ex.desc)}</div>
          <div class="ide-help">
            <button class="btn btn-ghost btn-sm" data-ide="hint">${svg('sparkle')}Dica</button>
            <button class="btn btn-ghost btn-sm" data-ide="solution">${svg('bookOpen')}Ver solução</button>
          </div>
          <div class="ide-hint" hidden>${App().mdBlock(ex.hint || '')}</div>
          <div class="ide-nav">
            ${n > 0 ? `<a class="btn btn-ghost btn-sm" href="#/lab/${ph.id}/${n - 1}">← Anterior</a>` : '<span></span>'}
            ${n < list.length - 1 ? `<a class="btn btn-ghost btn-sm" href="#/lab/${ph.id}/${n + 1}">Próximo →</a>` : ''}
          </div>
        </aside>
        <section class="ide-main">
          <div class="ide-bar">
            <div class="ide-tabs" role="tablist">
              <button class="ide-tab on" data-tab="code" role="tab">${svg('code')}${esc(ex.file)}</button>
              <button class="ide-tab" data-tab="tests" role="tab">${svg('target')}testes</button>
              <button class="ide-tab" data-tab="sol" role="tab" hidden>${svg('bookOpen')}solução</button>
            </div>
            <div class="ide-actions">
              <button class="icon-btn" data-ide="reset" title="Restaurar o código inicial" aria-label="Restaurar o código inicial">${svg('reset')}</button>
              <button class="btn btn-primary btn-sm" data-ide="run">${svg('play')}Rodar testes<kbd>Ctrl ↵</kbd></button>
            </div>
          </div>
          <div class="ide-pane" data-pane="code"></div>
          <div class="ide-pane" data-pane="tests" hidden>${testsView(ex)}</div>
          <div class="ide-pane" data-pane="sol" hidden></div>
          <div class="ide-console" aria-live="polite">
            <div class="ide-console-head"><span>${svg('terminal')}Console</span><small>${ex.lang === 'rust' ? 'Executa no Rust Playground (rust stable)' : ex.lang === 'js' ? 'Executa no navegador' : 'Verificação automática'}</small></div>
            <div class="ide-out"><p class="wg-muted">Rode os testes para ver o resultado aqui.</p></div>
          </div>
        </section>
      </div>`;
    let saveT = 0;
    const editor = createEditor($('[data-pane="code"]', root), {
      code: draft != null ? draft : ex.starter, lang: hlFor(ex),
      onChange: v => { clearTimeout(saveT); saveT = setTimeout(() => { const st = S(); if (v === ex.starter) delete st.labCode[ex.id]; else st.labCode[ex.id] = v; App().persist(); }, 800); },
      onRun: () => doRun()
    });
    ctx = { ex, m, n, editor, root, running: false, fails: 0 };
    const tabs = $$('.ide-tab', root);
    tabs.forEach(b => b.onclick = () => {
      tabs.forEach(x => x.classList.toggle('on', x === b));
      $$('.ide-pane', root).forEach(p => { p.hidden = p.dataset.pane !== b.dataset.tab; });
      if (b.dataset.tab === 'code') editor.paint();
    });
    $('[data-ide="run"]', root).onclick = () => doRun();
    $('[data-ide="reset"]', root).onclick = () => { if (confirm('Voltar ao código inicial? Seu código atual será perdido.')) { editor.value = ex.starter; delete S().labCode[ex.id]; App().persist(); } };
    $('[data-ide="hint"]', root).onclick = e => { const h = $('.ide-hint', root); h.hidden = !h.hidden; e.currentTarget.classList.toggle('on', !h.hidden); };
    $('[data-ide="solution"]', root).onclick = () => showSolution();
    if (window.matchMedia('(pointer: fine)').matches) setTimeout(() => editor.focus(), 50);
  }

  function showSolution() {
    const { ex, root } = ctx;
    if (!done(ex.id) && ctx.fails < 1 && !confirm('Tente rodar pelo menos uma vez antes. Ver a solução mesmo assim?')) return;
    const pane = $('[data-pane="sol"]', root);
    pane.innerHTML = `<div class="ide-sol-bar"><span>Uma solução possível. Compare com a sua, não copie direto.</span><button class="btn btn-ghost btn-sm" data-ide="use-sol">Copiar para o editor</button></div><pre class="wg-code ide-ro"><code>${window.CareerWidgets ? window.CareerWidgets.highlight(ex.solution, hlFor(ex)) : esc(ex.solution)}</code></pre>`;
    const tab = $('.ide-tab[data-tab="sol"]', root);
    tab.hidden = false; tab.click();
    $('[data-ide="use-sol"]', pane).onclick = () => { if (confirm('Substituir o seu código pela solução?')) { ctx.editor.value = ex.solution; $('.ide-tab[data-tab="code"]', root).click(); } };
  }

  async function doRun() {
    if (!ctx || ctx.running) return;
    const { ex, root, editor } = ctx;
    ctx.running = true;
    const btn = $('[data-ide="run"]', root);
    const out = $('.ide-out', root);
    btn.disabled = true; btn.classList.add('loading');
    out.innerHTML = `<p class="ide-running">${svg('timer')}${ex.lang === 'rust' ? 'Compilando e rodando no Rust Playground…' : 'Rodando os testes…'}</p>`;
    const code = editor.value;
    const res = await run(ex, code);
    ctx.running = false;
    btn.disabled = false; btn.classList.remove('loading');
    if (!root.isConnected) return;
    const passed = res.results.filter(r => r.ok).length;
    const all = res.compiled && res.results.length === ex.tests.length && passed === ex.tests.length;
    if (!all) ctx.fails++;
    out.innerHTML = `
      <div class="ide-sum ${all ? 'ok' : res.compiled ? 'bad' : 'err'}">${all ? `${svg('check')}Todos os testes passaram` : res.compiled ? `${passed}/${ex.tests.length} testes passaram` : 'Não compilou'}</div>
      ${res.compiled ? `<ul class="ide-results">${res.results.map(r => `<li class="${r.ok ? 'ok' : 'bad'}"><span>${r.ok ? '✓' : '✗'}</span><b>${esc(r.n)}</b>${!r.ok && r.msg ? `<code>${esc(String(r.msg).replace(/ ⏎ /g, ' · ')).slice(0, 400)}</code>` : ''}</li>`).join('')}</ul>` : ''}
      ${res.log ? `<pre class="ide-log">${esc(res.log)}</pre>` : ''}
      ${res.userOut ? `<div class="ide-userout"><small>Saída do programa</small><pre>${esc(res.userOut)}</pre></div>` : ''}`;
    const s = S();
    const prev = s.lab[ex.id];
    s.lab[ex.id] = { ok: (prev && prev.ok) || all, at: Date.now(), n: (prev ? prev.n : 0) + 1 };
    if (code !== ex.starter) s.labCode[ex.id] = code;
    App().persist();
    if (all && !(prev && prev.ok)) {
      App().toast('Exercício resolvido', ex.title, { icon: 'code', color: '#6dffb0' });
      if (window.FX) window.FX.celebrate(1);
      const meta = $('.ide-meta', root);
      if (meta && !$('.ide-done', meta)) meta.insertAdjacentHTML('beforeend', `<span class="ide-done">${svg('check')}Resolvido</span>`);
      App().refresh();
    }
  }

  /* ---------------- integração com lição e roadmap ---------------- */
  async function mountTopic(el, m, t) {
    const list = (await exercises(m)).map((x, i) => ({ x, i })).filter(o => o.x.t === t);
    const sec = el.closest('section');
    if (!list.length) { if (sec) sec.hidden = true; return; }
    if (sec) sec.hidden = false;
    el.innerHTML = `<p class="lab-intro">Pratique este tópico numa IDE com testes prontos.</p><div class="lab-cards">${list.map(o => cardHtml(m, o.i, o.x)).join('')}</div>`;
  }
  async function phaseCounts(m) { const list = await exercises(m); return { total: list.length, ok: list.filter(x => done(x.id)).length }; }
  const solvedTotal = () => Object.values(S().lab).filter(r => r.ok).length;

  window.CareerLab = { openRoute, mountTopic, phaseCounts, solvedTotal, exercises, active: () => !!ctx };
})();
