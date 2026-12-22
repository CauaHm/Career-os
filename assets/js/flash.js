/* Career OS — Flashcards com repetição espaçada (estilo Anki).
   - Baralhos importados do Anki ficam no IndexedDB (cartas + mídia, por dispositivo).
   - Baralhos próprios vêm de assets/flash/<id>.js.
   - O progresso de cada carta fica em state.flash (sincronizado com o resto do app).
     Formato compacto por carta: [estado, vencimento, intervalo, facilidade, revisões, lapsos, passo]
     estado: 1 aprendendo · 2 revisão · 3 reaprendendo (sem registro = nova)
     vencimento: dia (estado 2) ou timestamp em ms (estados 1 e 3).
   - As cartas do Anki são higienizadas (DOMPurify) e exibidas num Shadow DOM com o CSS do baralho. */
(function () {
  'use strict';

  const App = () => window.CareerApp;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const svg = n => App().svg(n);

  /* ======================================================================
     Tempo (dia vira às 4h, como no Anki)
     ====================================================================== */
  const dayOf = ms => Math.floor((ms - new Date(ms).getTimezoneOffset() * 60000 - 4 * 3600000) / 86400000);
  const today = () => dayOf(Date.now());
  const MIN = 60000;
  const LEARN_STEPS = [1, 10];          // minutos
  const RELEARN_STEPS = [10];
  const LEARN_AHEAD = 20 * MIN;
  const REVIEW_LIMIT = 200;
  const DEFAULT_NEW = 15;

  /* ======================================================================
     IndexedDB
     ====================================================================== */
  const FDB = (() => {
    let dbp = null;
    const open = () => dbp || (dbp = new Promise((res, rej) => {
      const r = indexedDB.open('careerOS-flash', 1);
      r.onupgradeneeded = () => {
        const db = r.result;
        db.createObjectStore('decks', { keyPath: 'id' });
        db.createObjectStore('notetypes', { keyPath: 'id' }).createIndex('deck', 'deck');
        db.createObjectStore('cards', { keyPath: 'id' }).createIndex('deck', 'deck');
        db.createObjectStore('media', { keyPath: 'key' }).createIndex('deck', 'deck');
      };
      r.onsuccess = () => res(r.result);
      r.onerror = () => rej(r.error);
    }));
    const tx = async (stores, mode, fn) => {
      const db = await open();
      return new Promise((res, rej) => {
        const t = db.transaction(stores, mode);
        let out;
        Promise.resolve(fn(t)).then(v => { out = v; });
        t.oncomplete = () => res(out);
        t.onerror = () => rej(t.error);
        t.onabort = () => rej(t.error || new Error('abort'));
      });
    };
    const req = r => new Promise((res, rej) => { r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
    return {
      put: (store, items) => tx([store], 'readwrite', t => { const s = t.objectStore(store); items.forEach(i => s.put(i)); }),
      putMedia: items => tx(['media'], 'readwrite', t => { const s = t.objectStore('media'); items.forEach(i => s.put(i)); }),
      all: store => tx([store], 'readonly', t => req(t.objectStore(store).getAll())),
      byDeck: (store, deck) => tx([store], 'readonly', t => req(t.objectStore(store).index('deck').getAll(deck))),
      get: (store, key) => tx([store], 'readonly', t => req(t.objectStore(store).get(key))),
      clearDeck: (deck) => tx(['decks', 'notetypes', 'cards', 'media'], 'readwrite', t => {
        t.objectStore('decks').delete(deck);
        ['notetypes', 'cards', 'media'].forEach(name => {
          const ix = t.objectStore(name).index('deck');
          const c = ix.openKeyCursor(IDBKeyRange.only(deck));
          c.onsuccess = () => { const cur = c.result; if (cur) { t.objectStore(name).delete(cur.primaryKey); cur.continue(); } };
        });
      }),
      linkMedia: async (decks, owner) => {
        const all = await FDB.all('decks');
        await FDB.put('decks', all.filter(d => decks.includes(d.id)).map(d => Object.assign(d, { mediaDeck: owner })));
      }
    };
  })();
  window.CareerFlashDB = FDB;

  /* ======================================================================
     Estado (sincronizado)
     ====================================================================== */
  function F() {
    const s = App().state();
    if (!s.flash) s.flash = {};
    const f = s.flash;
    f.c = f.c || {}; f.log = f.log || {}; f.cfg = f.cfg || {}; f.total = f.total || 0;
    if (!f.nd || f.nd.day !== today()) f.nd = { day: today(), by: {} };
    return f;
  }
  const cfgOf = id => Object.assign({ n: DEFAULT_NEW, rev: false, auto: true }, F().cfg[id] || {});
  const sched = card => F().c[card.id] || card.init || null;

  /* ======================================================================
     Baralhos próprios
     ====================================================================== */
  const BUILTIN = [
    { id: 'b:core', file: 'core', name: 'Inglês essencial · 2000 palavras', desc: 'As palavras mais usadas do inglês, em ordem de frequência, com exemplo e pronúncia.' },
    { id: 'b:phrases', file: 'phrases', name: 'Frases do dia a dia e do trabalho', desc: 'Frases prontas para conversa, reuniões, Slack, code review e inglês técnico.' }
  ];
  /* Cartas escritas nas notas como "pergunta :: resposta" (ver notes.js). */
  const NOTES_DECK = { id: 'n:cards', source: 'notes', name: 'Minhas notas', desc: 'Toda linha “pergunta :: resposta” nas suas notas vira uma carta aqui.' };
  window.CareerFlashData = window.CareerFlashData || {};
  const scriptCache = {};
  function loadScript(src) {
    if (!scriptCache[src]) scriptCache[src] = new Promise((res, rej) => {
      const s = document.createElement('script');
      s.src = src; s.async = true;
      s.onload = () => res(); s.onerror = () => { delete scriptCache[src]; rej(new Error('Falha ao carregar ' + src)); };
      document.head.appendChild(s);
    });
    return scriptCache[src];
  }
  async function builtinCards(b) {
    await loadScript(`assets/flash/${b.file}.js`);
    const raw = window.CareerFlashData[b.file] || [];
    const rev = cfgOf(b.id).rev;
    const out = [];
    raw.forEach((line, i) => {
      const [en, pt, ex, tag] = line.split('|');
      const key = en.toLowerCase().replace(/\s+/g, '_');
      out.push({ id: `${b.id}:${key}`, deck: b.id, builtin: b.file, en, pt, ex: ex || '', tag: tag || '', dir: 0, pos: i });
      if (rev) out.push({ id: `${b.id}:${key}:r`, deck: b.id, builtin: b.file, en, pt, ex: ex || '', tag: tag || '', dir: 1, pos: i + 0.5 });
    });
    return out;
  }

  /* ======================================================================
     Coleção em memória
     ====================================================================== */
  const mem = { decks: null, cards: {}, nts: {} };
  async function decks() {
    if (!mem.decks) {
      let imported = [];
      try { imported = await FDB.all('decks'); } catch (e) { imported = []; }
      imported.sort((a, b) => b.importedAt - a.importedAt);
      mem.decks = [...imported, NOTES_DECK, ...BUILTIN.map(b => Object.assign({ source: 'builtin' }, b))];
    }
    return mem.decks;
  }
  async function cardsOf(deck) {
    if (!mem.cards[deck.id]) {
      if (deck.source === 'notes') mem.cards[deck.id] = await window.CareerNotes.cards();
      else if (deck.source === 'builtin') mem.cards[deck.id] = await builtinCards(deck);
      else {
        const list = await FDB.byDeck('cards', deck.id);
        list.sort((a, b) => a.pos - b.pos || (a.id < b.id ? -1 : 1));
        mem.cards[deck.id] = list;
        (await FDB.byDeck('notetypes', deck.id)).forEach(n => { mem.nts[n.id] = n; });
      }
    }
    return mem.cards[deck.id];
  }
  function invalidate(id) { if (id) delete mem.cards[id]; else { mem.cards = {}; mem.nts = {}; } mem.decks = null; }

  function countsFor(deck, list) {
    const now = Date.now(), d = today();
    const c = cfgOf(deck.id);
    let neu = 0, learn = 0, rev = 0, seen = 0;
    const bury = F().bury && F().bury.day === d ? new Set(F().bury.notes) : null;
    list.forEach(card => {
      if (card.susp) return;
      const s = sched(card);
      if (!s) { if (!bury || !bury.has(noteKey(card))) neu++; return; }
      if (s[0] === 2 && bury && bury.has(noteKey(card))) { seen++; return; }
      seen++;
      if ((s[0] === 1 || s[0] === 3) && s[1] <= now + LEARN_AHEAD) learn++;
      else if (s[0] === 2 && s[1] <= d) rev++;
    });
    const newLeft = Math.max(0, c.n - (F().nd.by[deck.id] || 0));
    return { neu: Math.min(neu, newLeft), newTotal: neu, learn, rev: Math.min(rev, REVIEW_LIMIT), seen, total: list.length };
  }

  /* ======================================================================
     Agendador (SM-2 no estilo do Anki)
     ====================================================================== */
  const fuzz = ivl => (ivl < 3 ? ivl : Math.max(1, Math.round(ivl * (0.95 + Math.random() * 0.1))));
  function nextState(s, grade, now = Date.now()) {
    const d = dayOf(now);
    const st = s ? s.slice() : [0, 0, 0, 2500, 0, 0, 0];
    let [kind, , ivl, ef, reps, lapses, step] = st;
    reps++;
    if (!s || kind === 1 || kind === 3) {
      const steps = kind === 3 ? RELEARN_STEPS : LEARN_STEPS;
      if (grade === 1) { step = 0; return [kind === 3 ? 3 : 1, now + steps[0] * MIN, ivl, ef, reps, lapses, 0]; }
      if (grade === 2) { const m = step === 0 && steps.length > 1 ? (steps[0] + steps[1]) / 2 : steps[Math.min(step, steps.length - 1)]; return [kind === 3 ? 3 : 1, now + m * MIN, ivl, ef, reps, lapses, step]; }
      if (grade === 3 && step + 1 < steps.length) return [kind === 3 ? 3 : 1, now + steps[step + 1] * MIN, ivl, ef, reps, lapses, step + 1];
      if (kind === 3) { const n = Math.max(1, ivl); return [2, d + n, n, ef, reps, lapses, 0]; }
      const n = grade === 4 ? 4 : 1;
      return [2, d + n, n, ef, reps, lapses, 0];
    }
    /* revisão */
    const late = Math.max(0, d - st[1]);
    if (grade === 1) {
      lapses++; ef = Math.max(1300, ef - 200);
      return [3, now + RELEARN_STEPS[0] * MIN, Math.max(1, Math.round(ivl * 0.5)), ef, reps, lapses, 0];
    }
    let n;
    if (grade === 2) { n = Math.max(ivl + 1, Math.round(ivl * 1.2)); ef = Math.max(1300, ef - 150); }
    else if (grade === 3) n = Math.max(ivl + 1, Math.round((ivl + late / 2) * ef / 1000));
    else { n = Math.max(ivl + 2, Math.round((ivl + late) * ef / 1000 * 1.3)); ef += 150; }
    n = Math.min(36500, fuzz(n));
    return [2, d + n, n, ef, reps, lapses, 0];
  }
  function previewLabel(s, grade) {
    const n = nextState(s, grade, Date.now());
    if (n[0] === 2) { const days = n[1] - today(); return days < 31 ? `${days}d` : days < 365 ? `${(days / 30).toFixed(days < 300 ? 1 : 0).replace('.0', '')}m` : `${(days / 365).toFixed(1).replace('.0', '')}a`; }
    const m = Math.round((n[1] - Date.now()) / MIN);
    return m < 60 ? `${Math.max(1, m)}min` : `${Math.round(m / 60)}h`;
  }

  /* ======================================================================
     Renderização de cartas do Anki
     ====================================================================== */
  const stripHtml = h => { const d = document.createElement('div'); d.innerHTML = h; return d.textContent || ''; };
  const isEmpty = v => !stripHtml(String(v || '').replace(/<img|<audio|\[sound:/gi, 'x')).trim();
  function clozeRender(text, n, side, only) {
    let found = [];
    const out = String(text).replace(/\{\{c(\d+)::([\s\S]*?)(?:::([\s\S]*?))?\}\}/g, (m, num, body, hint) => {
      if (+num !== n) return only ? '' : body;
      found.push(body);
      if (only) return body;
      return side === 'q' ? `<span class="cloze">[${hint ? esc(hint) : '…'}]</span>` : `<span class="cloze">${body}</span>`;
    });
    if (!only) return out;
    /* A mesma resposta repetida na lacuna (ex.: "afraid" duas vezes na nota) conta uma vez só. */
    const seen = new Set();
    return found.filter(b => { const k = stripHtml(b).trim().toLowerCase(); if (seen.has(k)) return false; seen.add(k); return true; }).join(', ');
  }
  function applyField(name, filters, ctx) {
    if (name === 'FrontSide') return ctx.front || '';
    let v;
    const special = { Tags: ctx.card.tags || '', Deck: ctx.deckName, Subdeck: (ctx.card.sub || '').split('::').pop() || ctx.deckName, Card: ctx.tmplName, Type: ctx.nt.name, CardFlag: '' };
    if (name in special) v = special[name];
    else { const i = ctx.nt.fields.indexOf(name); v = i >= 0 ? (ctx.card.f[i] || '') : ''; }
    /* {{type:...}} sempre compara com o conteúdo ORIGINAL do campo (antes de outros filtros como "cloze"). */
    if (filters.some(f => f.trim() === 'type')) {
      const raw = String(v);
      const hasCloze = /\{\{c\d+::/.test(raw);
      let expected = raw;
      if (hasCloze) {
        expected = clozeRender(raw, ctx.card.ord + 1, 'a', true);
        if (!stripHtml(expected).trim()) expected = clozeRender(raw, 1, 'a', true);   // nota com uma só lacuna
      }
      expected = stripHtml(expected).replace(/\s+/g, ' ').trim();
      return ctx.side === 'q'
        ? `<input class="type-ans" data-type-ans autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="Digite a resposta">`
        : `<div class="type-cmp" data-expected="${esc(expected)}"></div>`;
    }
    for (let k = filters.length - 1; k >= 0; k--) {
      const f = filters[k].trim();
      if (f === 'text') v = esc(stripHtml(v));
      else if (f === 'cloze') v = clozeRender(v, ctx.card.ord + 1, ctx.side);
      else if (f === 'cloze-only') v = clozeRender(v, ctx.card.ord + 1, ctx.side, true);
      else if (f === 'hint') v = isEmpty(v) ? '' : `<details class="hint"><summary>Mostrar dica</summary>${v}</details>`;
      else if (/^tts\b/.test(f)) {
        const lang = (f.split(/\s+/)[1] || 'en_US').replace('_', '-');
        v = `<button class="snd" data-tts="${esc(stripHtml(v))}" data-lang="${esc(lang)}" aria-label="Ouvir">▶</button>`;
      } else if (f === 'furigana') v = String(v).replace(/ ?([^ >]+?)\[(.+?)\]/g, '<ruby><rb>$1</rb><rt>$2</rt></ruby>');
      else if (f === 'kanji') v = String(v).replace(/\[.+?\]/g, '');
      else if (f === 'kana') v = String(v).replace(/ ?([^ >]+?)\[(.+?)\]/g, '$2');
    }
    return v;
  }
  function renderTemplate(src, ctx) {
    let html = String(src || '');
    const sectionRe = /\{\{([#^])\s*([^}]+?)\s*\}\}([\s\S]*?)\{\{\/\s*\2\s*\}\}/;
    for (let guard = 0; guard < 200 && sectionRe.test(html); guard++) {
      html = html.replace(sectionRe, (m, kind, key, inner) => {
        let present;
        const cm = key.match(/^c(\d+)$/);
        if (cm) present = ctx.card.ord + 1 === +cm[1];
        else {
          const fname = key.split(':').pop();
          const i = ctx.nt.fields.indexOf(fname);
          present = fname === 'Tags' ? !!ctx.card.tags : i >= 0 && !isEmpty(ctx.card.f[i]);
        }
        return (kind === '#' ? present : !present) ? inner : '';
      });
    }
    return html.replace(/\{\{([^{}]+?)\}\}/g, (m, inner) => {
      const parts = inner.split(':');
      const name = parts.pop().trim();
      return applyField(name, parts, ctx);
    });
  }
  function renderAnki(card, deck, side, front) {
    const nt = mem.nts[card.nt];
    if (!nt) return { html: '<p>Tipo de nota não encontrado.</p>', css: '' };
    const tmpl = nt.kind === 1 ? nt.tmpls[0] : (nt.tmpls.find(t => t.ord === card.ord) || nt.tmpls[0]);
    const ctx = { card, nt, side, front, deckName: deck.name, tmplName: tmpl ? tmpl.name : '' };
    let html = renderTemplate(side === 'q' ? tmpl.q : tmpl.a, ctx);
    return { html, css: nt.css || '' };
  }

  /* ---------- higienização + mídia ---------- */
  const objectUrls = [];
  function revokeUrls() { while (objectUrls.length) URL.revokeObjectURL(objectUrls.pop()); }
  async function mediaUrl(deck, name) {
    const owner = deck.mediaDeck || deck.id;
    let rec = await FDB.get('media', `${owner}/${name}`);
    if (!rec) { try { rec = await FDB.get('media', `${owner}/${decodeURIComponent(name)}`); } catch (e) { /* ok */ } }
    if (!rec) return null;
    const u = URL.createObjectURL(rec.blob);
    objectUrls.push(u);
    return u;
  }
  function sanitize(html) {
    html = String(html).replace(/\[sound:([^\]]+)\]/g, (m, f) => `<button class="snd" data-snd="${esc(f.trim())}" aria-label="Tocar áudio">▶</button>`)
      .replace(/\[anki:[^\]]*\][\s\S]*?\[\/anki:[^\]]*\]/g, '')
      /* src vira data-msrc: nada é baixado antes de trocarmos pelo arquivo local */
      .replace(/(<(?:img|audio|source|video)\b[^>]*?)\ssrc\s*=/gi, '$1 data-msrc=');
    return window.DOMPurify.sanitize(html, {
      FORBID_TAGS: ['style', 'script', 'iframe', 'object', 'embed', 'form', 'link', 'meta', 'base'],
      FORBID_ATTR: ['srcset'],
      ADD_ATTR: ['data-snd', 'data-tts', 'data-lang', 'data-expected', 'data-type-ans', 'data-msrc'],
      RETURN_DOM_FRAGMENT: true
    });
  }
  const BASE_CSS = `
    :host { display: block; }
    .card { min-height: 220px; padding: 28px 22px; border-radius: 18px; background: #fff; color: #161616; font: 20px/1.5 system-ui, sans-serif; text-align: center; overflow-wrap: anywhere; box-sizing: border-box; }
    img { max-width: 100%; height: auto; }
    hr#answer, hr { border: 0; border-top: 1px solid rgba(0,0,0,.15); margin: 18px 0; }
    .cloze { font-weight: 700; color: #1a6dff; }
    button.snd { all: unset; cursor: pointer; display: inline-grid; place-items: center; width: 36px; height: 36px; margin: 0 4px; border-radius: 50%; background: #1a6dff; color: #fff; font-size: 14px; vertical-align: middle; box-shadow: 0 4px 14px -4px rgba(26,109,255,.7); }
    button.snd:hover { filter: brightness(1.1); } button.snd.playing { animation: pl 1s infinite; }
    @keyframes pl { 50% { transform: scale(1.12); } }
    details.hint summary { cursor: pointer; color: #1a6dff; font-size: .85em; }
    input.type-ans { font: inherit; font-size: 18px; width: min(320px, 90%); padding: 8px 12px; border-radius: 10px; border: 1px solid #bbb; text-align: center; }
    .type-cmp { font-family: ui-monospace, monospace; font-size: 18px; } .type-cmp .ok { color: #0a8a3a; } .type-cmp .bad { color: #d12; text-decoration: line-through; }
    .type-verdict { display: table; margin: 0 auto 10px; padding: 4px 12px; border-radius: 99px; font: 600 14px system-ui, sans-serif; text-decoration: none !important; }
    .type-verdict.ok { background: #e3f7ea; color: #0a8a3a; } .type-verdict.bad { background: #fde8ea; color: #c4102a; }
    .card.night { background: #1c1f2b; color: #eef; }
  `;
  const BUILTIN_CSS = `
    :host { display: block; }
    .card { min-height: 240px; padding: 34px 22px 28px; border-radius: 20px; text-align: center; box-sizing: border-box; color: #eef1ff; font: 18px/1.55 Geist, system-ui, sans-serif;
      background: radial-gradient(90% 70% at 50% 0%, rgba(94,240,255,.12), transparent 70%), #0d1122; border: 1px solid rgba(94,240,255,.22); }
    .w { font-size: clamp(30px, 7vw, 44px); font-weight: 650; letter-spacing: -.02em; line-height: 1.15; }
    .ph .w { font-size: clamp(22px, 5vw, 30px); }
    .pt { font-size: clamp(22px, 5vw, 30px); color: #6dffb0; font-weight: 600; }
    .ex { margin-top: 14px; color: #aab1d6; font-size: 16px; font-style: italic; }
    .tag { display: inline-block; margin-bottom: 14px; font: 500 11px ui-monospace, monospace; letter-spacing: .14em; text-transform: uppercase; color: #5ef0ff; }
    hr { border: 0; border-top: 1px solid rgba(255,255,255,.1); margin: 20px 0; }
    button.snd { all: unset; cursor: pointer; display: inline-grid; place-items: center; width: 40px; height: 40px; margin: 12px 4px 0; border-radius: 50%; background: linear-gradient(135deg,#5ef0ff,#9d7bff); color: #05060b; font-size: 15px; }
    button.snd.playing { animation: pl 1s infinite; } @keyframes pl { 50% { transform: scale(1.12); } }
  `;
  function builtinHtml(card, side) {
    if (card.builtin === 'notes') return `<div class="card ph"><div class="tag">${esc(card.tag)}</div><div class="w">${esc(card.en)}</div>${side === 'a' ? `<hr><div class="pt">${esc(card.pt)}</div>` : ''}</div>`;
    const ph = card.builtin === 'phrases';
    const tag = card.tag ? `<div class="tag">${esc(card.tag)}</div>` : '';
    const enBlock = `<div class="w">${esc(card.en)}</div><button class="snd" data-tts="${esc(card.en)}" data-lang="en-US" aria-label="Ouvir">▶</button>${card.ex ? `<div class="ex">${esc(card.ex)}</div>` : ''}`;
    const ptBlock = `<div class="pt">${esc(card.pt)}</div>`;
    if (card.dir === 0) return `<div class="card ${ph ? 'ph' : ''}">${tag}${enBlock}${side === 'a' ? `<hr>${ptBlock}` : ''}</div>`;
    return `<div class="card ${ph ? 'ph' : ''}">${tag}${ptBlock}${side === 'a' ? `<hr>${enBlock}` : ''}</div>`;
  }

  async function paint(host, card, deck, side, front) {
    const root = host.shadowRoot || host.attachShadow({ mode: 'open' });
    revokeUrls();
    root.innerHTML = '';
    const style = document.createElement('style');
    const wrap = document.createElement('div');
    let html;
    if (card.builtin) {
      style.textContent = BUILTIN_CSS;
      html = builtinHtml(card, side);
      wrap.innerHTML = html;
    } else {
      const r = renderAnki(card, deck, side, front);
      html = r.html;
      style.textContent = BASE_CSS + '\n' + r.css;
      const inner = document.createElement('div');
      inner.className = `card card${card.ord + 1}`;
      inner.appendChild(sanitize(html));
      wrap.appendChild(inner);
      for (const el of $$('[data-msrc]', wrap)) {
        const src = el.getAttribute('data-msrc');
        el.removeAttribute('data-msrc');
        if (/^https:\/\//i.test(src) || /^data:image\//i.test(src)) { el.setAttribute('src', src); continue; }
        const u = await mediaUrl(deck, src);
        if (u) el.setAttribute('src', u);
      }
    }
    root.append(style, wrap);
    return html;
  }

  /* ---------- áudio ---------- */
  let audio = null, playToken = 0;
  let voices = [];
  function pickVoice(lang) {
    if (!('speechSynthesis' in window)) return null;
    if (!voices.length) voices = speechSynthesis.getVoices();
    const L = (lang || 'en-US').toLowerCase();
    const pool = voices.filter(v => v.lang.toLowerCase().replace('_', '-').startsWith(L.slice(0, 2)));
    const score = v => (/natural|neural|online/i.test(v.name) ? 4 : 0) + (/google|samantha|daniel|aria|jenny|guy|ava|allison/i.test(v.name) ? 2 : 0) + (v.lang.toLowerCase().replace('_', '-') === L ? 1 : 0);
    return pool.sort((a, b) => score(b) - score(a))[0] || null;
  }
  if ('speechSynthesis' in window) speechSynthesis.onvoiceschanged = () => { voices = speechSynthesis.getVoices(); };
  function stopAudio() {
    playToken++;
    if (audio) { audio.pause(); audio = null; }
    if ('speechSynthesis' in window) speechSynthesis.cancel();
  }
  function playOne(btn, deck) {
    return new Promise(async resolve => {
      const mark = on => btn.classList.toggle('playing', on);
      if (btn.dataset.tts != null) {
        if (!('speechSynthesis' in window)) return resolve();
        const u = new SpeechSynthesisUtterance(btn.dataset.tts);
        u.lang = btn.dataset.lang || 'en-US';
        const v = pickVoice(u.lang); if (v) u.voice = v;
        u.rate = 0.92;
        u.onend = u.onerror = () => { mark(false); resolve(); };
        mark(true); speechSynthesis.speak(u);
        return;
      }
      const token = playToken;
      const url = await mediaUrl(deck, btn.dataset.snd);
      if (!url || token !== playToken) return resolve();   // a carta mudou enquanto o áudio carregava
      audio = new Audio(url);
      audio.onended = audio.onerror = () => { mark(false); resolve(); };
      mark(true);
      audio.play().catch(() => { mark(false); resolve(); });
    });
  }
  async function playSeq(btns, deck) {
    stopAudio();
    const token = playToken;
    for (const b of btns) { if (token !== playToken) return; await playOne(b, deck); }
  }

  /* ======================================================================
     Interface
     ====================================================================== */
  let root = null;
  let session = null;
  let importing = false;

  async function open(el) {
    root = el;
    if (session) return renderStudy();
    return renderHome();
  }

  async function renderHome() {
    if (!root) return;
    const list = await decks();
    const rowsData = [];
    for (const d of list) {
      let c = null, err = null;
      try { c = countsFor(d, await cardsOf(d)); } catch (e) { err = e; }
      rowsData.push({ d, c, err });
    }
    const f = F();
    const todayN = f.log[App().iso()] || 0;
    const dueAll = rowsData.reduce((n, r) => n + (r.c ? r.c.rev + r.c.learn : 0), 0);
    const newAll = rowsData.reduce((n, r) => n + (r.c ? r.c.neu : 0), 0);
    const anki = rowsData.filter(r => r.d.source === 'anki');
    const builtin = rowsData.filter(r => r.d.source === 'builtin');
    const own = rowsData.filter(r => r.d.source === 'notes');
    const code = App().cloudOn();
    const idx = code ? await loadCloudIndex() : null;
    const localIds = new Set(anki.map(r => r.d.id));
    const remote = idx && idx.decks ? idx.decks.filter(e => !localIds.has(e.id)) : [];
    const cloudIds = new Set(idx && idx.decks ? idx.decks.map(e => e.id) : []);
    anki.forEach(r => { r.inCloud = cloudIds.has(r.d.id) || (!idx && !!r.d.cloudAt); r.sync = !!code && !(idx && idx.error); });
    if (!root || App().current() !== 'flash' || session) return;
    root.innerHTML = `
      <div class="page-head reveal">
        <div>
          <div class="eyebrow"><span class="eyebrow-dot"></span>Spaced repetition</div>
          <h1 class="display">Flash<em>cards.</em></h1>
          <p class="lede">Revise um pouco todo dia. O algoritmo decide quando cada carta volta.</p>
        </div>
      </div>
      <div class="fc-stats reveal">
        <div class="fc-stat"><b>${dueAll}</b><span>para revisar</span></div>
        <div class="fc-stat"><b>${newAll}</b><span>novas hoje</span></div>
        <div class="fc-stat"><b>${todayN}</b><span>feitas hoje</span></div>
        <div class="fc-stat"><b>${f.total}</b><span>revisões no total</span></div>
      </div>
      <div class="fc-transfer" id="fcTransfer" ${transfer ? '' : 'hidden'}>
        <span class="fc-transfer-ic">${svg('cloud')}</span>
        <span class="fc-drop-prog"><span class="fc-drop-bar"><span style="width:${transfer ? Math.round((transfer.p || 0) * 100) : 0}%"></span></span><small class="fc-transfer-msg">${transfer ? esc(transfer.msg) : ''}</small></span>
      </div>
      <section class="fc-sec reveal">
        <div class="fc-sec-head"><h2>${svg('book')}Das suas notas</h2></div>
        <div class="fc-decks">${own.map(deckRow).join('')}</div>
      </section>
      <section class="fc-sec reveal">
        <div class="fc-sec-head"><h2>${svg('database')}Seus baralhos do Anki</h2></div>
        ${anki.length ? `<div class="fc-decks">${anki.map(deckRow).join('')}</div>` : `<p class="fc-empty">Nenhum baralho importado neste dispositivo. Importe abaixo: o áudio gravado por pessoas reais, as imagens e o visual das cartas vêm junto.</p>`}
        ${remote.length ? `<div class="fc-cloud-list"><div class="fc-cloud-title">${svg('cloud')}Na nuvem, ainda não baixados aqui</div>${remote.map(e => `
          <div class="fc-cloud-row"><div><b>${esc(e.name)}</b><small>${e.count} cartas · ${fmtMB(e.mediaBytes || 0)} de áudio e imagens</small></div>
          <button class="btn btn-primary btn-sm" data-action="fc-download" data-deck="${esc(e.id)}" ${transfer ? 'disabled' : ''}>${svg('cloud')}Baixar</button></div>`).join('')}</div>` : ''}
        ${!code && anki.length ? `<p class="fc-note">${svg('cloud')}Para estudar estes baralhos no celular, entre na sua conta (toque no avatar, no canto superior direito) e depois toque em <b>Enviar para a nuvem</b>.</p>` : ''}
        ${idx && idx.error === 'off' ? `<p class="fc-note">${svg('cloud')}A nuvem ainda não está configurada no servidor; os baralhos ficam só neste dispositivo.</p>` : ''}
        ${importBox()}
      </section>
      <section class="fc-sec reveal">
        <div class="fc-sec-head"><h2>${svg('sparkle')}Baralhos do Career OS</h2><small>Pronúncia pela voz do navegador</small></div>
        <div class="fc-decks">${builtin.map(deckRow).join('')}</div>
      </section>`;
    App().hydrate(root);
    const inp = $('#fcImport', root);
    if (inp) inp.onchange = () => { const file = inp.files[0]; inp.value = ''; if (file) doImport(file); };
    const dz = $('.fc-drop', root);
    if (dz) {
      ['dragenter', 'dragover'].forEach(ev => dz.addEventListener(ev, e => { e.preventDefault(); dz.classList.add('over'); }));
      ['dragleave', 'drop'].forEach(ev => dz.addEventListener(ev, e => { e.preventDefault(); dz.classList.remove('over'); }));
      dz.addEventListener('drop', e => { const file = e.dataTransfer.files[0]; if (file) doImport(file); });
    }
    $$('.reveal', root).forEach((el, i) => el.style.setProperty('--i', i));
  }

  function deckRow({ d, c, err, inCloud, sync }) {
    const total = c ? c.total : 0;
    const cloudBtn = d.source === 'anki' && sync && !inCloud
      ? `<button class="btn btn-ghost" data-action="fc-upload" data-deck="${esc(d.id)}" ${transfer ? 'disabled' : ''}>${svg('cloud')}Enviar para a nuvem</button>` : '';
    const pct = c && total ? Math.round(c.seen / total * 100) : 0;
    const can = c && (c.neu + c.learn + c.rev) > 0;
    return `
      <article class="fc-deck${d.source === 'builtin' ? ' builtin' : ''}">
        <div class="fc-deck-main">
          <div class="fc-deck-title"><b>${esc(d.name)}</b><span class="fc-badge">${{ builtin: 'Career OS', notes: 'Notas' }[d.source] || 'Anki'}</span>${inCloud ? `<span class="fc-badge cloud">${svg('cloud')}na nuvem</span>` : ''}${d.partial ? `<span class="fc-badge partial">baixando mídia…</span>` : ''}</div>
          ${d.desc ? `<p class="fc-deck-desc">${esc(d.desc)}</p>` : ''}
          ${err ? `<p class="fc-deck-desc err">Não foi possível carregar este baralho.</p>` : `
          <div class="fc-counts"><span class="n" title="Novas hoje">${c.neu} novas</span><span class="l" title="Aprendendo">${c.learn} aprendendo</span><span class="r" title="Para revisar">${c.rev} revisar</span></div>
          <div class="fc-prog"><span style="width:${pct}%"></span></div>
          <small class="fc-meta">${c.seen} de ${total} cartas já vistas · ${pct}%</small>`}
        </div>
        <div class="fc-deck-actions">
          ${cloudBtn}
          <button class="btn ${can ? 'btn-primary' : 'btn-ghost'}" data-action="fc-study" data-deck="${esc(d.id)}" ${c ? '' : 'disabled'}>${svg('play')}${can ? 'Estudar' : 'Em dia'}</button>
          <button class="icon-btn" data-action="fc-settings" data-deck="${esc(d.id)}" aria-label="Opções do baralho ${esc(d.name)}">${svg('gear')}</button>
        </div>
      </article>`;
  }

  function importBox() {
    return `
      <label class="fc-drop" id="fcDrop">
        <input type="file" id="fcImport" accept=".apkg,.colpkg,.txt,.csv,.tsv" hidden>
        <span class="fc-drop-ic">${svg('database')}</span>
        <span class="fc-drop-text"><b>Importar do Anki</b><small>Toque para escolher ou arraste um arquivo .apkg, .colpkg ou .txt</small></span>
        <span class="fc-drop-prog" hidden><span class="fc-drop-bar"><span></span></span><small class="fc-drop-msg"></small></span>
      </label>
      <details class="fc-help">
        <summary>Como exportar do Anki e onde achar bons baralhos</summary>
        <ol>
          <li><b>Anki no computador:</b> Arquivo → Exportar… → formato <b>Pacote de baralho Anki (*.apkg)</b> → escolha o baralho → marque <b>Incluir mídia</b> (e <b>Incluir agendamento</b> para trazer seu progresso) → Exportar.</li>
          <li><b>AnkiDroid:</b> no baralho, toque nos três pontos → Exportar → Pacote de baralho (.apkg) com mídia.</li>
          <li><b>Baralhos prontos:</b> em ankiweb.net/shared, busque por <i>"4000 Essential English Words"</i>, <i>"English frequency"</i> ou <i>"Oxford 3000"</i>. Baixe o .apkg e importe aqui.</li>
        </ol>
        <p>Com a sua conta, toque em <b>Enviar para a nuvem</b> no baralho e depois em <b>Baixar</b> no outro dispositivo: cartas, áudios e imagens vão juntos, e o progresso continua de onde parou. Importar no computador e baixar no celular é o caminho mais leve.</p>
      </details>`;
  }

  async function doImport(file) {
    if (importing) return;
    importing = true;
    const prog = $('.fc-drop-prog', root), text = $('.fc-drop-text', root), bar = $('.fc-drop-bar span', root), msg = $('.fc-drop-msg', root);
    const set = (m, p) => { if (msg) msg.textContent = m; if (bar) bar.style.width = Math.round(p * 100) + '%'; };
    if (prog) { prog.hidden = false; text.hidden = true; }
    try {
      set('Carregando o importador…', 0.01);
      await Promise.all(['assets/vendor/jszip.min.js', 'assets/vendor/sql-wasm.js', 'assets/vendor/fzstd.min.js'].map(loadScript));
      await loadScript('assets/js/anki.js');
      if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
      const r = await window.CareerAnki.importFile(file, set);
      invalidate();
      App().toast('Baralho importado', `${r.cards} cartas${r.media ? ` e ${r.media} arquivos de mídia` : ''}.${App().cloudOn() ? ' Enviando para a nuvem…' : ''}`, { icon: 'database', color: '#6dffb0', duration: 4500 });
      /* Com a sincronização ligada, já disponibiliza para os outros dispositivos. */
      if (App().cloudOn()) setTimeout(async () => { for (const d of r.decks) await uploadDeck(d.id); }, 300);
    } catch (e) {
      console.error(e);
      App().toast('Não foi possível importar', e && e.message ? e.message : 'Arquivo inválido.', { icon: 'x', color: '#ff7a8f', duration: 6000 });
    } finally {
      importing = false;
      renderHome();
      App().refresh();
    }
  }

  async function settings(id) {
    const list = await decks();
    const d = list.find(x => x.id === id);
    if (!d) return;
    const c = cfgOf(id);
    App().openModal(`
      <div class="modal-ic info">${svg('gear')}</div>
      <h2 class="modal-title" id="modalTitle">${esc(d.name)}</h2>
      <p class="modal-lede">${d.source !== 'anki' ? esc(d.desc) : `Importado de <b>${esc(d.file || 'Anki')}</b> · ${d.count} cartas`}</p>
      <div class="data-sec">
        <label class="fc-field"><span>Cartas novas por dia</span><input type="number" min="0" max="200" step="1" value="${c.n}" id="fcNew" class="sync-input"></label>
        ${d.source === 'builtin' ? `<label class="data-row check-inline"><input type="checkbox" id="fcRev" ${c.rev ? 'checked' : ''}> Criar também cartas inversas (português → inglês)</label>` : ''}
        <label class="data-row check-inline"><input type="checkbox" id="fcAuto" ${c.auto ? 'checked' : ''}> Tocar o áudio automaticamente</label>
      </div>
      ${d.source === 'anki' && App().cloudOn() ? `<div class="data-sec"><h3>Nuvem</h3><p>${d.cloudAt ? 'Este baralho está na nuvem e pode ser baixado nos outros dispositivos.' : 'Envie para baixar nos outros dispositivos (cartas, áudios e imagens).'}</p><div class="data-row"><button class="btn btn-ghost" data-action="fc-upload" data-deck="${esc(id)}">${svg('cloud')}${d.cloudAt ? 'Enviar de novo' : 'Enviar para a nuvem'}</button>${d.cloudAt ? `<button class="btn btn-ghost btn-danger" data-action="fc-uncloud" data-deck="${esc(id)}">Remover da nuvem</button>` : ''}</div></div>` : ''}
      ${d.source === 'anki' ? `<div class="data-sec"><h3>Remover baralho</h3><p>Apaga as cartas e a mídia deste dispositivo. O progresso continua salvo: se importar de novo, ele volta.</p><button class="btn btn-ghost btn-danger" data-action="fc-delete" data-deck="${esc(id)}">${svg('x')}Remover baralho</button></div>` : ''}
      <div class="modal-actions"><button class="btn btn-ghost" data-action="close-modal">Cancelar</button><button class="btn btn-primary" data-action="fc-save-settings" data-deck="${esc(id)}">Salvar</button></div>`);
  }
  function saveSettings(id) {
    const f = F();
    const prev = cfgOf(id);
    const n = Math.max(0, Math.min(200, parseInt($('#fcNew').value, 10) || 0));
    const rev = $('#fcRev') ? $('#fcRev').checked : prev.rev;
    const auto = $('#fcAuto').checked;
    f.cfg[id] = { n, rev, auto };
    if (rev !== prev.rev) invalidate(id);
    App().persist();
    App().closeModal();
    renderHome();
  }
  async function removeDeck(id) {
    await FDB.clearDeck(id);
    invalidate();
    App().closeModal();
    App().toast('Baralho removido', 'O progresso continua salvo.', { icon: 'x', color: '#ffc46b' });
    renderHome();
  }

  /* ======================================================================
     Baralhos na nuvem: enviar de um dispositivo, baixar nos outros
     (usa a mesma conta do progresso; ver api/decks.js)
     ====================================================================== */
  const PART = 3.5 * 1024 * 1024;
  let transfer = null;        // { deck, kind: 'up'|'down', msg, p }
  let cloudIndex = null;      // cache do índice da nuvem
  async function deckApi(method, params, body, type) {
    if (!App().cloudOn()) throw Object.assign(new Error('Sincronização desligada'), { status: 401 });
    const qs = new URLSearchParams(params || {}).toString();
    const r = await fetch('/api/decks' + (qs ? '?' + qs : ''), {
      method, cache: 'no-store',
      headers: Object.assign(App().cloudHeaders(), type ? { 'content-type': type } : {}),
      body
    });
    if (!r.ok) { let j = {}; try { j = await r.json(); } catch (e) { /* ok */ } throw Object.assign(new Error(j.error || 'HTTP ' + r.status), { status: r.status }); }
    return r;
  }
  const canGzip = typeof CompressionStream !== 'undefined' && typeof DecompressionStream !== 'undefined';
  const gzip = async u8 => new Uint8Array(await new Response(new Blob([u8]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer());
  const gunzip = async buf => new Uint8Array(await new Response(new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
  const fmtMB = b => (b < 1048576 ? Math.max(1, Math.round(b / 1024)) + ' KB' : (b / 1048576).toFixed(b < 10485760 ? 1 : 0).replace('.', ',') + ' MB');
  function setTransfer(t) {
    transfer = t;
    const el = root && $('#fcTransfer', root);
    if (!el) return;
    el.hidden = !t;
    if (t) {
      $('.fc-transfer-msg', el).textContent = t.msg;
      $('.fc-drop-bar span', el).style.width = Math.round((t.p || 0) * 100) + '%';
    }
  }
  async function loadCloudIndex(force) {
    if (!App().cloudOn()) return (cloudIndex = null);
    if (cloudIndex && !force) return cloudIndex;
    try { cloudIndex = await (await deckApi('GET')).json(); } catch (e) { cloudIndex = { decks: [], error: e.status === 503 ? 'off' : 'net' }; }
    return cloudIndex;
  }

  async function uploadDeck(id) {
    if (transfer) return App().toast('Aguarde', 'Já há uma transferência em andamento.', { icon: 'cloud', color: '#ffc46b' });
    const deck = (await FDB.all('decks')).find(d => d.id === id);
    if (!deck) return;
    const set = (msg, p) => setTransfer({ deck: id, kind: 'up', msg, p });
    try {
      set(`Preparando "${deck.name}"…`, 0.01);
      const nts = await FDB.byDeck('notetypes', id);
      const cards = await FDB.byDeck('cards', id);
      const media = await FDB.byDeck('media', deck.mediaDeck || id);
      /* cartas em partes de ~3,5 MB (comprimidas com gzip quando o navegador permite) */
      const cardParts = [];
      let cur = [], size = 0;
      for (const c of cards) {
        const n = JSON.stringify(c).length;
        if (size + n > PART && cur.length) { cardParts.push(cur); cur = []; size = 0; }
        cur.push(c); size += n;
      }
      if (cur.length) cardParts.push(cur);
      /* mídia agrupada em pacotes de até ~3,5 MB */
      const entries = [], bundles = [];
      let bundle = [], bsize = 0, skipped = 0, mediaBytes = 0;
      for (const m of media) {
        const s = m.blob.size;
        if (s > PART) { skipped++; continue; }
        if (bsize + s > PART && bundle.length) { bundles.push(bundle); bundle = []; bsize = 0; }
        const name = m.key.slice(m.key.indexOf('/') + 1);
        entries.push({ n: name, b: bundles.length, o: bsize, s, t: m.blob.type });
        bundle.push(m.blob); bsize += s; mediaBytes += s;
      }
      if (bundle.length) bundles.push(bundle);
      const total = cardParts.length + bundles.length + 1;
      let done = 0;
      const tick = what => set(`Enviando "${deck.name}" · ${what}`, ++done / total);
      for (let i = 0; i < cardParts.length; i++) {
        let body = new TextEncoder().encode(JSON.stringify(cardParts[i]));
        if (canGzip) body = await gzip(body);
        await deckApi('PUT', { deck: id, file: 'c' + i }, body, 'application/octet-stream');
        tick(`cartas ${i + 1}/${cardParts.length}`);
      }
      for (let i = 0; i < bundles.length; i++) {
        await deckApi('PUT', { deck: id, file: 'm' + i }, new Blob(bundles[i]), 'application/octet-stream');
        tick(`mídia ${i + 1}/${bundles.length} (${fmtMB(mediaBytes)})`);
      }
      const manifest = { v: 1, deck: { id, name: deck.name, count: deck.count, file: deck.file }, notetypes: nts, cardParts: cardParts.length, gz: canGzip, mediaParts: bundles.length, media: entries };
      await deckApi('PUT', { deck: id, file: 'manifest.json' }, JSON.stringify(manifest), 'application/json');
      await deckApi('POST', { deck: id, action: 'commit' }, JSON.stringify({ name: deck.name, count: deck.count, mediaBytes, parts: total }), 'application/json');
      await FDB.put('decks', [Object.assign(deck, { cloudAt: Date.now() })]);
      invalidate(); cloudIndex = null;
      App().toast('Baralho na nuvem', `"${deck.name}" já pode ser baixado nos outros dispositivos.${skipped ? ` ${skipped} arquivo(s) grande(s) demais ficaram de fora.` : ''}`, { icon: 'cloud', color: '#5ef0ff', duration: 6000 });
    } catch (e) {
      console.error(e);
      App().toast('Não foi possível enviar o baralho', e.status === 503 ? 'A sincronização na nuvem não está configurada.' : 'Verifique a conexão e tente de novo.', { icon: 'x', color: '#ff7a8f', duration: 6000 });
    } finally {
      setTransfer(null);
      if (App().current() === 'flash' && !session) renderHome();
    }
  }

  async function downloadDeck(id) {
    if (transfer) return App().toast('Aguarde', 'Já há uma transferência em andamento.', { icon: 'cloud', color: '#ffc46b' });
    const set = (msg, p) => setTransfer({ deck: id, kind: 'down', msg, p });
    let name = id;
    try {
      set('Baixando a lista de cartas…', 0.01);
      const man = await (await deckApi('GET', { deck: id, file: 'manifest.json' })).json();
      name = man.deck.name;
      const total = man.cardParts + man.mediaParts;
      let done = 0;
      await FDB.clearDeck(id);
      await FDB.put('notetypes', man.notetypes);
      for (let i = 0; i < man.cardParts; i++) {
        let buf = new Uint8Array(await (await deckApi('GET', { deck: id, file: 'c' + i })).arrayBuffer());
        if (man.gz) buf = await gunzip(buf);
        await FDB.put('cards', JSON.parse(new TextDecoder().decode(buf)));
        set(`"${name}" · cartas ${i + 1}/${man.cardParts}`, ++done / total);
      }
      /* As cartas já podem ser estudadas; a mídia continua chegando. */
      await FDB.put('decks', [{ id, name, source: 'anki', count: man.deck.count, file: man.deck.file, importedAt: Date.now(), cloudAt: Date.now(), partial: man.mediaParts > 0 }]);
      invalidate();
      if (App().current() === 'flash' && !session) renderHome();
      for (let i = 0; i < man.mediaParts; i++) {
        const buf = await (await deckApi('GET', { deck: id, file: 'm' + i })).arrayBuffer();
        const items = man.media.filter(m => m.b === i).map(m => ({ key: `${id}/${m.n}`, deck: id, blob: new Blob([buf.slice(m.o, m.o + m.s)], { type: m.t || '' }) }));
        await FDB.putMedia(items);
        set(`"${name}" · áudios e imagens ${i + 1}/${man.mediaParts}`, ++done / total);
      }
      const d = (await FDB.all('decks')).find(x => x.id === id);
      if (d) { delete d.partial; await FDB.put('decks', [d]); }
      invalidate();
      if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
      App().toast('Baralho baixado', `"${name}" está pronto neste dispositivo.`, { icon: 'cloud', color: '#6dffb0', duration: 4500 });
    } catch (e) {
      console.error(e);
      App().toast('Download interrompido', 'Toque em "Baixar" de novo para continuar.', { icon: 'x', color: '#ff7a8f', duration: 6000 });
    } finally {
      setTransfer(null);
      App().refresh();
      if (App().current() === 'flash' && !session) renderHome();
    }
  }
  async function removeCloud(id) {
    try {
      await deckApi('DELETE', { deck: id });
      const d = (await FDB.all('decks')).find(x => x.id === id);
      if (d) { delete d.cloudAt; await FDB.put('decks', [d]); }
      invalidate(); cloudIndex = null;
      App().toast('Removido da nuvem', 'Continua salvo neste dispositivo.', { icon: 'cloud', color: '#ffc46b' });
    } catch (e) { App().toast('Não foi possível remover', 'Tente de novo.', { icon: 'x', color: '#ff7a8f' }); }
    App().closeModal();
    renderHome();
  }

  /* ---------- sessão de estudo ---------- */
  async function startStudy(id) {
    const d = (await decks()).find(x => x.id === id);
    if (!d) return;
    const list = await cardsOf(d);
    if (!d.source || d.source === 'anki') { if (!window.DOMPurify) await loadScript('assets/vendor/purify.min.js'); }
    const now = Date.now(), td0 = today();
    const learn = [], rev = [], neu = [];
    const c = countsFor(d, list);
    list.forEach(card => {
      if (card.susp) return;
      const s = sched(card);
      if (!s) neu.push(card);
      else if ((s[0] === 1 || s[0] === 3)) learn.push(card);
      else if (s[1] <= td0) rev.push(card);
    });
    rev.sort((a, b) => sched(a)[1] - sched(b)[1]);
    const bury = F().bury && F().bury.day === td0 ? new Set(F().bury.notes) : new Set();
    const notBuried = x => !bury.has(noteKey(x));
    session = { deck: d, learn, rev: rev.filter(notBuried).slice(0, REVIEW_LIMIT), neu: neu.filter(notBuried).slice(0, c.neu), done: 0, startedAt: now, card: null, side: 'q', grades: [0, 0, 0, 0, 0], seenNotes: new Set() };
    if (App().current() !== 'flash') App().go('flash'); else { window.scrollTo({ top: 0, behavior: 'instant' }); renderStudy(); }
  }
  /* Como no Anki: cartas "irmãs" (mesma nota) novas ou de revisão ficam para outro dia. */
  const noteKey = c => (c.builtin ? c.deck + ':' + c.en : c.id.replace(/:\d+$/, ''));
  function pickNext() {
    const now = Date.now();
    const s = session;
    const fresh = c => !s.seenNotes.has(noteKey(c));
    s.neu = s.neu.filter(fresh);
    s.rev = s.rev.filter(fresh);
    s.learn.sort((a, b) => sched(a)[1] - sched(b)[1]);
    if (s.learn.length && sched(s.learn[0])[1] <= now) return s.learn.shift();
    const takeNew = s.neu.length && (!s.rev.length || (s.done % 4 === 3));
    if (takeNew) return s.neu.shift();
    if (s.rev.length) return s.rev.shift();
    if (s.neu.length) return s.neu.shift();
    if (s.learn.length && sched(s.learn[0])[1] <= now + LEARN_AHEAD) return s.learn.shift();
    return null;
  }
  async function renderStudy() {
    if (!root || !session) return;
    const s = session;
    if (!s.card) s.card = pickNext();
    if (!s.card) return finishStudy();
    s.side = 'q';
    const left = { n: s.neu.length + (!sched(s.card) ? 1 : 0), l: s.learn.length + (sched(s.card) && sched(s.card)[0] !== 2 ? 1 : 0), r: s.rev.length + (sched(s.card) && sched(s.card)[0] === 2 ? 1 : 0) };
    root.innerHTML = `
      <div class="fc-study">
        <div class="fc-study-top">
          <button class="icon-btn" data-action="fc-exit" aria-label="Sair da sessão">${svg('x')}</button>
          <div class="fc-study-deck"><b>${esc(s.deck.name)}</b><span class="fc-counts"><span class="n">${left.n}</span><span class="l">${left.l}</span><span class="r">${left.r}</span></span></div>
          <button class="icon-btn" data-action="fc-replay" aria-label="Tocar áudio de novo (R)">${svg('volume')}</button>
        </div>
        <div class="fc-card-host" id="fcCard"></div>
        <div class="fc-answer" id="fcAnswer">
          <button class="btn btn-primary fc-show" data-action="fc-show">Mostrar resposta <kbd>Espaço</kbd></button>
        </div>
        <p class="fc-keys">Atalhos: <kbd>Espaço</kbd> mostrar/bom · <kbd>1</kbd>–<kbd>4</kbd> avaliar · <kbd>R</kbd> repetir áudio</p>
      </div>`;
    App().hydrate(root);
    const host = $('#fcCard', root);
    const card = s.card;
    s.side = 'painting';
    const html = await paint(host, card, s.deck, 'q');
    if (session !== s || s.card !== card) return;   // a sessão mudou enquanto a carta carregava
    s.frontHtml = html;
    s.side = 'q';
    bindCardEvents(host);
    const ti = host.shadowRoot.querySelector('[data-type-ans]');
    if (ti) {
      ti.focus();
      ti.addEventListener('keydown', e => {
        e.stopPropagation();                          // o atalho global não vê este Enter
        if (e.key === 'Enter' && !e.repeat) { e.preventDefault(); showAnswer(); }
      });
    }
    if (cfgOf(s.deck.id).auto) autoplay(host, 'q');
  }
  function bindCardEvents(host) {
    host.shadowRoot.addEventListener('click', e => {
      const b = e.target.closest && e.target.closest('button.snd');
      if (b) { e.preventDefault(); playSeq([b], session.deck); }
    });
  }
  function autoplay(host, side) {
    let btns = $$('button.snd', host.shadowRoot);
    if (side === 'a' && session.card && !session.card.builtin) {
      const frontSet = session.frontSounds || [];
      const remaining = frontSet.slice();
      btns = btns.filter(b => { const k = b.dataset.snd || b.dataset.tts; const i = remaining.indexOf(k); if (i >= 0) { remaining.splice(i, 1); return false; } return true; });
    }
    if (side === 'a' && session.card && session.card.builtin) btns = session.card.dir === 1 ? btns : [];
    if (side === 'q') session.frontSounds = btns.map(b => b.dataset.snd || b.dataset.tts);
    if (btns.length) playSeq(btns, session.deck);
  }
  async function showAnswer() {
    const s = session;
    if (!s || s.side !== 'q') return;
    s.side = 'painting';
    stopAudio();
    const card = s.card;
    const host = $('#fcCard', root);
    const typed = host.shadowRoot && host.shadowRoot.querySelector('[data-type-ans]');
    const typedVal = typed ? typed.value : null;
    await paint(host, card, s.deck, 'a', s.frontHtml);
    if (session !== s || s.card !== card) return;
    let typedOk = null;
    const cmp = host.shadowRoot.querySelector('.type-cmp');
    if (cmp) {
      /* compara sem diferenciar maiúsculas/espaços; partes repetidas separadas por vírgula contam uma vez */
      const norm = v => [...new Set(v.normalize('NFC').toLowerCase().split(',').map(x => x.trim().replace(/\s+/g, ' ')).filter(Boolean))].join(', ');
      const exp = cmp.dataset.expected || '';
      if (!exp) cmp.innerHTML = typedVal && typedVal.trim() ? `<span>${esc(typedVal)}</span>` : '';
      else if (typedVal && typedVal.trim()) {
        typedOk = norm(typedVal) === norm(exp);
        cmp.innerHTML = `<div class="type-verdict ${typedOk ? 'ok' : 'bad'}">${typedOk ? '✓ Você acertou' : '✗ Não foi dessa vez'}</div><span class="${typedOk ? 'ok' : 'bad'}">${esc(typedVal)}</span>${typedOk ? '' : `<br>↓<br><span class="ok">${esc(exp)}</span>`}`;
      } else cmp.innerHTML = `<span class="ok">${esc(exp)}</span>`;
    }
    const st = sched(s.card);
    const labels = [1, 2, 3, 4].map(g => previewLabel(st, g));
    $('#fcAnswer', root).innerHTML = `
      <div class="fc-grades">
        <button class="fc-grade g1" data-action="fc-grade" data-g="1"><b>Errei</b><small>${labels[0]}</small></button>
        <button class="fc-grade g2" data-action="fc-grade" data-g="2"><b>Difícil</b><small>${labels[1]}</small></button>
        <button class="fc-grade g3" data-action="fc-grade" data-g="3"><b>Bom</b><small>${labels[2]}</small></button>
        <button class="fc-grade g4" data-action="fc-grade" data-g="4"><b>Fácil</b><small>${labels[3]}</small></button>
      </div>`;
    /* Com resposta digitada, sugere a avaliação (Errei ou Bom); a escolha continua sendo sua. */
    if (typedOk !== null) { const sug = $(`.fc-grade.g${typedOk ? 3 : 1}`, root); if (sug) sug.classList.add('suggest'); }
    s.side = 'a';
    if (cfgOf(s.deck.id).auto) autoplay(host, 'a');
  }
  function grade(g) {
    const s = session;
    if (!s || s.side !== 'a' || !s.card) return;
    const f = F();
    const prev = sched(s.card);
    const next = nextState(prev, g);
    f.c[s.card.id] = next;
    if (!prev) f.nd.by[s.deck.id] = (f.nd.by[s.deck.id] || 0) + 1;
    const day = App().iso();
    f.log[day] = (f.log[day] || 0) + 1;
    f.total++;
    if (f.log[day] % 10 === 1) App().logActivity();
    App().award('card', 1);
    s.grades[g]++;
    s.done++;
    const nk = noteKey(s.card);
    s.seenNotes.add(nk);
    if (!f.bury || f.bury.day !== today()) f.bury = { day: today(), notes: [] };
    if (!f.bury.notes.includes(nk)) f.bury.notes.push(nk);
    if (next[0] === 1 || next[0] === 3) s.learn.push(s.card);
    s.card = null;
    stopAudio();
    App().persist();
    renderStudy();
  }
  function finishStudy() {
    const s = session;
    session = null;
    stopAudio();
    revokeUrls();
    const mins = Math.max(1, Math.round((Date.now() - s.startedAt) / MIN));
    const right = s.grades[2] + s.grades[3] + s.grades[4];
    App().refresh();
    App().flushSync();
    if (!root) return;
    root.innerHTML = `
      <div class="fc-done">
        <div class="fc-done-ic">${svg('check')}</div>
        <h2>Sessão concluída</h2>
        <p>${s.done ? `${s.done} cartas em ${mins} min · ${Math.round(right / s.done * 100)}% de acertos` : 'Nada para revisar neste baralho agora.'}</p>
        <p class="fc-done-sub">As próximas revisões já estão agendadas. Volte amanhã para manter a sequência.</p>
        <button class="btn btn-primary" data-action="fc-home">${svg('arrowR')}Voltar aos baralhos</button>
      </div>`;
    App().hydrate(root);
    if (s.done && window.FX) window.FX.celebrate(1);
  }
  function exitStudy() {
    if (!session) return renderHome();
    const done = session.done;
    session = null;
    stopAudio();
    revokeUrls();
    App().refresh();
    App().flushSync();
    if (done) App().toast('Progresso salvo', `${done} cartas revisadas.`, { icon: 'check', color: '#6dffb0' });
    renderHome();
  }

  function onKey(e) {
    if (!session || !root || !root.isConnected || App().current() !== 'flash') return;
    const t = e.composedPath ? e.composedPath()[0] : e.target;
    if (t && /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName)) return;
    if (e.repeat) return;
    if (document.querySelector('#modal:not([hidden]), #palette:not([hidden])')) return;
    if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); if (session.side === 'q') showAnswer(); else grade(3); }
    else if (/^[1-4]$/.test(e.key) && session.side === 'a') { e.preventDefault(); grade(+e.key); }
    else if (e.key === 'r' || e.key === 'R') { e.preventDefault(); const h = $('#fcCard', root); if (h && h.shadowRoot) playSeq($$('button.snd', h.shadowRoot), session.deck); }
    else if (e.key === 'Escape') { e.preventDefault(); exitStudy(); }
  }
  document.addEventListener('keydown', onKey);

  /* ---------- resumo para a missão do dia ---------- */
  async function summary() {
    const list = await decks();
    let due = 0, neu = 0, any = false;
    for (const d of list) {
      if (d.source === 'notes' && !(await cardsOf(d)).length) continue;
      if (d.source === 'builtin' && !Object.keys(F().c).some(k => k.startsWith(d.id + ':')) && !F().cfg[d.id]) continue;
      any = true;
      try { const c = countsFor(d, await cardsOf(d)); due += c.rev + c.learn; neu += c.neu; } catch (e) { /* ok */ }
    }
    return { due, neu, any, today: F().log[App().iso()] || 0 };
  }

  const actions = {
    'fc-study': el => startStudy(el.dataset.deck),
    'fc-settings': el => settings(el.dataset.deck),
    'fc-save-settings': el => saveSettings(el.dataset.deck),
    'fc-delete': el => removeDeck(el.dataset.deck),
    'fc-show': () => showAnswer(),
    'fc-grade': el => grade(+el.dataset.g),
    'fc-exit': () => exitStudy(),
    'fc-home': () => renderHome(),
    'fc-upload': el => { App().closeModal(); uploadDeck(el.dataset.deck); renderHome(); },
    'fc-download': el => downloadDeck(el.dataset.deck),
    'fc-uncloud': el => removeCloud(el.dataset.deck),
    'fc-replay': () => { const h = $('#fcCard', root); if (h && h.shadowRoot && session) playSeq($$('button.snd', h.shadowRoot), session.deck); }
  };

  window.CareerFlash = { open, invalidate, reload: () => { if (!session) renderHome(); }, actions, summary, reviewsTotal: () => (App().state().flash || {}).total || 0, _nextState: nextState, _renderTemplate: renderTemplate };
})();
