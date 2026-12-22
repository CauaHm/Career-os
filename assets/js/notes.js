/* Career OS — notas, desenhos, busca, links e grafo.
   - Cada nota: { id, title, icon, parent, kind: 'doc'|'draw', doc (JSON do TipTap), draw {id, v},
     fav, created, u (editada), s (carimbo do servidor), del (lixeira), gone (apagada de vez), dirty }
   - Tudo é salvo primeiro no IndexedDB; com conta, api/notes.js guarda e junta com os outros aparelhos.
   - Desenhos e imagens ("anexos") ficam à parte: { id, u, type, data, svg?, dirty }.
   - O editor (notes-editor.js) e o quadro (vendor/draw) só carregam quando são usados. */
(function () {
  'use strict';

  const App = () => window.CareerApp;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const svg = (n, c) => App().svg(n, c);
  const norm = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const newId = (p = 'n') => `${p}-${Date.now().toString(36)}-${Array.from(crypto.getRandomValues(new Uint8Array(5)), b => (b % 36).toString(36)).join('')}`;
  const DAY = 86400000;

  /* ----------------------------------------------------------------------
     Armazenamento
     ---------------------------------------------------------------------- */
  const DB = (() => {
    let p = null;
    const open = () => p || (p = new Promise((ok, no) => {
      const r = indexedDB.open('careerOS-notes', 1);
      r.onupgradeneeded = () => { const d = r.result; d.createObjectStore('notes', { keyPath: 'id' }); d.createObjectStore('assets', { keyPath: 'id' }); d.createObjectStore('meta'); };
      r.onsuccess = () => ok(r.result); r.onerror = () => { p = null; no(r.error); };
    }));
    const run = async (store, mode, fn) => { const d = await open(); return new Promise((ok, no) => { const t = d.transaction(store, mode), q = fn(t.objectStore(store)); t.oncomplete = () => ok(q && q.result); t.onerror = t.onabort = () => no(t.error); }); };
    return {
      all: s => run(s, 'readonly', o => o.getAll()), get: (s, k) => run(s, 'readonly', o => o.get(k)),
      put: (s, v, k) => run(s, 'readwrite', o => (k === undefined ? o.put(v) : o.put(v, k))), del: (s, k) => run(s, 'readwrite', o => o.delete(k))
    };
  })();

  const notes = new Map();
  const info = new Map();           // id → { text, links, tags, cards, sketches, words } (derivado de doc)
  let storageOk = true;

  const PREFIX = /^learn\//;
  function derive(n) {
    const o = { text: '', links: new Set(), tags: new Set(), cards: [], sketches: 0, heads: [] };
    const parts = [];
    const inline = c => (c.content || []).map(x => x.type === 'text' ? x.text : x.type === 'wikilink' ? x.attrs.label : x.type === 'hardBreak' ? '\n' : x.type === 'inlineMath' ? x.attrs.latex : '').join('');
    const walk = b => {
      if (b.type === 'wikilink') o.links.add(b.attrs.id);
      if (b.type === 'sketch' && b.attrs.v) o.sketches++;
      if (/^(paragraph|heading|codeBlock|detailsSummary)$/.test(b.type)) {
        const t = inline(b); parts.push(t);
        if (b.type !== 'codeBlock') {
          const i = t.indexOf(' :: ');
          if (i > 0 && t.slice(i + 4).trim()) o.cards.push([t.slice(0, i).trim(), t.slice(i + 4).trim()]);
          for (const m of t.matchAll(/(?:^|\s)#([\p{L}\d][\p{L}\d_/-]*)/gu)) o.tags.add(m[1].toLowerCase());
        }
      }
      (b.content || []).forEach(walk);
    };
    if (n.doc) walk(n.doc);
    o.text = parts.join('\n');
    o.words = (o.text.match(/[\p{L}\p{N}]+/gu) || []).length;
    return o;
  }
  const inf = id => { if (!info.has(id)) info.set(id, notes.has(id) ? derive(notes.get(id)) : { text: '', links: new Set(), tags: new Set(), cards: [], sketches: 0, words: 0 }); return info.get(id); };
  const live = () => Array.from(notes.values()).filter(n => !n.del && !n.gone);

  const ready = (async () => {
    try {
      (await DB.all('notes')).forEach(n => notes.set(n.id, n));
      if (navigator.storage && navigator.storage.persist && notes.size) navigator.storage.persist().catch(() => {});
    } catch (e) { storageOk = false; console.warn('[Career OS] IndexedDB indisponível', e); }
  })();

  async function save(n, o = {}) {
    if (!o.remote) { n.u = Math.max(Date.now(), (n.u || 0) + 1); n.dirty = 1; }
    notes.set(n.id, n);
    info.delete(n.id);
    if (window.CareerFlash && window.CareerFlash.invalidate) window.CareerFlash.invalidate('n:cards');
    try { await DB.put('notes', n); } catch (e) {
      storageOk = false;
      App().toast('Não foi possível salvar a nota', 'O navegador recusou o armazenamento (modo privado ou disco cheio).', { icon: 'x', color: '#ff7a8f', duration: 6000 });
    }
    if (!o.remote) schedule();
  }
  function make(o = {}) {
    const last = Math.max(0, ...live().filter(n => (n.parent || null) === (o.parent || null)).map(n => n.order || 0));
    return Object.assign({ id: newId(), title: '', icon: '', parent: null, kind: 'doc', doc: null, created: Date.now(), order: last + 1 }, o);
  }

  /* ----------------------------------------------------------------------
     Nuvem
     ---------------------------------------------------------------------- */
  let timer = 0, busy = false, again = false, status = '', lastSync = 0;
  const dirtyNotes = () => Array.from(notes.values()).filter(n => n.dirty);
  function schedule(ms = 40000) { clearTimeout(timer); if (App().cloudOn()) timer = setTimeout(sync, ms); paintStatus(); }
  async function api(qs, o = {}) {
    const r = await fetch('/api/notes' + qs, Object.assign({ cache: 'no-store' }, o, { headers: Object.assign({}, App().cloudHeaders(), o.headers) }));
    if (r.status === 401) App().sessionLost();
    if (!r.ok) throw Object.assign(new Error('HTTP ' + r.status), { status: r.status });
    return r;
  }
  async function sync() {
    if (!App().cloudOn() || !storageOk) { status = ''; paintStatus(); return; }
    if (busy) { again = true; return; }
    busy = true; clearTimeout(timer); status = 'Sincronizando…'; paintStatus();
    let changed = false;
    try {
      await ready; await flushEdit();
      const who = App().cloudKey();
      if (await DB.get('meta', 'who') !== who) {        // outra conta: compara tudo de novo
        await DB.put('meta', 0, 'since'); await DB.put('meta', who, 'who');
        for (const n of notes.values()) { n.dirty = 1; delete n.s; await DB.put('notes', n); }
      }
      for (const a of (await DB.all('assets')).filter(x => x.dirty)) {
        const isDraw = a.type === 'application/json';
        try { await api('?asset=' + a.id, { method: 'PUT', headers: { 'content-type': a.type }, body: isDraw ? JSON.stringify({ u: a.u, scene: a.data, svg: a.svg }) : a.data }); }
        catch (e) { if (e.status !== 413) throw e; App().toast('Desenho grande demais para a nuvem', 'Ele continua salvo neste aparelho. Reduza as imagens dentro dele.', { icon: 'cloud', color: '#ffc46b', duration: 6000 }); }
        const cur = await DB.get('assets', a.id);
        if (cur && cur.u === a.u) { delete cur.dirty; await DB.put('assets', cur); }
      }
      let queue = dirtyNotes(), more = true, since = await DB.get('meta', 'since') || 0;
      while (more || queue.length) {
        const batch = []; let size = 0;
        while (queue.length && (size < 1.5e6)) { const n = queue.shift(); batch.push(n); size += JSON.stringify(n).length; }
        const sent = new Map(batch.map(n => [n.id, n.u]));
        const j = await (await api('', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ since, notes: batch }) })).json();
        const back = new Map(j.notes.map(n => [n.id, n]));
        for (const [id, u] of sent) {
          const n = notes.get(id);
          if (!n) continue;
          if (j.accepted[id]) { n.s = j.accepted[id]; delete n.keep; }
          if (n.u === u) delete n.dirty;
          await DB.put('notes', n);
        }
        for (const r of back.values()) {
          if (r.id === openId) await flushEdit();               // o que ainda está sendo digitado conta como mais novo
          const mine = notes.get(r.id);
          if (mine && mine.dirty && mine.u > r.u) continue;    // a minha é mais nova: vai no próximo envio
          delete r.v;
          const same = mine && mine.u === r.u;
          if (!same) changed = true;
          await save(r, { remote: true });
          if (!same && r.id === openId) reloadOpen();
        }
        since = j.s; more = j.more;
        await DB.put('meta', since, 'since');
      }
      lastSync = Date.now(); status = '';
    } catch (e) { status = navigator.onLine ? 'Não foi possível sincronizar; tento de novo em breve' : 'Sem conexão; salvo neste aparelho'; if (e.status !== 401) schedule(90000); }
    busy = false;
    if (changed) { renderTree(); App().refresh(); if (view === 'graph' || view === 'home') renderMain(); }
    paintStatus();
    if (again) { again = false; schedule(3000); }
  }
  document.addEventListener('visibilitychange', () => { if (document.hidden) { flushEdit(); if (dirtyNotes().length) sync(); } else if (Date.now() - lastSync > 60000) sync(); });
  addEventListener('pagehide', () => flushEdit());
  addEventListener('online', () => schedule(1500));

  function paintStatus() {
    const el = $('#ntStatus'); if (!el) return;
    const n = dirtyNotes().length;
    el.innerHTML = !App().cloudOn() ? `${svg('cloud')}<span>Só neste aparelho. <button data-action="open-data">Entrar na conta</button></span>`
      : `${svg(status ? 'rotate' : 'cloud')}<span>${esc(status || (n ? 'Salvo aqui; envio em instantes' : lastSync ? 'Tudo na nuvem' : 'Sincronização ligada'))}</span>`;
  }

  /* ---------- anexos ---------- */
  const urls = new Map();
  async function asset(id, v) {
    let a = null;
    try { a = await DB.get('assets', id); } catch (e) { /* ok */ }
    if (a && a.u >= (v || 0)) return a;
    if (!App().cloudOn()) return a;
    try {
      const r = await api('?asset=' + id);
      const type = (r.headers.get('content-type') || '').split(';')[0];
      if (type === 'application/json') { const j = await r.json(); a = { id, u: j.u, type, data: j.scene, svg: j.svg }; }
      else a = { id, u: v || 1, type, data: await r.blob() };
      await DB.put('assets', a);
    } catch (e) { /* fica com a versão local, se houver */ }
    return a;
  }
  async function assetUrl(id, v) {
    if (!id || !v) return null;
    const a = await asset(id, v);
    if (!a) return null;
    const key = id + ':' + a.u;
    if (!urls.has(key)) {
      if (a.type === 'application/json' && !a.svg) return null;
      urls.set(key, URL.createObjectURL(a.type === 'application/json' ? new Blob([a.svg], { type: 'image/svg+xml' }) : a.data));
    }
    return urls.get(key);
  }
  async function addImage(file) {
    if (file.size > 40e6) throw new Error('O arquivo passa de 40 MB.');
    let data = file;
    if (file.type !== 'image/gif') {
      const bmp = await createImageBitmap(file).catch(() => { throw new Error('Formato não reconhecido pelo navegador.'); });
      const k = Math.min(1, 1800 / Math.max(bmp.width, bmp.height)), c = document.createElement('canvas');
      c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
      c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
      data = await new Promise(ok => c.toBlob(ok, 'image/webp', 0.85));
      if (!/^image\/(webp|png|jpeg)$/.test(data.type)) throw new Error('Não foi possível converter a imagem.');
    }
    if (data.size > 4e6) throw new Error('A imagem passa de 4 MB mesmo comprimida.');
    const a = { id: newId('i'), u: Date.now(), type: data.type, data, dirty: 1 };
    await DB.put('assets', a);
    return { id: a.id, v: a.u };
  }

  /* ----------------------------------------------------------------------
     Desenho (Excalidraw)
     ---------------------------------------------------------------------- */
  let drawMod = null;
  function loadDraw() {
    if (!drawMod) {
      window.EXCALIDRAW_ASSET_PATH = location.origin + '/assets/vendor/draw/';
      document.head.appendChild(Object.assign(document.createElement('link'), { rel: 'stylesheet', href: 'assets/vendor/draw/draw.css' }));
      drawMod = import('/assets/vendor/draw/draw.js').catch(e => { drawMod = null; throw e; });
    }
    return drawMod;
  }
  /* Monta o quadro em `host`; `onSave(v)` recebe a versão a cada gravação. → { close } */
  async function board(host, id, v, onSave) {
    if (document.activeElement) document.activeElement.blur(); // atalhos do quadro não podem cair no texto
    host.innerHTML = `<div class="nt-loading">${svg('brush')}Abrindo o quadro…</div>`;
    let mod, rec;
    try { [mod, rec] = await Promise.all([loadDraw(), asset(id, v)]); }
    catch (e) { host.innerHTML = `<div class="nt-loading">${svg('x')}O quadro não carregou. Verifique a conexão e abra de novo.</div>`; return { close: async () => {} }; }
    if (v && !rec) { host.innerHTML = `<div class="nt-loading">${svg('cloud')}Este desenho ainda não foi baixado neste aparelho. Conecte-se para abrir.</div>`; return { close: async () => {} }; }
    let last = null, sig = null, t = 0, saving = Promise.resolve();
    const sigOf = els => els.reduce((a, e) => a + e.version, 0) + ':' + els.length;
    const store = () => {
      clearTimeout(t); t = 0;
      if (!last) return saving;
      const [els, st, files] = last; last = null;
      saving = saving.then(async () => {
        const svgText = await mod.preview(els, st, files).catch(() => (rec && rec.svg) || '');
        const fresh = !(rec && rec.data);
        rec = { id, u: Math.max(Date.now(), ((rec && rec.u) || 0) + 1), type: 'application/json', data: JSON.parse(mod.serialize(els, st, files)), svg: svgText, dirty: 1 };
        await DB.put('assets', rec);
        if (fresh && els.some(e => !e.isDeleted)) { App().award('sketch', 5); App().logActivity(); }
        onSave(rec.u); schedule();
      }).catch(e => { console.error(e); App().toast('O desenho não foi salvo', 'O navegador recusou o armazenamento.', { icon: 'x', color: '#ff7a8f' }); });
      return saving;
    };
    host.innerHTML = '<div class="nt-board"></div>';
    const inst = mod.mount(host.firstChild, {
      scene: rec && rec.data,
      onChange: (els, st, files) => {
        const s = sigOf(els);
        if (sig === null) { sig = s; return; }
        if (s === sig) return;
        sig = s; last = [els.slice(), st, files];
        clearTimeout(t); t = setTimeout(store, 1500);
      }
    });
    return { close: async () => { await store(); inst.unmount(); host.innerHTML = ''; } };
  }
  async function openDraw(id, done) {
    if ($('.nt-full')) return;
    const el = document.createElement('div');
    el.className = 'nt-full'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', 'Desenho');
    el.innerHTML = `<div class="nt-full-bar"><b>${svg('brush')}Desenho</b><button class="btn btn-primary btn-sm">${svg('check')}Concluir</button></div><div class="nt-full-host"></div>`;
    document.body.appendChild(el); document.body.classList.add('nt-locked');
    let v = 0;
    const rec = await DB.get('assets', id).catch(() => null);
    const known = rec ? rec.u : findSketchVersion(id);
    const pending = board(el.lastChild, id, known, x => { v = x; done(x); });
    $('button', el).onclick = async () => { $('button', el).disabled = true; const b = await pending; await b.close(); if (v) done(v); el.remove(); document.body.classList.remove('nt-locked'); };
  }
  function findSketchVersion(id) {
    let v = 0;
    const walk = b => { if (b.type === 'sketch' && b.attrs.id === id) v = b.attrs.v; (b.content || []).forEach(walk); };
    const n = notes.get(openId); if (n && n.doc) walk(n.doc);
    return v;
  }

  /* ----------------------------------------------------------------------
     Interface
     ---------------------------------------------------------------------- */
  let root = null, view = 'home', openId = null, editor = null, drawBoard = null, query = '', editTimer = 0, wordBase = 0, wordCarry = 0;
  const closed = new Set((() => { try { return JSON.parse(localStorage.getItem('careerOS.ntClosed')) || []; } catch (e) { return []; } })());

  const hrefOf = id => PREFIX.test(id) ? '#/' + id : '#/notes/' + id;
  function lessonTitle(id) { const [, p, t] = id.split('/'); const m = window.CareerData.months.find(x => x.id === p); return m ? m.tasks[+t] : null; }
  const titleOf = id => { if (PREFIX.test(id)) return lessonTitle(id); const n = notes.get(id); return n && !n.gone && !n.del ? n.title : null; };
  const icon = n => n.icon ? `<i class="nt-ico">${esc(n.icon)}</i>` : `<i class="nt-ico">${svg(n.kind === 'draw' ? 'brush' : 'book')}</i>`;
  const kids = id => live().filter(n => (n.parent && notes.has(n.parent) && !notes.get(n.parent).del && !notes.get(n.parent).gone ? n.parent : null) === id).sort((a, b) => (a.order || 0) - (b.order || 0));
  const backlinks = id => live().filter(n => n.id !== id && inf(n.id).links.has(id));
  const when = ts => { const d = new Date(ts), n = Date.now() - ts; return n < 60000 ? 'agora' : d.toDateString() === new Date().toDateString() ? d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }) : d.toLocaleDateString('pt-BR', { day: 'numeric', month: 'short', ...(n > 300 * DAY ? { year: 'numeric' } : {}) }); };

  async function open(el, sub) {
    root = el;
    await leave();
    await ready;
    const id = sub || '';
    view = id === 'graph' ? 'graph' : id === 'trash' ? 'trash' : id && notes.has(id) && !notes.get(id).gone ? 'note' : 'home';
    openId = view === 'note' ? id : null;
    if (!$('.nt', root)) {
      root.innerHTML = `
        <div class="nt">
          <aside class="nt-side" aria-label="Suas notas">
            <div class="nt-side-top">
              <label class="nt-search">${svg('search')}<input id="ntSearch" type="search" placeholder="Buscar nas notas" autocomplete="off" aria-label="Buscar nas notas"></label>
              <div class="nt-new"><button class="btn btn-primary btn-sm" data-action="nt-new">${svg('plus')}Nota</button><button class="btn btn-ghost btn-sm" data-action="nt-new-draw">${svg('brush')}Desenho</button><button class="btn btn-ghost btn-sm" data-action="nt-today">${svg('pen')}Hoje</button></div>
            </div>
            <nav class="nt-tree" id="ntTree"></nav>
            <div class="nt-side-foot">
              <div class="nt-foot-nav"><a href="#/notes/graph">${svg('network')}Grafo</a><a href="#/notes/trash">${svg('trash')}Lixeira</a><button data-action="nt-io">${svg('database')}Importar e exportar</button></div>
              <div class="nt-status" id="ntStatus"></div>
            </div>
          </aside>
          <div class="nt-main" id="ntMain"></div>
        </div>`;
      $('#ntSearch').oninput = e => { query = e.target.value; renderTree(); };
      bindTree();
    }
    $('.nt', root).classList.toggle('in-main', view !== 'home');
    renderTree(); renderMain(); paintStatus();
    if (Date.now() - lastSync > 60000) sync();
  }
  async function leave() {
    await flushEdit();
    if (drawBoard) { const b = drawBoard; drawBoard = null; (await b).close(); }
    if (editor) { editor.destroy(); editor = null; }
    openId = null;
    graphStop();
    document.body.classList.remove('nt-focus');
  }

  /* ---------- árvore ---------- */
  function snippet(n, q) {
    const t = inf(n.id).text.replace(/\s+/g, ' '), i = norm(t).indexOf(q);
    if (i < 0) return '';
    const a = Math.max(0, i - 28);
    return `${a ? '…' : ''}${esc(t.slice(a, i))}<mark>${esc(t.slice(i, i + q.length))}</mark>${esc(t.slice(i + q.length, i + q.length + 50))}`;
  }
  function find(q) {
    const k = norm(q).trim(); if (!k) return [];
    const tag = k.startsWith('#') ? k.slice(1) : null;
    return live().map(n => {
      const i = inf(n.id), t = norm(n.title);
      const score = tag != null ? ([...i.tags].some(x => norm(x).startsWith(tag)) ? 5 : 0) : t === k ? 9 : t.startsWith(k) ? 7 : t.includes(k) ? 5 : norm(i.text).includes(k) ? 2 : 0;
      return { n, score };
    }).filter(x => x.score).sort((a, b) => b.score - a.score || b.n.u - a.n.u).map(x => x.n);
  }
  function renderTree() {
    const el = $('#ntTree'); if (!el) return;
    const q = norm(query).trim();
    if (q) {
      const r = find(query);
      el.innerHTML = r.length ? r.slice(0, 60).map(n => `<a class="nt-hit${n.id === openId ? ' on' : ''}" href="#/notes/${n.id}">${icon(n)}<span><b>${esc(n.title || 'Sem título')}</b><small>${snippet(n, q)}</small></span></a>`).join('') : '<p class="nt-none">Nenhuma nota com isso.</p>';
      return;
    }
    const row = (n, depth) => {
      const c = kids(n.id), shut = closed.has(n.id);
      return `<div class="nt-row${n.id === openId ? ' on' : ''}" draggable="true" data-id="${n.id}" style="--d:${depth}">
        <button class="nt-tw${c.length ? '' : ' none'}${shut ? '' : ' open'}" data-action="nt-toggle" data-id="${n.id}" aria-label="${shut ? 'Abrir' : 'Fechar'} subpáginas" ${c.length ? `aria-expanded="${!shut}"` : 'tabindex="-1" aria-hidden="true"'}>${svg('chevron')}</button>
        <a href="#/notes/${n.id}" draggable="false">${icon(n)}<span>${esc(n.title || 'Sem título')}</span></a>
        <button class="nt-add" data-action="nt-new" data-parent="${n.id}" aria-label="Nova subpágina em ${esc(n.title || 'Sem título')}">${svg('plus')}</button>
      </div>${shut ? '' : c.map(k => row(k, depth + 1)).join('')}`;
    };
    const favs = live().filter(n => n.fav), top = kids(null);
    const tags = {}; live().forEach(n => inf(n.id).tags.forEach(t => { tags[t] = (tags[t] || 0) + 1; }));
    const tl = Object.entries(tags).sort((a, b) => b[1] - a[1]).slice(0, 14);
    el.innerHTML = `${favs.length ? `<h3>Favoritas</h3>${favs.map(n => `<div class="nt-row fav${n.id === openId ? ' on' : ''}"><a href="#/notes/${n.id}">${icon(n)}<span>${esc(n.title || 'Sem título')}</span></a></div>`).join('')}` : ''}
      <h3>Páginas</h3>${top.length ? top.map(n => row(n, 0)).join('') : '<p class="nt-none">Suas notas aparecem aqui.</p>'}
      ${tl.length ? `<h3>Etiquetas</h3><div class="nt-tags">${tl.map(([t, c]) => `<button data-action="nt-tag" data-tag="${esc(t)}">#${esc(t)} <small>${c}</small></button>`).join('')}</div>` : ''}`;
  }
  const inside = (id, anc) => { for (let k = id, g = 0; k && g < 60; g++) { if (k === anc) return true; const n = notes.get(k); k = n && n.parent; } return false; };
  function bindTree() {
    const el = $('#ntTree'); let drag = null;
    const zone = e => { const r = e.target.closest && e.target.closest('.nt-row[data-id]'); if (!r) return null; const b = r.getBoundingClientRect(), y = (e.clientY - b.top) / b.height; return { r, where: y < 0.28 ? 'before' : y > 0.72 ? 'after' : 'in' }; };
    const clear = () => $$('.nt-row', el).forEach(r => r.classList.remove('d-before', 'd-after', 'd-in'));
    el.addEventListener('dragstart', e => { const r = e.target.closest('.nt-row[data-id]'); if (r) { drag = r.dataset.id; e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', drag); } });
    el.addEventListener('dragover', e => { if (!drag) return; const z = zone(e); clear(); if (z && inside(z.r.dataset.id, drag)) return; e.preventDefault(); if (z) z.r.classList.add('d-' + z.where); });
    el.addEventListener('dragend', () => { drag = null; clear(); });
    el.addEventListener('drop', async e => {
      if (!drag) return; e.preventDefault(); clear();
      const z = zone(e), n = notes.get(drag); drag = null;
      if (!n || (z && inside(z.r.dataset.id, n.id))) return;
      if (!z) await move(n, null);
      else if (z.where === 'in') { closed.delete(z.r.dataset.id); await move(n, z.r.dataset.id); }
      else {
        const t = notes.get(z.r.dataset.id), sib = kids(t.parent || null).filter(x => x.id !== n.id), i = sib.indexOf(t) + (z.where === 'after' ? 1 : 0);
        const a = sib[i - 1] ? sib[i - 1].order || 0 : (sib[0].order || 0) - 2, b = sib[i] ? sib[i].order || 0 : a + 2;
        n.parent = t.parent || null; n.order = (a + b) / 2; await save(n);
      }
      renderTree(); renderCrumbs();
    });
  }
  async function move(n, parent) { n.parent = parent; n.order = Math.max(0, ...kids(parent).map(x => x.order || 0)) + 1; await save(n); }

  /* ---------- página ---------- */
  function renderMain() {
    const el = $('#ntMain'); if (!el) return;
    if (view === 'home') return renderHome(el);
    if (view === 'graph') return renderGraph(el);
    if (view === 'trash') return renderTrash(el);
    return renderNote(el);
  }
  const TEMPLATES = [
    { id: 'aula', name: 'Aula', icon: '🎓', hint: 'Anotações, dúvidas e resumo' },
    { id: 'conceito', name: 'Conceito', icon: '💡', hint: 'Explique com suas palavras' },
    { id: 'problema', name: 'Problema', icon: '🧩', hint: 'Raciocínio, solução e custo' },
    { id: 'semana', name: 'Revisão da semana', icon: '🗓️', hint: 'O que ficou e o que falta' }
  ];
  const p = t => ({ type: 'paragraph', ...(t ? { content: [{ type: 'text', text: t }] } : {}) }), h = (t, level = 2) => ({ type: 'heading', attrs: { level }, content: [{ type: 'text', text: t }] });
  const li = () => ({ type: 'bulletList', content: [{ type: 'listItem', content: [p()] }] }), todo = (...x) => ({ type: 'taskList', content: x.map(t => ({ type: 'taskItem', attrs: { checked: false }, content: [p(t)] })) });
  const box = (tone, ...c) => ({ type: 'callout', attrs: { tone }, content: c });
  const DOCS = {
    aula: () => [h('Anotações'), li(), h('Dúvidas'), box('ask', p()), h('Cartas para revisar'), p(), h('Resumo em 3 frases'), p()],
    conceito: () => [box('info', p()), h('Com minhas palavras'), p(), h('Exemplo'), p(), h('Quando usar e quando não'), li(), h('Ligado a'), p()],
    problema: () => [h('Enunciado'), p(), h('Raciocínio'), p(), h('Solução'), { type: 'codeBlock', attrs: { language: 'rust' } }, h('Complexidade'), p(), h('O que aprendi'), box('tip', p())],
    semana: () => [h('O que ficou firme'), li(), h('Onde travei'), li(), h('Próxima semana'), todo('', '', '')],
    dia: () => [h('Plano'), todo('', ''), h('Anotações'), p(), h('Amanhã eu continuo em'), p()]
  };
  function renderHome(el) {
    const recent = live().sort((a, b) => b.u - a.u).slice(0, 8), all = live().length;
    const cards = live().reduce((a, n) => a + inf(n.id).cards.length, 0);
    el.innerHTML = `<div class="nt-home">
      <h1>Notas</h1>
      <p class="nt-lead">${all ? `${all} ${all === 1 ? 'página' : 'páginas'} e ${cards} ${cards === 1 ? 'flashcard criado' : 'flashcards criados'} nelas.` : 'Escreva, desenhe e ligue uma ideia à outra. Uma linha com <code>pergunta :: resposta</code> vira flashcard.'}</p>
      <h2>Começar com um modelo</h2>
      <div class="nt-temps">${TEMPLATES.map(t => `<button data-action="nt-template" data-t="${t.id}"><i>${t.icon}</i><span><b>${t.name}</b><small>${t.hint}</small></span></button>`).join('')}</div>
      ${recent.length ? `<h2>Recentes</h2><div class="nt-recent">${recent.map(n => `<a href="#/notes/${n.id}">${icon(n)}<span><b>${esc(n.title || 'Sem título')}</b><small>${esc(n.kind === 'draw' ? 'Desenho' : inf(n.id).text.replace(/\s+/g, ' ').slice(0, 90) || 'Vazia')}</small></span><time>${when(n.u)}</time></a>`).join('')}</div>` : ''}
    </div>`;
  }
  function crumbs(n) {
    const path = []; for (let k = n.parent, g = 0; k && g < 20; g++) { const x = notes.get(k); if (!x || x.gone) break; path.unshift(x); k = x.parent; }
    return `<a href="#/notes">Notas</a>${path.map(x => `<span>/</span><a href="#/notes/${x.id}">${esc(x.title || 'Sem título')}</a>`).join('')}`;
  }
  function renderCrumbs() { const el = $('.nt-crumbs'), n = notes.get(openId); if (el && n) el.innerHTML = crumbs(n); }

  const TOOLS = [['nt-ins', 'plus', 'Inserir bloco', 'Inserir'], 0, ['bold', 'bold', 'Negrito'], ['italic', 'italic', 'Itálico'], ['highlight', 'marker', 'Marca-texto'], ['h2', 'h2', 'Título'], 0, ['bullet', 'list', 'Lista'], ['todo', 'check', 'Tarefas'], ['quote', 'quote', 'Citação'], ['code', 'code', 'Código'], 0, ['card', 'layers', 'Criar flashcard'], ['sketch', 'brush', 'Desenho'], ['image', 'image', 'Imagem'], ['wiki', 'link', 'Link para nota'], 0, ['undo', 'undo', 'Desfazer'], ['redo', 'redo', 'Refazer']];
  function renderNote(el) {
    const n = notes.get(openId);
    if (editor) { editor.destroy(); editor = null; }
    const draw = n.kind === 'draw';
    el.innerHTML = `
      <div class="nt-page${draw ? ' is-draw' : ''}">
        <div class="nt-bar">
          <a class="icon-btn nt-back" href="#/notes" aria-label="Voltar para a lista">${svg('chevron')}</a>
          <nav class="nt-crumbs" aria-label="Caminho">${crumbs(n)}</nav>
          ${n.del ? '' : `<button class="icon-btn${n.fav ? ' on' : ''}" data-action="nt-fav" aria-label="Favoritar" aria-pressed="${!!n.fav}">${svg('star')}</button>
          <button class="icon-btn" data-action="nt-focus" aria-label="Modo foco" title="Modo foco">${svg('expand')}</button>
          <button class="icon-btn" data-action="nt-menu" aria-label="Mais opções" aria-haspopup="menu">${svg('dots')}</button>`}
        </div>
        ${n.del ? `<div class="nt-deleted">Esta nota está na lixeira.<button class="btn btn-ghost btn-sm" data-action="nt-restore" data-id="${n.id}">Restaurar</button></div>` : ''}
        <div class="nt-head"><button class="nt-emoji" data-action="nt-emoji" aria-label="Mudar o ícone">${n.icon ? esc(n.icon) : svg(draw ? 'brush' : 'book')}</button>
          <textarea class="nt-title" id="ntTitle" rows="1" placeholder="Sem título" aria-label="Título" maxlength="200" ${n.del ? 'readonly' : ''}>${esc(n.title)}</textarea></div>
        ${draw ? '<div class="nt-canvas" id="ntCanvas"></div>' : `
        ${n.del ? '' : `<div class="nt-tools" role="toolbar" aria-label="Formatação">${TOOLS.map(t => t ? `<button type="button" data-tool="${t[0]}" title="${t[2]}" aria-label="${t[2]}">${svg(t[1])}${t[3] || ''}</button>` : '<i></i>').join('')}</div>`}
        <div class="nt-editor" id="ntEditor"><div class="nt-loading">Abrindo a nota…</div></div>
        <div class="nt-quick" id="ntQuick"></div>`}
        <footer class="nt-foot" id="ntFoot"></footer>
      </div>`;
    const ta = $('#ntTitle'), fit = () => { ta.style.height = 'auto'; ta.style.height = ta.scrollHeight + 'px'; };
    fit();
    ta.oninput = () => { fit(); n.title = ta.value.replace(/\n/g, ' '); touch(); };
    ta.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); if (editor) { editor.commands.focus('start'); editor.view.focus(); } } };
    if (!n.title && !n.del && !matchMedia('(pointer: coarse)').matches) ta.focus();
    renderFoot();
    if (draw) {
      if (!n.draw) n.draw = { id: newId('d'), v: 0 };
      drawBoard = board($('#ntCanvas'), n.draw.id, n.draw.v, v => { n.draw = { id: n.draw.id, v }; save(n); });
      return;
    }
    mountEditor(n);
  }
  let edLoad = null;
  function loadEditor() {
    if (!edLoad) {
      const add = src => new Promise((ok, no) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => no(new Error(src)); document.head.appendChild(s); });
      document.head.appendChild(Object.assign(document.createElement('link'), { rel: 'stylesheet', href: 'assets/vendor/editor/katex.css' }));
      edLoad = add('assets/vendor/editor/editor.js').then(() => add('assets/js/notes-editor.js')).catch(e => { edLoad = null; throw e; });
    }
    return edLoad;
  }
  async function mountEditor(n) {
    try { await loadEditor(); } catch (e) { const b = $('#ntEditor'); if (b) b.innerHTML = `<div class="nt-loading">O editor não carregou. Verifique a conexão e recarregue a página.</div>`; return; }
    if (openId !== n.id || editor) return;
    n = notes.get(n.id) || n;                                    // a nuvem pode ter trazido outra versão enquanto o editor carregava
    const host = $('#ntEditor'); host.innerHTML = '';
    editor = window.CareerEditor.create(host, { content: n.doc, onChange: () => { touch(); quick(); }, onSelect: paintTools });
    editor.noteId = n.id;
    if (n.del) editor.setEditable(false);
    wordBase = inf(n.id).words; wordCarry = 0;
    const bar = $('.nt-tools');
    if (bar) { bar.onpointerdown = e => e.preventDefault(); bar.onclick = e => { const b = e.target.closest('[data-tool]'); if (b) tool(b.dataset.tool); }; }
    quick(); paintTools();
  }
  function quick() {
    const el = $('#ntQuick'); if (!el || !editor) return;
    const show = editor.isEmpty && !(notes.get(openId) || {}).del;
    if (show === !!el.firstChild) return;
    el.innerHTML = show ? `<p>Ou comece com um modelo:</p>${TEMPLATES.map(t => `<button data-action="nt-fill" data-t="${t.id}">${t.icon} ${t.name}</button>`).join('')}` : '';
  }
  function tool(k) {
    const c = editor.chain().focus();
    const by = k2 => window.CareerEditor.blocks.find(b => b.label === k2).run(c, editor).run();
    ({ 'nt-ins': () => { const { $from } = editor.state.selection; const before = $from.parent.textBetween(0, $from.parentOffset, null, ' '); c.insertContent((before && !/\s$/.test(before) ? ' ' : '') + '/').run(); },
      bold: () => c.toggleBold().run(), italic: () => c.toggleItalic().run(), highlight: () => c.toggleHighlight().run(), h2: () => c.toggleHeading({ level: 2 }).run(),
      bullet: () => c.toggleBulletList().run(), todo: () => c.toggleTaskList().run(), quote: () => c.toggleBlockquote().run(), code: () => c.toggleCodeBlock().run(),
      card: () => newCard(editor), sketch: () => by('Desenho'), image: () => window.CareerEditor.pickImage(editor), wiki: () => c.insertContent('[[').run(), undo: () => c.undo().run(), redo: () => c.redo().run() })[k]();
  }
  let toolRaf = 0;
  function paintTools() {
    cancelAnimationFrame(toolRaf);
    toolRaf = requestAnimationFrame(() => {
      if (!editor) return;
      const on = { bold: ['bold'], italic: ['italic'], highlight: ['highlight'], h2: ['heading', { level: 2 }], bullet: ['bulletList'], todo: ['taskList'], quote: ['blockquote'], code: ['codeBlock'] };
      $$('.nt-tools [data-tool]').forEach(b => { const q = on[b.dataset.tool]; if (q) { const v = editor.isActive(...q); b.classList.toggle('on', v); b.setAttribute('aria-pressed', v); } });
    });
  }

  function touch() { clearTimeout(editTimer); editTimer = setTimeout(flushEdit, 600); const s = $('#ntSaved'); if (s) s.textContent = 'Salvando…'; }
  async function flushEdit() {
    if (!editTimer) return;
    clearTimeout(editTimer); editTimer = 0;
    const n = notes.get(openId); if (!n) return;
    if (editor && editor.noteId === n.id) n.doc = editor.getJSON();
    const before = n.title;
    await save(n);
    /* pontos por palavras escritas; saltos grandes (colar texto) não contam */
    const w = inf(n.id).words, gain = w - wordBase;
    wordBase = Math.max(wordBase, w);
    if (gain > 0 && gain <= 40) { wordCarry += gain; const pts = Math.floor(wordCarry / 10); if (pts) { wordCarry -= pts * 10; App().award('note', pts); App().logDay(); } }
    renderTreeSoon(); renderFoot();
    if (before !== undefined) renderCrumbs();
  }
  let treeT = 0;
  function renderTreeSoon() { clearTimeout(treeT); treeT = setTimeout(() => { if (App().current() === 'notes') renderTree(); }, 250); }
  function reloadOpen() {
    const n = notes.get(openId);
    if (!n || n.gone) { location.hash = '#/notes'; return; }
    if (n.kind === 'draw') return;
    if (editor) { editor.commands.setContent(n.doc || '', { emitUpdate: false }); wordBase = inf(n.id).words; }
    const t = $('#ntTitle'); if (t && document.activeElement !== t) t.value = n.title;
  }
  function renderFoot() {
    const el = $('#ntFoot'), n = notes.get(openId); if (!el || !n) return;
    const i = inf(n.id), b = backlinks(n.id), k = kids(n.id);
    el.innerHTML = `${k.length ? `<h2>Subpáginas</h2><div class="nt-refs">${k.map(x => `<a href="#/notes/${x.id}">${icon(x)}${esc(x.title || 'Sem título')}</a>`).join('')}</div>` : ''}
      ${b.length ? `<h2>Mencionada em</h2><div class="nt-refs">${b.map(x => `<a href="#/notes/${x.id}">${icon(x)}${esc(x.title || 'Sem título')}</a>`).join('')}</div>` : ''}
      <div class="nt-meta"><span id="ntSaved">Salva · ${when(n.u || n.created)}</span>${n.kind === 'draw' ? '' : `<span>${i.words} palavras</span>`}${i.cards.length ? `<button data-action="fc-study" data-deck="n:cards">${svg('layers')}${i.cards.length} ${i.cards.length === 1 ? 'flashcard' : 'flashcards'}</button>` : ''}</div>`;
  }

  /* ---------- flashcard a partir da nota ---------- */
  function newCard(ed) {
    const { from, to } = ed.state.selection, sel = ed.state.doc.textBetween(from, to, ' ').trim();
    App().openModal(`
      <h2 class="modal-title" id="modalTitle">Novo flashcard</h2>
      <p class="modal-lede">Entra na nota como <code>pergunta :: resposta</code> e no baralho “Minhas notas”.</p>
      <form id="ntCard" class="nt-form">
        <label>Pergunta<textarea class="sync-input" id="ntFront" rows="2" required data-autofocus></textarea></label>
        <label>Resposta<textarea class="sync-input" id="ntBack" rows="3" required>${esc(sel)}</textarea></label>
        <div class="modal-actions"><button type="button" class="btn btn-ghost" data-action="close-modal">Cancelar</button><button class="btn btn-primary">Criar flashcard</button></div>
      </form>`);
    $('#ntCard').onsubmit = e => {
      e.preventDefault();
      const one = s => s.trim().replace(/\s*\n\s*/g, ' ').replace(/\s::\s/g, ': ');
      const f = one($('#ntFront').value), b = one($('#ntBack').value);
      if (!f || !b) return;
      App().closeModal();
      const $t = ed.state.doc.resolve(to), node = p(`${f} :: ${b}`);
      if ($t.depth && $t.node(1).isTextblock && !$t.node(1).content.size) ed.chain().focus().insertContentAt({ from: $t.before(1), to: $t.after(1) }, node).run();
      else ed.chain().focus().insertContentAt($t.depth ? $t.after(1) : to, node).run();
      App().toast('Flashcard criado', 'Está no baralho “Minhas notas”.', { icon: 'layers', color: '#6dffb0' });
    };
  }
  const hash = s => { let a = 5381; for (let i = 0; i < s.length; i++) a = (a * 33 ^ s.charCodeAt(i)) >>> 0; return a.toString(36); };
  async function cards() {
    await ready;
    const out = [], seen = new Set();
    live().forEach(n => inf(n.id).cards.forEach(([f, b]) => {
      const id = `n:${n.id}:${hash(f)}`; if (seen.has(id)) return; seen.add(id);
      out.push({ id, deck: 'n:cards', builtin: 'notes', en: f, pt: b, ex: '', tag: n.title || 'Sem título', dir: 0, pos: n.created + out.length / 1000 });
    }));
    return out;
  }

  /* ---------- ações da nota ---------- */
  const go = id => { location.hash = '#/notes' + (id ? '/' + id : ''); };
  async function create(o = {}) { await ready; const n = make(o); await save(n); if (n.parent) closed.delete(n.parent); go(n.id); return n; }
  function createQuiet(title) { const n = make({ title }); save(n).then(renderTreeSoon); return n.id; }
  async function subPage(ed) {
    const n = make({ parent: openId, title: '' });
    await save(n);
    ed.chain().focus().insertContent([{ type: 'wikilink', attrs: { id: n.id, label: 'Subpágina' } }, { type: 'text', text: ' ' }]).run();
    await flushEdit(); go(n.id);
  }
  const dayTitle = () => { const s = new Date().toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }); return s[0].toUpperCase() + s.slice(1); };
  async function today() {
    await ready;
    const d = new Date(), key = `dia-${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    const has = notes.get(key);
    if (has && !has.gone) { if (has.del) { delete has.del; await save(has); } return go(key); }
    let f = notes.get('diario');
    if (!f || f.gone || f.del) { f = make({ id: 'diario', title: 'Diário', icon: '📓', u: f && f.u }); await save(f); }
    await create({ id: key, title: dayTitle(), parent: 'diario', doc: { type: 'doc', content: DOCS.dia() }, u: has && has.u });
  }
  /* Nota ligada a um tópico do roadmap (uma por tópico). */
  async function lesson(phase, t) {
    await ready;
    const id = `topico-${phase}-${t}`, has = notes.get(id);
    if (has && !has.gone && !has.del) return go(id);
    const title = lessonTitle(`learn/${phase}/${t}`);
    await create({ id, title, icon: '📘', u: has && has.u, doc: { type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Material: ' }, { type: 'wikilink', attrs: { id: `learn/${phase}/${t}`, label: title } }] }, h('Com minhas palavras'), p(), h('Cartas para revisar'), p()] } });
  }
  async function trash(id) {
    const all = [notes.get(id)]; for (let i = 0; i < all.length; i++) all.push(...kids(all[i].id).filter(x => !all.includes(x)));
    const at = Date.now(); for (const n of all) { n.del = at; await save(n); }
    go(''); App().toast(all.length > 1 ? `${all.length} páginas na lixeira` : 'Nota na lixeira', 'Dá para restaurar quando quiser.', { icon: 'trash', color: '#ffc46b' });
  }
  async function restore(id) {
    const n = notes.get(id), at = n.del;
    for (const x of Array.from(notes.values()).filter(y => y.id === id || (y.del === at && inside(y.id, id)))) { delete x.del; await save(x); }
    renderTree(); view === 'trash' ? renderMain() : renderNote($('#ntMain'));
  }
  function renderTrash(el) {
    const list = Array.from(notes.values()).filter(n => n.del && !n.gone).sort((a, b) => b.del - a.del);
    el.innerHTML = `<div class="nt-home"><h1>Lixeira</h1><p class="nt-lead">${list.length ? 'As notas ficam aqui até você apagar de vez.' : 'Nada por aqui.'}</p>
      <div class="nt-recent">${list.map(n => `<div>${icon(n)}<span><b>${esc(n.title || 'Sem título')}</b><small>apagada ${when(n.del)}</small></span><button class="btn btn-ghost btn-sm" data-action="nt-restore" data-id="${n.id}">Restaurar</button><button class="btn btn-ghost btn-sm btn-danger" data-action="nt-purge" data-id="${n.id}">Apagar de vez</button></div>`).join('')}</div></div>`;
  }
  const EMOJI = '📘 📗 📙 📕 📓 📝 💡 🧠 🎯 🧩 🔬 🧪 📐 🧮 💻 🦀 🐧 ⚙️ 🔧 🌐 🗺️ 🗓️ 🎓 🗣️ 🎧 🎨 📚 ⭐ 🔥 🚀 🌱 ❓ ⚠️ ✅ 🏆 🧭'.split(' ');
  function menu(btn) {
    const old = $('.nt-menu'); if (old) { old.remove(); return; }
    const n = notes.get(openId), m = document.createElement('div');
    m.className = 'nt-menu'; m.setAttribute('role', 'menu');
    m.innerHTML = [['nt-move', 'swap', 'Mover para…'], ['nt-dup', 'layers', 'Duplicar'], ...(n.kind === 'draw' ? [] : [['nt-history', 'rotate', 'Histórico de versões'], ['nt-md', 'arrowUR', 'Baixar em Markdown']]), ['nt-trash', 'trash', 'Mover para a lixeira']].map(([a, i, l]) => `<button role="menuitem" data-action="${a}">${svg(i)}${l}</button>`).join('');
    btn.after(m);
    m.firstChild.focus();
    const off = e => { if (e.type === 'keydown' ? e.key === 'Escape' : !btn.contains(e.target)) { setTimeout(() => m.remove()); document.removeEventListener('click', off, true); document.removeEventListener('keydown', off, true); } };
    setTimeout(() => { document.addEventListener('click', off, true); document.addEventListener('keydown', off, true); });
  }
  function moveDialog() {
    const id = openId, opts = [];
    const walk = (pid, d) => kids(pid).forEach(n => { if (n.id === id) return; opts.push([n.id, '\u00a0\u00a0\u00a0'.repeat(d) + (n.title || 'Sem título')]); walk(n.id, d + 1); });
    walk(null, 0);
    App().openModal(`<h2 class="modal-title" id="modalTitle">Mover para</h2><div class="nt-pick"><button data-action="nt-move-to" data-to="">${svg('home')}Raiz</button>${opts.map(([i, t]) => `<button data-action="nt-move-to" data-to="${i}">${esc(t)}</button>`).join('')}</div>`);
  }
  async function history() {
    const id = openId;
    App().openModal(`<h2 class="modal-title" id="modalTitle">Histórico de versões</h2><div id="ntHist"><p class="modal-lede">Buscando…</p></div>`);
    const el = $('#ntHist');
    if (!App().cloudOn()) { el.innerHTML = '<p class="modal-lede">O histórico fica guardado na sua conta. Entre na conta para começar a ter versões.</p>'; return; }
    try {
      if (dirtyNotes().some(n => n.id === id)) await sync();
      const { versions } = await (await api('?history=' + id)).json();
      if (!versions.length) { el.innerHTML = '<p class="modal-lede">Ainda não há versões anteriores. Uma cópia é guardada a cada 20 minutos de edição.</p>'; return; }
      const full = t => new Date(t).toLocaleString('pt-BR', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' });
      el.innerHTML = `<div class="nt-hist"><div class="nt-hist-list">${versions.map((v, i) => `<button data-v="${i}">${full(v.at)}</button>`).join('')}</div><div class="nt-hist-view"><div class="nt-hist-doc" id="ntHistDoc"></div><button class="btn btn-primary" id="ntHistUse">Voltar para esta versão</button></div></div>`;
      let cur = 0, pv = null;
      const show = i => { cur = i; $$('[data-v]', el).forEach((b, k) => b.classList.toggle('on', k === i)); if (pv) pv.destroy(); $('#ntHistDoc').innerHTML = ''; pv = window.CareerEditor.create($('#ntHistDoc'), { content: versions[i].doc, onChange() {} }); pv.setEditable(false); };
      el.onclick = e => { const b = e.target.closest('[data-v]'); if (b) show(+b.dataset.v); };
      $('#ntHistUse').onclick = async () => {
        const n = notes.get(id); n.doc = versions[cur].doc; n.title = versions[cur].title || n.title; n.keep = 1;
        await save(n); App().closeModal(); if (openId === id) reloadOpen(); renderTree();
        App().toast('Versão restaurada', 'A anterior continua no histórico.', { icon: 'rotate', color: '#6dffb0' });
      };
      show(0);
    } catch (e) { el.innerHTML = '<p class="modal-lede">Não foi possível buscar as versões agora. Verifique a conexão.</p>'; }
  }

  /* ---------- Markdown ---------- */
  const fileName = t => (t || 'Sem título').replace(/[\\/:*?"<>|#^[\]]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 90) || 'Sem título';
  function download(blob, name) { const u = URL.createObjectURL(blob), a = Object.assign(document.createElement('a'), { href: u, download: name }); document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 2000); }
  async function exportOne() { await flushEdit(); const n = notes.get(openId); download(new Blob([window.CareerEditor.toMarkdown(n.doc || { type: 'doc', content: [] })], { type: 'text/markdown' }), fileName(n.title) + '.md'); }
  async function exportAll() {
    const t = $('#ntIoMsg'); t.textContent = 'Preparando o arquivo…';
    await flushEdit(); await loadEditor();
    if (!window.JSZip) await new Promise((ok, no) => { const s = document.createElement('script'); s.src = 'assets/vendor/jszip.min.js'; s.onload = ok; s.onerror = no; document.head.appendChild(s); });
    const zip = new window.JSZip(), used = new Set(), ids = [];
    const add = (n, dir) => {
      let name = dir + fileName(n.title), k = 2; while (used.has(name.toLowerCase())) name = `${dir}${fileName(n.title)} ${k++}`; used.add(name.toLowerCase());
      if (n.kind === 'draw') { if (n.draw && n.draw.v) ids.push([n.draw, name + '.svg']); }
      else {
        zip.file(name + '.md', window.CareerEditor.toMarkdown(n.doc || { type: 'doc', content: [] }));
        const walk = b => { if ((b.type === 'sketch' || b.type === 'pic') && b.attrs.v) ids.push([b.attrs, `${dir}anexos/${b.attrs.id}.${b.type === 'sketch' ? 'svg' : 'webp'}`]); (b.content || []).forEach(walk); };
        if (n.doc) walk(n.doc);
      }
      kids(n.id).forEach(c => add(c, name + '/'));
    };
    kids(null).forEach(n => add(n, ''));
    let missing = 0;
    for (const [a, path] of ids) { const r = await asset(a.id, a.v); if (!r) { missing++; continue; } zip.file(path, r.type === 'application/json' ? r.svg || '' : r.data); }
    download(await zip.generateAsync({ type: 'blob' }), 'career-os-notas.zip');
    t.textContent = missing ? `Arquivo pronto. ${missing} anexos não estavam neste aparelho e ficaram de fora.` : 'Arquivo pronto.';
  }
  async function importFiles(files) {
    const msg = $('#ntIoMsg'); msg.textContent = 'Importando…';
    await loadEditor(); await ready;
    const list = Array.from(files).filter(f => /\.(md|markdown|txt)$/i.test(f.name)), made = [];
    for (const f of list) {
      if (f.size > 1.5e6) continue;
      const text = (await f.text()).replace(/^---\n[\s\S]*?\n---\n/, '');
      made.push(Object.assign(make({ title: f.name.replace(/\.\w+$/, '').replace(/ [0-9a-f]{32}$/, '') }), { text }));
    }
    const byTitle = new Map([...live(), ...made].map(n => [norm(n.title), n.id]));
    const relink = b => {
      if (!b.content) return b;
      b.content = b.content.flatMap(c => {
        if (c.type !== 'text' || !/\[\[.+?\]\]/.test(c.text) || (c.marks || []).some(m => m.type === 'code')) return [relink(c)];
        return c.text.split(/(\[\[.+?\]\])/).filter(Boolean).map(s => {
          const m = s.match(/^\[\[([^\]|#]+)(?:#[^\]|]*)?(?:\|([^\]]*))?\]\]$/), id = m && byTitle.get(norm(m[1].split('/').pop()));
          return id ? { type: 'wikilink', attrs: { id, label: m[2] || m[1] } } : { ...c, text: s };
        });
      });
      return b;
    };
    let ok = 0;
    for (const n of made) { const t = n.text; delete n.text; try { n.doc = relink(window.CareerEditor.fromMarkdown(t)); if (n.doc.content && n.doc.content[0] && n.doc.content[0].type === 'heading' && norm((n.doc.content[0].content || []).map(x => x.text).join('')) === norm(n.title)) n.doc.content.shift(); if (!n.doc.content || !n.doc.content.length) n.doc = null; await save(n); ok++; } catch (e) { console.warn('Importação', n.title, e); } }
    msg.textContent = ok ? `${ok} ${ok === 1 ? 'nota importada' : 'notas importadas'}${ok < files.length ? `; ${files.length - ok} arquivos ficaram de fora` : ''}.` : 'Nenhum arquivo .md encontrado.';
    renderTree(); if (view === 'home') renderMain();
  }
  function ioDialog() {
    App().openModal(`<h2 class="modal-title" id="modalTitle">Importar e exportar notas</h2>
      <div class="data-sec"><h3>Importar</h3><p>Arquivos .md do Obsidian ou do Notion (exporte de lá em Markdown). Links <code>[[assim]]</code> continuam funcionando.</p><div class="data-row"><label class="btn btn-ghost">${svg('database')}Escolher arquivos<input type="file" id="ntFiles" accept=".md,.markdown,.txt" multiple hidden></label></div></div>
      <div class="data-sec"><h3>Exportar tudo</h3><p>Um .zip com as notas em Markdown, nas mesmas pastas, com desenhos e imagens.</p><div class="data-row"><button class="btn btn-ghost" data-action="nt-export">${svg('arrowUR')}Baixar .zip</button></div></div>
      <p class="sync-status" id="ntIoMsg" role="status"></p>`);
    $('#ntFiles').onchange = e => importFiles(e.target.files);
  }

  /* ----------------------------------------------------------------------
     Grafo
     ---------------------------------------------------------------------- */
  let graph = null;
  function graphStop() { if (graph) { cancelAnimationFrame(graph.raf); graph.ro.disconnect(); graph = null; } }
  function renderGraph(el) {
    graphStop();
    const list = live();
    el.innerHTML = `<div class="nt-graph"><div class="nt-graph-head"><a class="icon-btn nt-back" href="#/notes" aria-label="Voltar para a lista">${svg('chevron')}</a><div><h1>Grafo</h1><p>${list.length < 2 ? 'Crie algumas notas e ligue uma à outra com [[ para ver o mapa.' : 'Cada ponto é uma nota. Linhas cheias são links; pontilhadas, subpáginas.'}</p></div></div><canvas aria-label="Mapa de links entre as notas"></canvas></div>`;
    const cv = $('canvas', el), c = cv.getContext('2d');
    const ix = new Map(), nodes = [], edges = [];
    const top = n => { let k = n; for (let g = 0; k.parent && notes.get(k.parent) && !notes.get(k.parent).del && g < 30; g++) k = notes.get(k.parent); return k.id; };
    const COLORS = ['#5ef0ff', '#9d7bff', '#6dffb0', '#ffc46b', '#ff8fc4', '#8fb8ff', '#ff9d80'], colorOf = {};
    list.forEach((n, i) => { const t = top(n); colorOf[t] = colorOf[t] || COLORS[Object.keys(colorOf).length % COLORS.length]; const a = i * 2.4, r = 24 * Math.sqrt(i + 1); ix.set(n.id, nodes.length); nodes.push({ id: n.id, t: n.title || 'Sem título', x: Math.cos(a) * r, y: Math.sin(a) * r, vx: 0, vy: 0, c: colorOf[t], d: 0 }); });
    const link = (a, b, tree) => { if (a == null || b == null || a === b) return; edges.push({ a: nodes[a], b: nodes[b], tree }); nodes[a].d++; nodes[b].d++; };
    list.forEach(n => {
      inf(n.id).links.forEach(l => {
        if (PREFIX.test(l) && !ix.has(l) && lessonTitle(l)) { ix.set(l, nodes.length); nodes.push({ id: l, t: lessonTitle(l), x: Math.random() * 80, y: Math.random() * 80, vx: 0, vy: 0, c: '#6c7495', d: 0 }); }
        link(ix.get(n.id), ix.get(l));
      });
      if (n.parent) link(ix.get(n.id), ix.get(n.parent), true);
    });
    const G = graph = { raf: 0, ro: null }; let W = 0, H = 0, z = 1, px = 0, py = 0, heat = 1, hover = null, drag = null, pan = null, moved = 0, auto = true;
    const size = () => { const r = cv.getBoundingClientRect(), k = Math.min(devicePixelRatio || 1, 2); W = r.width; H = r.height; cv.width = W * k; cv.height = H * k; c.setTransform(k, 0, 0, k, 0, 0); wake(0.05); };
    function step() {
      for (let i = 0; i < nodes.length; i++) { const a = nodes[i]; for (let j = i + 1; j < nodes.length; j++) { const b = nodes[j]; let dx = a.x - b.x, dy = a.y - b.y, d2 = dx * dx + dy * dy + 30; if (d2 > 90000) continue; const f = 1500 / d2 * heat / Math.sqrt(d2); dx *= f; dy *= f; a.vx += dx; a.vy += dy; b.vx -= dx; b.vy -= dy; } a.vx -= a.x * 0.006 * heat; a.vy -= a.y * 0.006 * heat; }
      edges.forEach(({ a, b }) => { const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1, f = (d - 80) / d * 0.05 * heat; a.vx += dx * f; a.vy += dy * f; b.vx -= dx * f; b.vy -= dy * f; });
      nodes.forEach(n => { if (n === drag) { n.vx = n.vy = 0; return; } n.vx *= 0.82; n.vy *= 0.82; n.x += n.vx; n.y += n.vy; });
    }
    function fitView() { if (!nodes.length || !W) return; const xs = nodes.map(n => n.x), ys = nodes.map(n => n.y), a = Math.min(...xs), b = Math.max(...xs), d = Math.min(...ys), e = Math.max(...ys); z = Math.min(1.7, (W - 120) / (b - a + 1), (H - 90) / (e - d + 1)); px = -(a + b) / 2 * z; py = -(d + e) / 2 * z; }
    const rad = n => 4.5 + Math.min(9, Math.sqrt(n.d) * 2.2);
    function draw() {
      c.clearRect(0, 0, W, H); c.save(); c.translate(W / 2 + px, H / 2 + py); c.scale(z, z);
      const near = hover && new Set([hover, ...edges.flatMap(e => e.a === hover ? [e.b] : e.b === hover ? [e.a] : [])]);
      edges.forEach(e => { const on = hover && (e.a === hover || e.b === hover); c.strokeStyle = on ? '#5ef0ff' : `rgba(148,163,214,${hover ? 0.1 : 0.3})`; c.lineWidth = 1.2 / z; c.setLineDash(e.tree ? [3 / z, 4 / z] : []); c.beginPath(); c.moveTo(e.a.x, e.a.y); c.lineTo(e.b.x, e.b.y); c.stroke(); });
      c.setLineDash([]); c.textAlign = 'center'; c.font = `${12 / z}px Geist, system-ui, sans-serif`;
      nodes.forEach(n => { const dim = near && !near.has(n); c.globalAlpha = dim ? 0.2 : 1; c.fillStyle = n.c; c.beginPath(); c.arc(n.x, n.y, rad(n), 0, 7); c.fill(); if (!dim && (z > 0.75 || n === hover || n.d > 3)) { c.fillStyle = n === hover ? '#fff' : '#a5adc9'; c.fillText(n.t.length > 30 ? n.t.slice(0, 29) + '…' : n.t, n.x, n.y + rad(n) + 14 / z); } });
      c.restore();
    }
    function loop() { if (graph !== G) return; if (heat > 0.02) { step(); heat *= 0.985; if (auto) fitView(); } draw(); G.raf = heat > 0.02 || drag || pan ? requestAnimationFrame(loop) : 0; }
    function wake(h) { heat = Math.max(heat, h); if (!G.raf) G.raf = requestAnimationFrame(loop); }
    const pos = e => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left - W / 2 - px) / z, (e.clientY - r.top - H / 2 - py) / z]; };
    const pick = e => { const [x, y] = pos(e); let best = null, bd = 18 / z; nodes.forEach(n => { const d = Math.hypot(n.x - x, n.y - y) - rad(n); if (d < bd) { bd = d; best = n; } }); return best; };
    cv.onpointerdown = e => { cv.setPointerCapture(e.pointerId); moved = 0; auto = false; drag = pick(e); if (!drag) pan = [e.clientX - px, e.clientY - py]; wake(drag ? 0.4 : 0); };
    cv.onpointermove = e => { if (drag) { [drag.x, drag.y] = pos(e); moved += Math.abs(e.movementX) + Math.abs(e.movementY); wake(0.4); } else if (pan) { px = e.clientX - pan[0]; py = e.clientY - pan[1]; } else { const h2 = pick(e); if (h2 !== hover) { hover = h2; cv.style.cursor = h2 ? 'pointer' : 'grab'; wake(0); draw(); } } };
    cv.onpointerup = cv.onpointercancel = e => { const n = drag; drag = pan = null; if (n && moved < 6 && e.type === 'pointerup') location.hash = hrefOf(n.id); };
    cv.addEventListener('wheel', e => { e.preventDefault(); auto = false; const k = Math.exp(-e.deltaY * 0.0015), nz = Math.max(0.15, Math.min(4, z * k)), r = cv.getBoundingClientRect(), mx = e.clientX - r.left - W / 2, my = e.clientY - r.top - H / 2; px = mx - (mx - px) * nz / z; py = my - (my - py) * nz / z; z = nz; draw(); }, { passive: false });
    for (let i = 0; i < 80; i++) step();
    G.ro = new ResizeObserver(size); G.ro.observe(cv);
  }

  /* ---------------------------------------------------------------------- */
  const actions = {
    'nt-new': el => create({ parent: el.dataset.parent || null }),
    'nt-new-draw': () => create({ kind: 'draw' }),
    'nt-today': today,
    'nt-lesson': el => lesson(el.dataset.p, +el.dataset.t),
    'nt-template': el => { const t = TEMPLATES.find(x => x.id === el.dataset.t); create({ icon: t.icon, doc: { type: 'doc', content: DOCS[t.id]() } }); },
    'nt-fill': el => { const t = TEMPLATES.find(x => x.id === el.dataset.t), n = notes.get(openId); if (!n.icon) { n.icon = t.icon; $('.nt-emoji').textContent = t.icon; } editor.chain().setContent({ type: 'doc', content: DOCS[t.id]() }, { emitUpdate: true }).focus('start').run(); },
    'nt-toggle': el => { const id = el.dataset.id; closed.has(id) ? closed.delete(id) : closed.add(id); try { localStorage.setItem('careerOS.ntClosed', JSON.stringify([...closed])); } catch (e) { /* ok */ } renderTree(); },
    'nt-tag': el => { query = '#' + el.dataset.tag; $('#ntSearch').value = query; renderTree(); },
    'nt-fav': async el => { const n = notes.get(openId); n.fav = n.fav ? 0 : 1; el.classList.toggle('on', !!n.fav); el.setAttribute('aria-pressed', !!n.fav); await save(n); renderTree(); },
    'nt-focus': () => document.body.classList.toggle('nt-focus'),
    'nt-menu': menu,
    'nt-emoji': () => { if (notes.get(openId).del) return; App().openModal(`<h2 class="modal-title" id="modalTitle">Ícone da nota</h2><div class="nt-emojis">${EMOJI.map(e => `<button data-action="nt-set-emoji" data-e="${e}">${e}</button>`).join('')}</div><div class="modal-actions"><button class="btn btn-ghost" data-action="nt-set-emoji" data-e="">Sem ícone</button></div>`); },
    'nt-set-emoji': async el => { const n = notes.get(openId); n.icon = el.dataset.e; App().closeModal(); await save(n); const b = $('.nt-emoji'); if (b) b.innerHTML = n.icon ? esc(n.icon) : svg(n.kind === 'draw' ? 'brush' : 'book'); renderTree(); },
    'nt-move': moveDialog,
    'nt-move-to': async el => { const n = notes.get(openId), to = el.dataset.to || null; App().closeModal(); if (to && inside(to, n.id)) return; await move(n, to); renderTree(); renderCrumbs(); },
    'nt-dup': async () => {
      await flushEdit(); const n = notes.get(openId), c = { kind: n.kind, icon: n.icon, parent: n.parent, title: (n.title || 'Sem título') + ' (cópia)', doc: n.doc && JSON.parse(JSON.stringify(n.doc)) };
      const copy = async a => { const r = a.v && await asset(a.id, a.v); if (!r) return a; const x = Object.assign({}, r, { id: newId('d'), dirty: 1 }); await DB.put('assets', x); return { id: x.id, v: x.u }; };
      if (n.draw) c.draw = await copy(n.draw);
      const walk = async b => { if (b.type === 'sketch') b.attrs = await copy(b.attrs); for (const k of b.content || []) await walk(k); };
      if (c.doc) await walk(c.doc);
      create(c);
    },
    'nt-history': history,
    'nt-md': exportOne,
    'nt-trash': () => trash(openId),
    'nt-restore': el => restore(el.dataset.id),
    'nt-purge': el => { const n = notes.get(el.dataset.id); App().openModal(`<h2 class="modal-title" id="modalTitle">Apagar “${esc(n.title || 'Sem título')}” de vez?</h2><p class="modal-lede">A nota sai de todos os seus aparelhos. Não dá para desfazer.</p><div class="modal-actions"><button class="btn btn-ghost" data-action="close-modal" data-autofocus>Cancelar</button><button class="btn btn-solid-danger" data-action="nt-purge-ok" data-id="${n.id}">Apagar de vez</button></div>`); },
    'nt-purge-ok': async el => { const n = notes.get(el.dataset.id); await save({ id: n.id, gone: 1, title: '', u: n.u, s: n.s }); App().closeModal(); renderMain(); },
    'nt-io': ioDialog,
    'nt-export': () => exportAll().catch(e => { console.error(e); $('#ntIoMsg').textContent = 'Não foi possível gerar o arquivo.'; })
  };

  function linkTargets(q) {
    const k = norm(q).trim();
    const own = (k ? find(q) : live().sort((a, b) => b.u - a.u)).filter(n => n.id !== openId).slice(0, 7).map(n => ({ id: n.id, title: n.title, icon: n.icon, hint: n.parent && titleOf(n.parent) }));
    const topics = k.length > 1 ? window.CareerData.months.flatMap(m => m.tasks.map((t, i) => ({ id: `learn/${m.id}/${i}`, title: t, hint: `Roadmap · fase ${m.phase}` }))).filter(x => norm(x.title).includes(k)).slice(0, 4) : [];
    const exact = own.some(x => norm(x.title) === k);
    return [...own, ...topics, ...(k && !exact ? [{ create: q.trim() }] : [])];
  }
  const commands = () => [
    { group: 'Notas', label: 'Nova nota', icon: 'plus', run: () => create() },
    { group: 'Notas', label: 'Novo desenho', icon: 'brush', run: () => create({ kind: 'draw' }) },
    { group: 'Notas', label: 'Diário de hoje', icon: 'pen', run: today },
    { group: 'Notas', label: 'Grafo das notas', icon: 'network', run: () => go('graph') },
    ...live().sort((a, b) => b.u - a.u).map((n, i) => ({ group: 'Notas', label: n.title || 'Sem título', icon: n.kind === 'draw' ? 'brush' : 'book', hint: n.parent && titleOf(n.parent) || '', text: inf(n.id).text, recent: i < 5, run: () => go(n.id) }))
  ];
  const stats = () => { const l = live(); return { notes: l.filter(n => n.kind !== 'draw' && inf(n.id).words >= 5).length, draws: l.reduce((a, n) => a + (n.kind === 'draw' ? (n.draw && n.draw.v ? 1 : 0) : inf(n.id).sketches), 0) }; };

  ready.then(() => { if (App()) { App().refresh(); } });
  window.CareerNotes = { open, leave, ready, sync, actions, commands, cards, stats, titleOf, hrefOf, linkTargets, createQuiet, subPage, newCard, newId, openDraw, assetUrl, addImage, _derive: derive };
})();
