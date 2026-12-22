/* Career OS — editor de blocos das notas (TipTap em assets/vendor/editor, ver tools/bundle).
   Carregado sob demanda por notes.js. CareerEditor.create(el, opções) → instância do TipTap.
   Blocos próprios: link entre notas, desenho, imagem e caixa de destaque. */
(function () {
  'use strict';
  const T = window.TT;
  const N = () => window.CareerNotes;
  const svg = n => window.CareerApp.svg(n);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const norm = s => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

  /* ---------------- blocos próprios ---------------- */
  const WikiLink = T.Node.create({
    name: 'wikilink', group: 'inline', inline: true, atom: true,
    addAttributes: () => ({ id: { default: '' }, label: { default: '' } }),
    parseHTML: () => [{ tag: 'a[data-wikilink]', priority: 100, getAttrs: el => ({ id: el.getAttribute('data-wikilink'), label: el.textContent }) }],
    renderHTML: ({ node }) => ['a', { 'data-wikilink': node.attrs.id, class: 'nt-link' }, node.attrs.label],
    renderText: ({ node }) => node.attrs.label,
    renderMarkdown: node => `[[${N().titleOf(node.attrs.id) || node.attrs.label}]]`,
    addNodeView: () => ({ node }) => {
      const a = document.createElement('a');
      const title = N().titleOf(node.attrs.id);
      a.className = 'nt-link' + (title == null ? ' gone' : '');
      a.textContent = title == null ? node.attrs.label : title || 'Sem título';
      a.href = N().hrefOf(node.attrs.id);
      a.onclick = e => { e.preventDefault(); if (title != null) location.hash = a.getAttribute('href'); };
      return { dom: a };
    }
  });

  function figure(node, getPos, editor, label, onOpen) {
    const dom = document.createElement('figure');
    dom.className = 'nt-figure ' + node.type.name;
    dom.contentEditable = 'false';
    dom.innerHTML = `<div class="nt-fig-body"><span class="nt-fig-empty">${svg('pen')}${label}</span></div><button class="nt-fig-del icon-btn" type="button" aria-label="Remover">${svg('x')}</button>`;
    const body = dom.firstChild;
    let shown = '';
    const show = async attrs => {
      const key = attrs.id + ':' + (attrs.v || 0);
      if (shown === key) return;
      shown = key;
      const url = await N().assetUrl(attrs.id, attrs.v);
      if (shown !== key) return;
      if (url) { const img = new Image(); img.alt = node.type.name === 'sketch' ? 'Desenho' : 'Imagem'; img.src = url; body.replaceChildren(img); }
      else if (attrs.v) body.innerHTML = `<span class="nt-fig-empty">${svg('cloud')}${navigator.onLine ? 'Não foi possível carregar' : 'Disponível quando houver conexão'}</span>`;
    };
    show(node.attrs);
    if (onOpen) { body.classList.add('can'); body.tabIndex = 0; body.setAttribute('role', 'button'); body.setAttribute('aria-label', 'Abrir desenho'); const go = () => onOpen(getPos); body.onclick = go; body.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); go(); } }; }
    dom.lastChild.onclick = () => { const pos = getPos(); editor.chain().focus().deleteRange({ from: pos, to: pos + 1 }).run(); };
    return { dom, stopEvent: e => dom.contains(e.target) && !/^drag/.test(e.type), ignoreMutation: () => true, update: n => { if (n.type.name !== node.type.name || n.attrs.id !== node.attrs.id) return false; show(n.attrs); return true; } };
  }
  const attrsIdV = () => ({
    id: { default: '', parseHTML: el => el.getAttribute('data-id'), renderHTML: a => ({ 'data-id': a.id }) },
    v: { default: 0, parseHTML: el => +el.getAttribute('data-v') || 0, renderHTML: a => ({ 'data-v': a.v }) }
  });
  const Sketch = T.Node.create({
    name: 'sketch', group: 'block', atom: true, draggable: true, addAttributes: attrsIdV,
    parseHTML: () => [{ tag: 'div[data-sketch]' }],
    renderHTML: ({ HTMLAttributes }) => ['div', T.mergeAttributes(HTMLAttributes, { 'data-sketch': '' })],
    renderMarkdown: node => `![desenho](anexos/${node.attrs.id}.svg)`,
    addNodeView: () => ({ node, getPos, editor }) => figure(node, getPos, editor, 'Toque para desenhar', () => openSketch(editor, node.attrs.id))
  });
  function openSketch(editor, id) {
    N().openDraw(id, v => {
      if (editor.isDestroyed) return;
      editor.state.doc.descendants((n, pos) => {
        if (n.type.name === 'sketch' && n.attrs.id === id) editor.view.dispatch(editor.state.tr.setNodeMarkup(pos, null, { id, v }));
      });
    });
  }
  const Pic = T.Node.create({
    name: 'pic', group: 'block', atom: true, draggable: true, addAttributes: attrsIdV,
    parseHTML: () => [{ tag: 'div[data-pic]' }],
    renderHTML: ({ HTMLAttributes }) => ['div', T.mergeAttributes(HTMLAttributes, { 'data-pic': '' })],
    renderMarkdown: node => `![imagem](anexos/${node.attrs.id}.webp)`,
    addNodeView: () => ({ node, getPos, editor }) => figure(node, getPos, editor, 'Carregando imagem…')
  });

  const TONES = [['info', 'bookOpen', 'Conceito'], ['tip', 'sparkle', 'Dica'], ['warn', 'flag', 'Atenção'], ['ask', 'compass', 'Dúvida']];
  const Callout = T.Node.create({
    name: 'callout', group: 'block', content: 'block+', defining: true,
    addAttributes: () => ({ tone: { default: 'info', parseHTML: el => el.getAttribute('data-callout'), renderHTML: a => ({ 'data-callout': a.tone }) } }),
    parseHTML: () => [{ tag: 'div[data-callout]' }],
    renderHTML: ({ HTMLAttributes }) => ['div', T.mergeAttributes(HTMLAttributes, { class: 'nt-callout' }), 0],
    renderMarkdown: (node, h) => `[!${node.attrs.tone}]\n${h.renderChildren(node.content || [], '\n\n')}`.split('\n').map(l => '> ' + l).join('\n'),
    addNodeView: () => ({ node, getPos, editor }) => {
      const dom = document.createElement('div'), btn = document.createElement('button'), contentDOM = document.createElement('div');
      btn.type = 'button'; btn.contentEditable = 'false'; contentDOM.className = 'nt-callout-body';
      const paint = n => { const i = Math.max(0, TONES.findIndex(t => t[0] === n.attrs.tone)); dom.className = 'nt-callout ' + TONES[i][0]; btn.innerHTML = svg(TONES[i][1]); btn.title = `${TONES[i][2]} (toque para mudar)`; btn.setAttribute('aria-label', btn.title); btn.onclick = () => editor.view.dispatch(editor.state.tr.setNodeMarkup(getPos(), null, { tone: TONES[(i + 1) % TONES.length][0] })); };
      paint(node); dom.append(btn, contentDOM);
      return { dom, contentDOM, ignoreMutation: m => !contentDOM.contains(m.target), update: n => { if (n.type.name !== 'callout') return false; paint(n); return true; } };
    }
  });

  /* Realça "pergunta :: resposta" e #etiquetas enquanto se escreve. */
  const Marks = T.Extension.create({
    name: 'studyMarks',
    addProseMirrorPlugins() {
      const build = doc => {
        const out = [];
        doc.descendants((n, pos) => {
          if (n.type.name === 'codeBlock') return false;
          if (n.isTextblock) {
            const text = n.textBetween(0, n.content.size, null, '\ufffc'), i = text.indexOf(' :: ');
            if (i > 0 && text.slice(i + 4).trim()) { out.push(T.Decoration.node(pos, pos + n.nodeSize, { class: 'nt-qa' })); out.push(T.Decoration.inline(pos + 1 + i + 1, pos + 1 + i + 3, { class: 'nt-qa-sep' })); }
            for (const m of text.matchAll(/(^|\s)(#[\p{L}\d][\p{L}\d_/-]*)/gu)) { const a = pos + 1 + m.index + m[1].length; out.push(T.Decoration.inline(a, a + m[2].length, { class: 'nt-tag' })); }
          }
          return true;
        });
        return T.DecorationSet.create(doc, out);
      };
      return [new T.Plugin({ key: new T.PluginKey('studyMarks'), state: { init: (_, s) => build(s.doc), apply: (tr, old) => (tr.docChanged ? build(tr.doc) : old) }, props: { decorations(s) { return this.getState(s); } } })];
    }
  });

  /* ---------------- menus "/" e "[[" ---------------- */
  function popup(render) {
    let el = null, items = [], idx = 0, cur = null;
    const draw = () => {
      if (!el) return;
      el.innerHTML = items.length ? items.map((it, i) => `<button type="button" role="option" aria-selected="${i === idx}" class="${i === idx ? 'on' : ''}" data-i="${i}">${render(it)}</button>`).join('') : '<p>Nada encontrado</p>';
      const on = el.querySelector('.on'); if (on) on.scrollIntoView({ block: 'nearest' });
    };
    const place = () => {
      const r = cur && cur.clientRect && cur.clientRect(); if (!r || !el) return;
      const h = Math.min(el.scrollHeight, 320), below = innerHeight - r.bottom - 12;
      el.style.left = Math.max(10, Math.min(r.left, innerWidth - el.offsetWidth - 10)) + 'px';
      el.style.top = (below > h || below > r.top ? r.bottom + 8 : Math.max(10, r.top - h - 8)) + 'px';
    };
    const close = () => { if (el) el.remove(); el = null; };
    return () => ({
      onStart: p => {
        close(); cur = p; items = p.items; idx = 0;
        el = document.createElement('div'); el.className = 'nt-pop'; el.setAttribute('role', 'listbox');
        el.addEventListener('pointerdown', e => e.preventDefault());
        el.addEventListener('click', e => { const b = e.target.closest('[data-i]'); if (b) cur.command(items[+b.dataset.i]); });
        document.body.appendChild(el); draw(); place();
      },
      onUpdate: p => { cur = p; items = p.items; idx = Math.min(idx, Math.max(0, items.length - 1)); draw(); place(); },
      onKeyDown: ({ event: e }) => {
        if (e.key === 'Escape') { close(); return true; }
        if (!el || !items.length) return false;
        if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { idx = (idx + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length; draw(); return true; }
        if (e.key === 'Enter' || e.key === 'Tab') { cur.command(items[idx]); return true; }
        return false;
      },
      onExit: close
    });
  }

  const BLOCKS = [
    ['Texto', 'Parágrafo comum', 'pen', 'paragrafo', c => c.setParagraph()],
    ['Título 1', 'Seção grande', 'h1', 'h1 heading', c => c.setHeading({ level: 1 })],
    ['Título 2', 'Seção média', 'h2', 'h2 heading', c => c.setHeading({ level: 2 })],
    ['Título 3', 'Seção pequena', 'h3', 'h3 heading', c => c.setHeading({ level: 3 })],
    ['Lista', 'Com marcadores', 'list', 'bullet', c => c.toggleBulletList()],
    ['Lista numerada', '1, 2, 3', 'listnum', 'ordenada', c => c.toggleOrderedList()],
    ['Tarefas', 'Com caixas de marcar', 'check', 'todo checklist', c => c.toggleTaskList()],
    ['Flashcard', 'Pergunta :: resposta', 'layers', 'card anki revisao', (c, ed) => { setTimeout(() => N().newCard(ed)); return c; }],
    ['Desenho', 'Esboço à mão livre', 'brush', 'sketch excalidraw rascunho', (c, ed) => { const id = N().newId('d'); setTimeout(() => openSketch(ed, id)); return c.insertContent([{ type: 'sketch', attrs: { id, v: 0 } }, { type: 'paragraph' }]); }],
    ['Imagem', 'Do aparelho (ou cole)', 'image', 'foto', (c, ed) => { setTimeout(() => pickImage(ed)); return c; }],
    ['Destaque', 'Conceito, dica, atenção', 'flag', 'callout caixa', c => c.insertContent({ type: 'callout', content: [{ type: 'paragraph' }] })],
    ['Seção recolhível', 'Esconde a resposta', 'chevron', 'toggle detalhes', c => c.setDetails()],
    ['Citação', 'Trecho de outra pessoa', 'quote', 'quote', c => c.toggleBlockquote()],
    ['Código', 'Bloco com cores', 'code', 'code rust', c => c.toggleCodeBlock()],
    ['Fórmula', 'LaTeX', 'sigma', 'matematica katex equacao', (c, ed) => { setTimeout(() => askMath(ed)); return c; }],
    ['Tabela', '3 colunas', 'layout', 'table', c => c.insertTable({ rows: 3, cols: 3, withHeaderRow: true })],
    ['Link para nota', 'Ou digite [[', 'link', 'wiki', c => c.insertContent('[[')],
    ['Subpágina', 'Nova nota dentro desta', 'book', 'page pagina', (c, ed) => { setTimeout(() => N().subPage(ed)); return c; }],
    ['Divisor', 'Linha horizontal', 'minus', 'hr', c => c.setHorizontalRule()]
  ].map(([label, hint, icon, keys, run]) => ({ label, hint, icon, keys, run }));

  const Slash = T.Extension.create({
    name: 'slash',
    addProseMirrorPlugins() {
      return [T.Suggestion({
        editor: this.editor, char: '/', pluginKey: new T.PluginKey('slash'), allowSpaces: false,
        allow: ({ editor }) => !editor.isActive('codeBlock'),
        items: ({ query }) => BLOCKS.filter(b => norm(b.label + ' ' + b.keys).includes(norm(query))),
        command: ({ editor, range, props }) => { props.run(editor.chain().focus().deleteRange(range), editor).run(); },
        render: popup(b => `${svg(b.icon)}<span><b>${b.label}</b><small>${b.hint}</small></span>`)
      })];
    }
  });
  const LinkMenu = T.Extension.create({
    name: 'linkMenu',
    addProseMirrorPlugins() {
      return [T.Suggestion({
        editor: this.editor, char: '[[', pluginKey: new T.PluginKey('wikimenu'), allowSpaces: true, allowedPrefixes: null,
        items: ({ query }) => N().linkTargets(query),
        command: ({ editor, range, props }) => {
          const id = props.create ? N().createQuiet(props.create) : props.id;
          editor.chain().focus().insertContentAt(range, [{ type: 'wikilink', attrs: { id, label: props.create || props.title } }, { type: 'text', text: ' ' }]).run();
        },
        render: popup(it => it.create ? `${svg('plus')}<span><b>Criar “${esc(it.create)}”</b></span>` : `<i class="nt-ico">${esc(it.icon || '') || svg(it.id.startsWith('learn/') ? 'map' : 'book')}</i><span><b>${esc(it.title || 'Sem título')}</b>${it.hint ? `<small>${esc(it.hint)}</small>` : ''}</span>`)
      })];
    }
  });

  function askMath(ed, old, save) {
    window.CareerApp.openModal(`<h2 class="modal-title" id="modalTitle">Fórmula</h2><p class="modal-lede">Escreva em LaTeX, por exemplo <code>\\frac{a}{b}</code> ou <code>O(n \\log n)</code>.</p><form id="mathForm"><textarea class="sync-input nt-math-in" id="mathIn" rows="3" data-autofocus aria-label="Fórmula em LaTeX">${esc(old || '')}</textarea><div class="modal-actions"><button type="button" class="btn btn-ghost" data-action="close-modal">Cancelar</button><button class="btn btn-primary">Inserir</button></div></form>`);
    document.getElementById('mathForm').onsubmit = e => {
      e.preventDefault();
      const latex = document.getElementById('mathIn').value.trim();
      window.CareerApp.closeModal();
      if (!latex) return;
      if (save) save(latex); else ed.chain().focus().insertContent([{ type: 'blockMath', attrs: { latex } }, { type: 'paragraph' }]).run();
    };
  }
  function pickImage(ed) {
    const i = document.createElement('input'); i.type = 'file'; i.accept = 'image/*';
    i.onchange = () => insertImages(ed, i.files); i.click();
  }
  async function insertImages(ed, files, pos) {
    for (const f of Array.from(files)) {
      if (!/^image\//.test(f.type)) continue;
      try { const a = await N().addImage(f); const c = ed.chain().focus(); (pos == null ? c.insertContent([{ type: 'pic', attrs: a }, { type: 'paragraph' }]) : c.insertContentAt(pos, { type: 'pic', attrs: a })).run(); }
      catch (e) { window.CareerApp.toast('Imagem não adicionada', e.message, { icon: 'x', color: '#ff7a8f' }); }
    }
  }

  /* $a^2$ vira fórmula ao fechar o cifrão (R$ 5 não conta) */
  const Dollar = T.Extension.create({
    name: 'dollarMath',
    addInputRules() {
      return [new T.InputRule({
        find: /(^|[^\w$])\$([^\s$](?:[^$]*[^\s$])?)\$$/,
        handler: ({ state, range, match }) => { state.tr.replaceWith(range.from + match[1].length, range.to, state.schema.nodes.inlineMath.create({ latex: match[2] })); }
      })];
    }
  });
  const extensions = opts => [
    T.StarterKit.configure({ codeBlock: false, link: { openOnClick: true, autolink: true, HTMLAttributes: { rel: 'noopener noreferrer', target: '_blank' } }, heading: { levels: [1, 2, 3] }, dropcursor: { color: '#5ef0ff', width: 2 } }),
    T.TaskList, T.TaskItem.configure({ nested: true }), T.TableKit.configure({ table: { resizable: false } }), T.Highlight,
    T.Details.configure({ persist: true, HTMLAttributes: { class: 'nt-details' } }), T.DetailsSummary, T.DetailsContent,
    T.CodeBlockLowlight.configure({ lowlight: T.lowlight, defaultLanguage: 'rust' }),
    T.Mathematics.configure({
      katexOptions: { throwOnError: false },
      inlineOptions: { onClick: (n, pos) => opts.editor && askMath(opts.editor(), n.attrs.latex, latex => opts.editor().chain().setNodeSelection(pos).updateInlineMath({ latex }).focus().run()) },
      blockOptions: { onClick: (n, pos) => opts.editor && askMath(opts.editor(), n.attrs.latex, latex => opts.editor().chain().setNodeSelection(pos).updateBlockMath({ latex }).focus().run()) }
    }),
    WikiLink, Sketch, Pic, Callout
  ];

  let md = null;
  const manager = () => md || (md = new T.MarkdownManager({ extensions: extensions({}) }));

  function create(el, o) {
    let ed = null;
    ed = new T.Editor({
      element: el, content: o.content || '', autofocus: false,
      extensions: [...extensions({ editor: () => ed }), Marks, Slash, LinkMenu, Dollar,
        T.Placeholder.configure({ includeChildren: true, placeholder: ({ node }) => node.type.name === 'heading' ? 'Título' : node.type.name === 'detailsSummary' ? 'Pergunta ou resumo' : node.type.name === 'paragraph' ? 'Escreva, ou digite / para inserir' : '' })],
      editorProps: {
        attributes: { class: 'nt-prose', 'aria-label': 'Conteúdo da nota', spellcheck: 'true' },
        handlePaste: (v, e) => { const f = e.clipboardData && Array.from(e.clipboardData.files || []).filter(x => /^image\//.test(x.type)); if (f && f.length && !e.clipboardData.getData('text/html')) { insertImages(ed, f); return true; } return false; },
        handleDrop: (v, e, _s, moved) => { const f = !moved && e.dataTransfer && e.dataTransfer.files; if (f && f.length) { e.preventDefault(); const p = v.posAtCoords({ left: e.clientX, top: e.clientY }); insertImages(ed, f, p ? p.pos : undefined); return true; } return false; }
      },
      onUpdate: ({ transaction }) => { if (transaction.docChanged) o.onChange(ed); },
      onSelectionUpdate: () => o.onSelect && o.onSelect(ed),
      onTransaction: () => o.onSelect && o.onSelect(ed)
    });
    return ed;
  }

  window.CareerEditor = {
    create, pickImage, blocks: BLOCKS,
    toMarkdown: doc => manager().serialize(doc),
    fromMarkdown: text => manager().parse(text)
  };
})();
