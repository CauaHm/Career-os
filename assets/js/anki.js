/* Career OS — importador do Anki.
   Lê .apkg / .colpkg (formato atual "anki21b" comprimido com zstd e os formatos antigos
   "anki21"/"anki2") e exportações em texto (.txt/.csv/.tsv). Guarda cartas, tipos de nota
   e mídia (áudio/imagens) no IndexedDB do navegador. O progresso fica no estado do app.
   Carregado sob demanda pela aba Flashcards, junto com JSZip, sql.js e fzstd (assets/vendor). */
(function () {
  'use strict';

  const ZSTD_MAGIC = [0x28, 0xb5, 0x2f, 0xfd];
  const isZstd = u8 => u8 && u8.length > 4 && ZSTD_MAGIC.every((b, i) => u8[i] === b);
  const unzstd = u8 => (isZstd(u8) ? window.fzstd.decompress(u8) : u8);
  const MIME = { mp3: 'audio/mpeg', ogg: 'audio/ogg', oga: 'audio/ogg', opus: 'audio/ogg', wav: 'audio/wav', m4a: 'audio/mp4', aac: 'audio/aac', webm: 'audio/webm', flac: 'audio/flac', spx: 'audio/ogg',
    png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', webp: 'image/webp', svg: 'image/svg+xml', bmp: 'image/bmp', avif: 'image/avif', mp4: 'video/mp4' };
  const mimeOf = name => MIME[(name.split('.').pop() || '').toLowerCase()] || 'application/octet-stream';

  /* ---------- protobuf mínimo (só o que o Anki usa aqui) ---------- */
  function pbRead(u8) {
    const out = {};
    let i = 0;
    const varint = () => { let r = 0, s = 0, b; do { b = u8[i++]; r += (b & 0x7f) * 2 ** s; s += 7; } while (b & 0x80 && i < u8.length); return r; };
    while (i < u8.length) {
      const key = varint(), f = Math.floor(key / 8), w = key & 7;
      let v;
      if (w === 0) v = varint();
      else if (w === 2) { const len = varint(); v = u8.subarray(i, i + len); i += len; }
      else if (w === 1) { i += 8; continue; }
      else if (w === 5) { i += 4; continue; }
      else break;
      (out[f] = out[f] || []).push(v);
    }
    return out;
  }
  const td = new TextDecoder();
  const pbStr = (m, f) => (m[f] && m[f][0] instanceof Uint8Array ? td.decode(m[f][0]) : '');
  const pbNum = (m, f) => (m[f] && typeof m[f][0] === 'number' ? m[f][0] : 0);

  /* ---------- utilidades ---------- */
  const slug = s => 'a:' + String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60).replace(/^$/, 'deck');
  let sqlPromise = null;
  function sqlJs() {
    if (!sqlPromise) sqlPromise = window.initSqlJs({ locateFile: f => 'assets/vendor/' + f });
    return sqlPromise;
  }
  function rows(db, sql) {
    const res = db.exec(sql);
    if (!res.length) return [];
    const { columns, values } = res[0];
    return values.map(v => Object.fromEntries(columns.map((c, k) => [c, v[k]])));
  }
  const hasTable = (db, name) => rows(db, `SELECT name FROM sqlite_master WHERE type='table' AND name='${name}'`).length > 0;

  /* ---------- leitura da coleção ---------- */
  function readCollection(db) {
    const col = rows(db, 'SELECT crt, ver, models, decks FROM col')[0] || {};
    const crt = Number(col.crt) || 0;
    const models = {}, decks = {};
    if (hasTable(db, 'notetypes')) {
      rows(db, 'SELECT id, name, config FROM notetypes').forEach(r => {
        const cfg = pbRead(r.config || new Uint8Array());
        models[r.id] = { id: String(r.id), name: r.name, kind: pbNum(cfg, 1), css: pbStr(cfg, 3), fields: [], tmpls: [] };
      });
      rows(db, 'SELECT ntid, ord, name FROM fields ORDER BY ntid, ord').forEach(r => { if (models[r.ntid]) models[r.ntid].fields[r.ord] = r.name; });
      rows(db, 'SELECT ntid, ord, name, config FROM templates ORDER BY ntid, ord').forEach(r => {
        const cfg = pbRead(r.config || new Uint8Array());
        if (models[r.ntid]) models[r.ntid].tmpls.push({ ord: r.ord, name: r.name, q: pbStr(cfg, 1), a: pbStr(cfg, 2) });
      });
      rows(db, 'SELECT id, name FROM decks').forEach(r => { decks[r.id] = String(r.name).split('\x1f').join('::'); });
    }
    if (!Object.keys(models).length && col.models) {
      Object.values(JSON.parse(col.models)).forEach(m => {
        models[m.id] = { id: String(m.id), name: m.name, kind: m.type === 1 ? 1 : 0, css: m.css || '',
          fields: (m.flds || []).sort((a, b) => a.ord - b.ord).map(f => f.name),
          tmpls: (m.tmpls || []).sort((a, b) => a.ord - b.ord).map(t => ({ ord: t.ord, name: t.name, q: t.qfmt || '', a: t.afmt || '' })) };
      });
    }
    if (!Object.keys(decks).length && col.decks) Object.values(JSON.parse(col.decks)).forEach(d => { decks[d.id] = d.name; });
    const notes = {};
    rows(db, 'SELECT id, guid, mid, flds, tags FROM notes').forEach(n => { notes[n.id] = n; });
    const cards = rows(db, 'SELECT id, nid, did, odid, ord, type, queue, due, odue, ivl, factor, reps, lapses FROM cards ORDER BY due, id');
    return { crt, models, decks, notes, cards };
  }

  /* Data (dias desde 1970, com virada às 4h locais) — igual ao app. */
  const dayOf = ms => Math.floor((ms - new Date(ms).getTimezoneOffset() * 60000 - 4 * 3600000) / 86400000);

  function buildRecords(c, fileName) {
    const today = dayOf(Date.now());
    const crtDay = c.crt ? dayOf(c.crt * 1000 + 12 * 3600000) : today;
    const decks = new Map(), notetypes = new Map(), cards = [];
    let skipped = 0;
    c.cards.forEach(cd => {
      const n = c.notes[cd.nid];
      const m = n && c.models[n.mid];
      if (!n || !m) { skipped++; return; }
      const full = c.decks[cd.odid || cd.did] || c.decks[cd.did] || fileName;
      const parts = full.split('::');
      if ((parts[0] === 'Default' || !parts[0]) && fileName) parts[0] = fileName;
      const top = parts[0];
      const deckId = slug(top);
      if (!decks.has(deckId)) decks.set(deckId, { id: deckId, name: top, source: 'anki', count: 0, file: fileName, importedAt: Date.now() });
      decks.get(deckId).count++;
      const ntKey = deckId + '|' + m.id;
      if (!notetypes.has(ntKey)) notetypes.set(ntKey, { id: ntKey, deck: deckId, name: m.name, kind: m.kind, css: m.css, fields: m.fields, tmpls: m.tmpls });
      let init = null;
      const type = cd.type, queue = cd.queue;
      const ef = cd.factor || 2500;
      if (type === 2 || type === 3) {
        const due = cd.odue && cd.odid ? cd.odue : cd.due;
        init = type === 2 && queue !== 1 && queue !== 3 ? [2, crtDay + Number(due), Math.max(1, cd.ivl), ef, cd.reps, cd.lapses, 0] : [3, Date.now(), Math.max(1, cd.ivl), ef, cd.reps, cd.lapses, 0];
      } else if (type === 1) init = [1, Date.now(), 0, ef, cd.reps, cd.lapses, 0];
      cards.push({
        id: `a:${n.guid}:${cd.ord}`, deck: deckId, nt: ntKey, ord: cd.ord,
        f: String(n.flds).split('\x1f'), tags: String(n.tags || '').trim(), sub: parts.slice(1).join('::'),
        pos: type === 0 ? Number(cd.due) : 0, susp: queue === -1, init
      });
    });
    return { decks: [...decks.values()], notetypes: [...notetypes.values()], cards, skipped };
  }

  /* ---------- mídia ---------- */
  async function readMediaMap(zip) {
    const f = zip.file('media');
    if (!f) return {};
    const raw = await f.async('uint8array');
    if (isZstd(raw)) {
      const pb = pbRead(window.fzstd.decompress(raw));
      const map = {};
      (pb[1] || []).forEach((entry, idx) => {
        const e = pbRead(entry);
        const name = pbStr(e, 1);
        const legacy = e[255] ? e[255][0] : null;
        if (name) map[legacy != null ? String(legacy) : String(idx)] = name;
      });
      return map;
    }
    try { return JSON.parse(td.decode(raw)) || {}; } catch (e) { return {}; }
  }

  /* ---------- texto (.txt/.csv/.tsv exportado do Anki) ---------- */
  function parseText(text, fileName) {
    let sep = '\t', html = true;
    const lines = text.replace(/\r/g, '').split('\n');
    const body = [];
    lines.forEach(l => {
      const meta = l.match(/^#(\w+):(.*)$/);
      if (meta) {
        if (meta[1] === 'separator') sep = { tab: '\t', comma: ',', semicolon: ';', pipe: '|', space: ' ' }[meta[2].trim().toLowerCase()] || meta[2];
        if (meta[1] === 'html') html = meta[2].trim() === 'true';
        return;
      }
      if (l.trim()) body.push(l);
    });
    if (!/\t/.test(body[0] || '') && sep === '\t') sep = /;/.test(body[0] || '') ? ';' : ',';
    const split = line => {
      const out = []; let cur = '', q = false;
      for (let i = 0; i < line.length; i++) {
        const ch = line[i];
        if (q) { if (ch === '"' && line[i + 1] === '"') { cur += '"'; i++; } else if (ch === '"') q = false; else cur += ch; }
        else if (ch === '"' && !cur) q = true;
        else if (ch === sep) { out.push(cur); cur = ''; }
        else cur += ch;
      }
      out.push(cur);
      return out;
    };
    const name = fileName.replace(/\.[^.]+$/, '');
    const deckId = slug(name);
    const ntKey = deckId + '|text';
    const escH = s => s.replace(/[&<>]/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[ch]));
    const cards = body.map(split).filter(r => r.length >= 2 && r[0].trim()).map((r, i) => ({
      id: `${deckId}:t:${hashStr(r[0] + '\u0001' + r[1])}`, deck: deckId, nt: ntKey, ord: 0,
      f: [html ? r[0] : escH(r[0]), html ? r[1] : escH(r[1])], tags: '', sub: '', pos: i, susp: false, init: null
    }));
    return {
      decks: [{ id: deckId, name, source: 'anki', count: cards.length, file: fileName, importedAt: Date.now() }],
      notetypes: [{ id: ntKey, deck: deckId, name: 'Texto', kind: 0, css: '', fields: ['Front', 'Back'], tmpls: [{ ord: 0, name: 'Card 1', q: '{{Front}}', a: '{{FrontSide}}<hr id=answer>{{Back}}' }] }],
      cards, skipped: 0, media: 0
    };
  }
  function hashStr(s) {
    let h1 = 0x811c9dc5, h2 = 0x1000193;
    for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); h1 = Math.imul(h1 ^ c, 16777619); h2 = Math.imul(h2 + c, 2654435761); }
    return (h1 >>> 0).toString(36) + (h2 >>> 0).toString(36);
  }

  /* ---------- importação ---------- */
  async function importFile(file, progress = () => {}) {
    const FDB = window.CareerFlashDB;
    const name = file.name.replace(/\.(apkg|colpkg|txt|csv|tsv)$/i, '');
    if (/\.(txt|csv|tsv)$/i.test(file.name)) {
      progress('Lendo arquivo de texto…', 0.2);
      const rec = parseText(await file.text(), file.name);
      if (!rec.cards.length) throw new Error('Nenhuma carta encontrada no arquivo.');
      await save(FDB, rec, [], progress);
      return { decks: rec.decks, cards: rec.cards.length, media: 0, skipped: 0 };
    }

    progress('Abrindo o pacote…', 0.03);
    const zip = await window.JSZip.loadAsync(file);
    const pick = ['collection.anki21b', 'collection.anki21', 'collection.anki2'].find(n => zip.file(n));
    if (!pick) throw new Error('Este arquivo não parece um pacote do Anki (.apkg/.colpkg).');
    progress('Lendo a coleção…', 0.08);
    let bytes = await zip.file(pick).async('uint8array');
    bytes = unzstd(bytes);
    const SQL = await sqlJs();
    let db = new SQL.Database(bytes);
    if (rows(db, "SELECT name FROM sqlite_master WHERE sql LIKE '%unicase%'").length) {
      /* O Anki usa uma collation própria ("unicase"); trocamos por "nocase" para o SQLite comum conseguir ler. */
      db.exec("PRAGMA writable_schema=ON; UPDATE sqlite_master SET sql=replace(sql,'COLLATE unicase','COLLATE nocase') WHERE sql LIKE '%unicase%'; PRAGMA writable_schema=OFF;");
      const fixed = db.export();
      db.close();
      db = new SQL.Database(fixed);
    }
    const coll = readCollection(db);
    db.close();
    const rec = buildRecords(coll, name);
    if (!rec.cards.length) throw new Error('O pacote não tem cartas. Se veio de um Anki muito antigo, exporte de novo marcando "Compatível com versões antigas".');

    progress('Preparando mídia…', 0.15);
    const mediaMap = await readMediaMap(zip);
    const entries = Object.entries(mediaMap).filter(([k]) => zip.file(k));
    await save(FDB, rec, [], progress);
    const deckIds = rec.decks.map(d => d.id);
    /* A mídia do pacote vale para todos os baralhos dele; com 1 baralho (o caso comum) fica nele. */
    const owner = deckIds[0];
    let done = 0, batch = [];
    for (const [k, fname] of entries) {
      const u8 = unzstd(await zip.file(k).async('uint8array'));
      batch.push({ key: `${owner}/${fname}`, deck: owner, blob: new Blob([u8], { type: mimeOf(fname) }) });
      done++;
      if (batch.length >= 40 || done === entries.length) {
        await FDB.putMedia(batch);
        batch = [];
        progress(`Salvando mídia… ${done}/${entries.length}`, 0.3 + 0.7 * (done / entries.length));
      }
    }
    if (deckIds.length > 1) await FDB.linkMedia(deckIds.slice(1), owner);
    progress('Pronto', 1);
    return { decks: rec.decks, cards: rec.cards.length, media: entries.length, skipped: rec.skipped };
  }

  async function save(FDB, rec, _media, progress) {
    progress('Salvando cartas…', 0.2);
    for (const d of rec.decks) await FDB.clearDeck(d.id, { keepMedia: false });
    await FDB.put('decks', rec.decks);
    await FDB.put('notetypes', rec.notetypes);
    for (let i = 0; i < rec.cards.length; i += 500) {
      await FDB.put('cards', rec.cards.slice(i, i + 500));
      progress(`Salvando cartas… ${Math.min(i + 500, rec.cards.length)}/${rec.cards.length}`, 0.2 + 0.1 * (i / rec.cards.length));
    }
  }

  window.CareerAnki = { importFile, _pbRead: pbRead };
})();
