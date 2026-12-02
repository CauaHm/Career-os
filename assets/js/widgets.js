/* Career OS — visuais interativos usados no material de estudo.
   Uso: CareerWidgets.mount(elemento, { type: 'bigo', ...opções }). */
(function () {
  'use strict';

  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const timers = new Set();
  const later = (fn, ms) => { const t = setTimeout(() => { timers.delete(t); fn(); }, ms); timers.add(t); return t; };
  const every = (fn, ms) => { const t = setInterval(fn, ms); timers.add(t); return t; };
  const stop = t => { clearTimeout(t); clearInterval(t); timers.delete(t); };
  const fmt = n => n >= 1e9 ? (n / 1e9).toFixed(1) + ' bi' : n >= 1e6 ? (n / 1e6).toFixed(1) + ' mi' : n >= 1e4 ? (n / 1e3).toFixed(0) + ' mil' : Math.round(n).toLocaleString('pt-BR');
  const shell = (title, body, foot = '') => `<div class="wg-top"><span class="wg-badge">Interativo</span><b>${esc(title)}</b></div>${body}${foot ? `<div class="wg-foot">${foot}</div>` : ''}`;

  /* Realce de sintaxe leve (Rust, bash, TS, YAML, proto, Dockerfile) */
  const KW = {
    rust: 'as async await break const continue crate dyn else enum extern false fn for if impl in let loop match mod move mut pub ref return self Self static struct super trait true type unsafe use where while',
    ts: 'const let var function return if else for while of in new class extends implements interface type export import from default async await true false null undefined typeof keyof as readonly',
    bash: 'sudo cd ls cat echo grep export for do done if then fi in while',
    proto: 'syntax package message service rpc returns stream repeated optional import enum',
    docker: 'FROM AS RUN COPY WORKDIR CMD ENTRYPOINT ENV EXPOSE ARG',
    yaml: 'on jobs runs-on steps uses with name run'
  };
  function highlight(code, lang) {
    const kws = new Set((KW[lang] || KW.rust).split(' '));
    const rx = /(\/\/[^\n]*|#[^\n]*|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])'|'[a-z_]\w*|\b\d[\d_.]*\b|\b[A-Za-z_]\w*!?|[^\sA-Za-z_\d]+|\s+)/g;
    return code.replace(rx, tok => {
      const e = esc(tok);
      if (/^\/\//.test(tok) && lang !== 'bash' && lang !== 'yaml' && lang !== 'docker') return `<span class="hl-c">${e}</span>`;
      if (/^#/.test(tok) && (lang === 'bash' || lang === 'yaml' || lang === 'docker' || lang === 'text')) return `<span class="hl-c">${e}</span>`;
      if (/^"/.test(tok) || /^'.'$/.test(tok)) return `<span class="hl-s">${e}</span>`;
      if (/^'[a-z_]\w*$/.test(tok) && lang === 'rust') return `<span class="hl-l">${e}</span>`;
      if (/^\d/.test(tok)) return `<span class="hl-n">${e}</span>`;
      if (/!$/.test(tok) && lang === 'rust') return `<span class="hl-m">${e}</span>`;
      if (kws.has(tok)) return `<span class="hl-k">${e}</span>`;
      if (/^[A-Z][A-Za-z0-9_]*$/.test(tok) && lang !== 'docker') return `<span class="hl-t">${e}</span>`;
      return e;
    });
  }

  const W = {};

  /* ---------- Big-O ---------- */
  W.bigo = (el) => {
    const rows = [['O(1)', () => 1, '#6dffb0'], ['O(log n)', n => Math.max(1, Math.log2(n)), '#5ef0ff'], ['O(n)', n => n, '#9d7bff'], ['O(n log n)', n => n * Math.max(1, Math.log2(n)), '#ffc46b'], ['O(n²)', n => n * n, '#ff6fb5']];
    el.innerHTML = shell('Quanto custa cada complexidade?', `
      <div class="wg-row"><label class="wg-label">n = <b data-n>1.000</b> itens</label><input type="range" min="1" max="6" step="0.1" value="3" data-r class="wg-range"></div>
      <div class="wg-bars">${rows.map(r => `<div class="wg-bar-row"><span class="wg-mono">${r[0]}</span><div class="wg-bar"><i style="--c:${r[2]}"></i></div><span class="wg-mono wg-val"></span></div>`).join('')}</div>
      <p class="wg-note" data-note></p>`);
    const upd = () => {
      const n = Math.round(Math.pow(10, +el.querySelector('[data-r]').value));
      el.querySelector('[data-n]').textContent = n.toLocaleString('pt-BR');
      const max = Math.log10(n * n + 1);
      el.querySelectorAll('.wg-bar-row').forEach((row, i) => {
        const v = rows[i][1](n);
        row.querySelector('i').style.width = Math.max(1.5, Math.log10(v + 1) / max * 100) + '%';
        row.querySelector('.wg-val').textContent = fmt(v) + ' ops';
      });
      const sec = n * n / 1e8;
      el.querySelector('[data-note]').innerHTML = `Com <b>${n.toLocaleString('pt-BR')}</b> itens, um algoritmo O(n²) faz <b>${fmt(n * n)}</b> operações — ${sec < 1 ? 'ainda rápido' : `uns <b>${sec < 60 ? sec.toFixed(1) + ' s' : (sec / 60).toFixed(1) + ' min'}</b> numa CPU comum`}. O(n log n) faz <b>${fmt(n * Math.log2(Math.max(2, n)))}</b>. A escala das barras é logarítmica.`;
    };
    el.querySelector('[data-r]').addEventListener('input', upd);
    upd();
  };

  /* ---------- HashMap ---------- */
  W.hashmap = (el, o) => {
    const B = 8;
    const hash = s => { let h = 5381; for (const ch of s) h = ((h * 33) ^ ch.charCodeAt(0)) >>> 0; return h; };
    const buckets = Array.from({ length: B }, () => []);
    (o.keys || ['BAT0', 'usb1', 'nvme0', 'hwmon2', 'AC']).forEach(k => buckets[hash(k) % B].push(k));
    el.innerHTML = shell('Dentro de um HashMap', `
      <div class="wg-row"><input class="wg-input" data-k placeholder="chave, ex.: BAT1" maxlength="14"><button class="wg-btn" data-ins>Inserir</button><button class="wg-btn ghost" data-find>Buscar</button></div>
      <div class="wg-log wg-mono" data-log>hash(chave) % ${B} decide o bucket.</div>
      <div class="wg-buckets">${buckets.map((_, i) => `<div class="wg-bucket" data-b="${i}"><span>${i}</span><div></div></div>`).join('')}</div>
      <p class="wg-note">Buscar não percorre tudo: calcula o hash e olha <b>um</b> bucket. Por isso é O(1) em média. Se muitas chaves caírem no mesmo bucket (colisão), aquele bucket fica mais lento.</p>`);
    const draw = (hl, found) => el.querySelectorAll('.wg-bucket').forEach((b, i) => {
      b.classList.toggle('hl', i === hl);
      b.querySelector('div').innerHTML = buckets[i].map(k => `<em class="${k === found ? 'found' : ''}">${esc(k)}</em>`).join('');
    });
    const log = t => { el.querySelector('[data-log]').innerHTML = t; };
    const key = () => el.querySelector('[data-k]').value.trim();
    el.querySelector('[data-ins]').onclick = () => {
      const k = key(); if (!k) return;
      const h = hash(k), b = h % B;
      if (!buckets[b].includes(k)) buckets[b].push(k);
      log(`hash("${esc(k)}") = ${h} → ${h} % ${B} = <b>bucket ${b}</b>${buckets[b].length > 1 ? ' · colisão: o bucket já tinha chaves' : ''}`);
      draw(b, k);
    };
    el.querySelector('[data-find]').onclick = () => {
      const k = key(); if (!k) return;
      const b = hash(k) % B, i = buckets[b].indexOf(k);
      log(i >= 0 ? `Achou "${esc(k)}" olhando só o bucket ${b} (${i + 1} comparação${i ? 'ões' : ''}).` : `"${esc(k)}" não está no bucket ${b} → não existe no mapa.`);
      draw(b, k);
    };
    draw(-1);
  };

  /* ---------- Busca binária ---------- */
  W.bsearch = (el) => {
    const arr = [3, 8, 12, 19, 25, 31, 37, 44, 52, 58, 63, 71, 79, 86, 90, 97];
    let lo, hi, mid, steps, target, done;
    el.innerHTML = shell('Busca binária passo a passo', `
      <div class="wg-row"><label class="wg-label">Procurar</label><input class="wg-input sm" data-t type="number" value="71"><button class="wg-btn" data-step>Próximo passo</button><button class="wg-btn ghost" data-reset>Recomeçar</button></div>
      <div class="wg-cells">${arr.map((v, i) => `<div class="wg-cell" data-i="${i}">${v}<small>${i}</small></div>`).join('')}</div>
      <div class="wg-log wg-mono" data-log></div>`);
    const draw = () => el.querySelectorAll('.wg-cell').forEach((c, i) => {
      c.className = 'wg-cell' + (i < lo || i > hi ? ' out' : '') + (i === mid ? ' mid' : '') + (done && arr[i] === target ? ' found' : '');
    });
    const reset = () => { target = +el.querySelector('[data-t]').value; lo = 0; hi = arr.length - 1; mid = -1; steps = 0; done = false; el.querySelector('[data-log]').textContent = `lo = 0, hi = ${hi}. Cada passo descarta metade.`; draw(); };
    el.querySelector('[data-step]').onclick = () => {
      if (done) return;
      if (lo > hi) { el.querySelector('[data-log]').textContent = `Não encontrado após ${steps} passos (Err(${lo}) seria a posição de inserção).`; done = true; return; }
      mid = (lo + hi) >> 1; steps++;
      const v = arr[mid];
      let msg = `passo ${steps}: mid = ${mid}, valor ${v}. `;
      if (v === target) { done = true; msg += `Achou! Ok(${mid}) em ${steps} passos (busca linear levaria ${mid + 1}).`; }
      else if (v < target) { msg += `${v} < ${target} → descarta a esquerda.`; lo = mid + 1; }
      else { msg += `${v} > ${target} → descarta a direita.`; hi = mid - 1; }
      el.querySelector('[data-log]').textContent = msg; draw();
    };
    el.querySelector('[data-reset]').onclick = reset;
    el.querySelector('[data-t]').onchange = reset;
    reset();
  };

  /* ---------- Ordenação (insertion sort + estabilidade) ---------- */
  W.sort = (el) => {
    const base = [[5, 'a'], [2, 'b'], [8, 'c'], [2, 'd'], [9, 'e'], [1, 'f'], [5, 'g'], [3, 'h']];
    let a, i, j, cmp, timer;
    el.innerHTML = shell('Ordenando (insertion sort)', `
      <div class="wg-row"><button class="wg-btn" data-play>▶ Animar</button><button class="wg-btn ghost" data-step>Passo</button><button class="wg-btn ghost" data-reset>Embaralhar</button><span class="wg-mono wg-muted" data-c></span></div>
      <div class="wg-sortbars" data-bars></div>
      <p class="wg-note">As letras mostram a <b>estabilidade</b>: os dois 2 (b, d) e os dois 5 (a, g) mantêm a ordem original. <code>sort()</code> do Rust é estável; <code>sort_unstable()</code> não garante isso, mas costuma ser mais rápido.</p>`);
    const draw = (hl = []) => {
      el.querySelector('[data-bars]').innerHTML = a.map(([v, t], k) => `<div class="wg-sb${hl.includes(k) ? ' hl' : ''}${k < i ? ' ok' : ''}" style="height:${18 + v * 9}px"><b>${v}</b><small>${t}</small></div>`).join('');
      el.querySelector('[data-c]').textContent = `${cmp} comparações`;
    };
    const reset = (shuffle) => { stop(timer); a = shuffle ? base.slice().sort(() => Math.random() - .5) : base.slice(); i = 1; j = 1; cmp = 0; draw(); };
    const step = () => {
      if (i >= a.length) { stop(timer); draw(); return false; }
      if (j > 0 && (cmp++, a[j - 1][0] > a[j][0])) { [a[j - 1], a[j]] = [a[j], a[j - 1]]; draw([j - 1, j]); j--; }
      else { i++; j = i; draw([j]); }
      return true;
    };
    el.querySelector('[data-step]').onclick = () => { stop(timer); step(); };
    el.querySelector('[data-play]').onclick = () => { stop(timer); timer = every(() => { if (!step()) stop(timer); }, 280); };
    el.querySelector('[data-reset]').onclick = () => reset(true);
    reset(false);
  };

  /* ---------- Pilha e fila ---------- */
  W.stackqueue = (el) => {
    const st = ['diag_bateria'], q = ['evento: usb conectado'];
    let n = 1;
    el.innerHTML = shell('Pilha (Vec) × Fila (VecDeque)', `
      <div class="wg-two">
        <div><div class="wg-sub">Pilha — LIFO</div><div class="wg-row"><button class="wg-btn" data-push>push</button><button class="wg-btn ghost" data-pop>pop</button></div><div class="wg-stack" data-st></div><code class="wg-codeline" data-sc>let mut pilha = Vec::new();</code></div>
        <div><div class="wg-sub">Fila — FIFO</div><div class="wg-row"><button class="wg-btn" data-enq>push_back</button><button class="wg-btn ghost" data-deq>pop_front</button></div><div class="wg-queue" data-q></div><code class="wg-codeline" data-qc>let mut fila = VecDeque::new();</code></div>
      </div>
      <p class="wg-note">Pilha: o último que entra é o primeiro a sair (desfazer ações, DFS, chamadas de função). Fila: o primeiro que entra sai primeiro (eventos de dispositivos, BFS, jobs).</p>`);
    const draw = () => {
      el.querySelector('[data-st]').innerHTML = st.map((x, k) => `<em class="${k === st.length - 1 ? 'top' : ''}">${esc(x)}</em>`).reverse().join('') || '<span class="wg-muted">vazia</span>';
      el.querySelector('[data-q]').innerHTML = q.map((x, k) => `<em class="${k === 0 ? 'top' : ''}">${esc(x)}</em>`).join('') || '<span class="wg-muted">vazia</span>';
    };
    el.querySelector('[data-push]').onclick = () => { n++; st.push('diag_' + n); el.querySelector('[data-sc]').textContent = `pilha.push("diag_${n}");`; draw(); };
    el.querySelector('[data-pop]').onclick = () => { const v = st.pop(); el.querySelector('[data-sc]').textContent = `pilha.pop() // ${v ? `Some("${v}")` : 'None'}`; draw(); };
    el.querySelector('[data-enq]').onclick = () => { n++; q.push('evento ' + n); el.querySelector('[data-qc]').textContent = `fila.push_back("evento ${n}");`; draw(); };
    el.querySelector('[data-deq]').onclick = () => { const v = q.shift(); el.querySelector('[data-qc]').textContent = `fila.pop_front() // ${v ? `Some("${v}")` : 'None'}`; draw(); };
    draw();
  };

  /* ---------- Grafo: BFS / DFS ---------- */
  W.graph = (el, o) => {
    const nodes = o.nodes || [['pci0', 50, 10], ['usb_hub', 22, 38], ['nvme0', 78, 38], ['teclado', 8, 72], ['bateria', 36, 72], ['disco', 64, 72], ['sensor', 92, 72]];
    const edges = o.edges || [[0, 1], [0, 2], [1, 3], [1, 4], [2, 5], [2, 6]];
    const adj = nodes.map((_, k) => edges.filter(e => e[0] === k || e[1] === k).map(e => e[0] === k ? e[1] : e[0]).sort((x, y) => x - y));
    let mode = 'bfs', frontier, visited, order, timer;
    el.innerHTML = shell('Percorrendo a árvore de dispositivos', `
      <div class="wg-row"><button class="wg-btn" data-m="bfs">BFS (fila)</button><button class="wg-btn ghost" data-m="dfs">DFS (pilha)</button><button class="wg-btn ghost" data-step>Passo</button><button class="wg-btn ghost" data-play>▶ Animar</button></div>
      <svg class="wg-graph" viewBox="0 0 100 84">${edges.map(([x, y]) => `<line x1="${nodes[x][1]}" y1="${nodes[x][2]}" x2="${nodes[y][1]}" y2="${nodes[y][2]}"/>`).join('')}${nodes.map((n, k) => `<g data-node="${k}"><circle cx="${n[1]}" cy="${n[2]}" r="5.5"/><text x="${n[1]}" y="${n[2] + 10}">${esc(n[0])}</text><text class="ord" x="${n[1]}" y="${n[2] + 1.6}"></text></g>`).join('')}</svg>
      <div class="wg-log wg-mono" data-log></div>`);
    const draw = () => {
      el.querySelectorAll('[data-node]').forEach((g, k) => {
        g.classList.toggle('vis', visited.has(k)); g.classList.toggle('front', frontier.includes(k));
        g.querySelector('.ord').textContent = order.includes(k) ? order.indexOf(k) + 1 : '';
      });
      el.querySelector('[data-log]').innerHTML = `${mode === 'bfs' ? 'fila' : 'pilha'}: [${frontier.map(k => nodes[k][0]).join(', ')}]<br>ordem: ${order.map(k => nodes[k][0]).join(' → ') || '—'}`;
    };
    const reset = m => { stop(timer); mode = m || mode; frontier = [0]; visited = new Set([0]); order = []; el.querySelectorAll('[data-m]').forEach(b => b.classList.toggle('ghost', b.dataset.m !== mode)); draw(); };
    const step = () => {
      if (!frontier.length) return false;
      const k = mode === 'bfs' ? frontier.shift() : frontier.pop();
      order.push(k);
      const next = mode === 'bfs' ? adj[k] : adj[k].slice().reverse();
      next.forEach(x => { if (!visited.has(x)) { visited.add(x); frontier.push(x); } });
      draw(); return true;
    };
    el.querySelectorAll('[data-m]').forEach(b => { b.onclick = () => reset(b.dataset.m); });
    el.querySelector('[data-step]').onclick = () => { stop(timer); step(); };
    el.querySelector('[data-play]').onclick = () => { reset(); timer = every(() => { if (!step()) stop(timer); }, 650); };
    reset('bfs');
  };

  /* ---------- Código passo a passo (estado das variáveis) ---------- */
  W.codestep = (el, o) => {
    const lines = o.code.split('\n');
    let k = 0;
    el.innerHTML = shell(o.title || 'Executando linha a linha', `
      <div class="wg-codestep">
        <pre class="wg-code"><code>${lines.map((l, i) => `<span class="ln" data-l="${i}">${highlight(l, o.lang || 'rust') || ' '}</span>`).join('\n')}</code></pre>
        <div class="wg-state"><div class="wg-sub">${esc(o.stateTitle || 'Estado')}</div><div data-vars></div><p class="wg-note" data-note></p></div>
      </div>`, `<button class="wg-btn ghost" data-prev>← Voltar</button><span class="wg-mono wg-muted" data-pos></span><button class="wg-btn" data-next>Avançar →</button>`);
    const draw = () => {
      const s = o.steps[k];
      el.querySelectorAll('.ln').forEach(l => l.classList.toggle('cur', +l.dataset.l === s.line));
      el.querySelector('[data-vars]').innerHTML = Object.entries(s.vars || {}).map(([n, v]) => {
        const val = typeof v === 'object' ? v : { v };
        return `<div class="wg-var ${val.s || ''}"><span>${esc(n)}</span><b>${esc(val.v)}</b>${val.s ? `<em>${({ moved: 'movido', borrowed: 'emprestado', mut: 'emprestado (mut)', dropped: 'liberado', err: 'erro' })[val.s] || val.s}</em>` : ''}</div>`;
      }).join('') || '<span class="wg-muted">—</span>';
      el.querySelector('[data-note]').innerHTML = s.note || '';
      el.querySelector('[data-pos]').textContent = `${k + 1}/${o.steps.length}`;
    };
    el.querySelector('[data-prev]').onclick = () => { k = Math.max(0, k - 1); draw(); };
    el.querySelector('[data-next]').onclick = () => { k = Math.min(o.steps.length - 1, k + 1); draw(); };
    draw();
  };

  /* ---------- Diagrama de sequência ---------- */
  W.sequence = (el, o) => {
    const A = o.actors, n = A.length, steps = o.steps;
    const x = i => 10 + i * (80 / Math.max(1, n - 1));
    let shown = 0, timer;
    const H = 18 + steps.length * 11;
    el.innerHTML = shell(o.title || 'Sequência', `
      <svg class="wg-seq" viewBox="0 0 100 ${H}">${A.map((a, i) => `<text class="actor" x="${x(i)}" y="6">${esc(a)}</text><line class="life" x1="${x(i)}" y1="9" x2="${x(i)}" y2="${H}"/>`).join('')}
      ${steps.map((s, k) => { const y = 16 + k * 11, x1 = x(s.from), x2 = x(s.to), self = s.from === s.to; return `<g class="msg ${s.kind || 'req'}" data-k="${k}">${self ? `<path d="M${x1} ${y - 2} h8 v4 h-8" />` : `<line x1="${x1}" y1="${y}" x2="${x2}" y2="${y}"/><path class="head" d="M${x2} ${y} l${x2 > x1 ? -2.2 : 2.2} -1.4 v2.8z"/>`}<text x="${self ? x1 + 9 : (x1 + x2) / 2}" y="${y - 1.6}" ${self ? 'text-anchor="start"' : ''}>${esc(s.label)}</text></g>`; }).join('')}</svg>
      <div class="wg-log" data-log></div>`, `<button class="wg-btn ghost" data-reset>Recomeçar</button><button class="wg-btn ghost" data-step>Passo</button><button class="wg-btn" data-play>▶ Reproduzir</button>`);
    const draw = () => {
      el.querySelectorAll('.msg').forEach(g => g.classList.toggle('on', +g.dataset.k < shown));
      const s = steps[shown - 1];
      el.querySelector('[data-log]').innerHTML = s ? `<b>${shown}.</b> ${s.note || esc(s.label)}` : (o.intro || 'Clique em Passo ou Reproduzir.');
    };
    el.querySelector('[data-step]').onclick = () => { stop(timer); shown = Math.min(steps.length, shown + 1); draw(); };
    el.querySelector('[data-reset]').onclick = () => { stop(timer); shown = 0; draw(); };
    el.querySelector('[data-play]').onclick = () => { stop(timer); shown = 0; draw(); timer = every(() => { if (shown >= steps.length) return stop(timer); shown++; draw(); }, 1100); };
    draw();
  };

  /* ---------- Camadas ---------- */
  W.layers = (el, o) => {
    el.innerHTML = shell(o.title || 'Camadas', `
      <div class="wg-layers">${o.layers.map((l, i) => `<button class="wg-layer" style="--c:${l.c || '#5ef0ff'}" data-i="${i}"><b>${esc(l.name)}</b>${l.tag ? `<small>${esc(l.tag)}</small>` : ''}</button>`).join('')}</div>
      <div class="wg-log" data-log>${esc(o.intro || 'Clique numa camada.')}</div>`);
    el.querySelectorAll('.wg-layer').forEach(b => {
      b.onclick = () => {
        el.querySelectorAll('.wg-layer').forEach(x => x.classList.toggle('on', x === b));
        el.querySelector('[data-log]').innerHTML = o.layers[+b.dataset.i].desc;
      };
    });
  };

  /* ---------- Árvore de arquivos ---------- */
  W.tree = (el, o) => {
    let sel = null;
    const walk = (node, path, depth) => {
      const p = path ? `${path}/${node.name}` : node.name;
      if (node.children) {
        return `<details ${node.open ? 'open' : ''} style="--d:${depth}"><summary><span class="ico">▸</span>${esc(node.name)}/</summary>${node.children.map(c => walk(c, p, depth + 1)).join('')}</details>`;
      }
      return `<button class="wg-file" style="--d:${depth}" data-path="${esc(p)}" data-c="${esc(node.content || '')}">${node.link ? '↪ ' : ''}${esc(node.name)}${node.link ? ` <small>→ ${esc(node.link)}</small>` : ''}</button>`;
    };
    el.innerHTML = shell(o.title || 'Explorar', `
      <div class="wg-two tree">
        <div class="wg-tree">${walk(o.root, '', 0)}</div>
        <div class="wg-term sm"><div class="wg-term-bar"><i></i><i></i><i></i></div><pre data-out>${esc(o.intro || 'Clique num arquivo para ver o conteúdo.')}</pre></div>
      </div>`);
    el.querySelectorAll('.wg-file').forEach(b => {
      b.onclick = () => {
        if (sel) sel.classList.remove('on');
        sel = b; b.classList.add('on');
        el.querySelector('[data-out]').innerHTML = `<span class="pr">$</span> cat ${esc(b.dataset.path)}\n${esc(b.dataset.c)}`;
      };
    });
  };

  /* ---------- Terminal simulado ---------- */
  W.terminal = (el, o) => {
    el.innerHTML = shell(o.title || 'Terminal', `
      <div class="wg-term"><div class="wg-term-bar"><i></i><i></i><i></i><span>${esc(o.host || 'devdiag@lab')}</span></div><pre data-out>${esc(o.intro || 'Clique num comando abaixo ou digite.')}\n</pre>
      <form class="wg-term-in" data-f><span class="pr">$</span><input data-in autocomplete="off" spellcheck="false" placeholder="digite um comando…"></form></div>
      <div class="wg-chips">${o.cmds.map((c, i) => `<button class="wg-chip" data-i="${i}">${esc(c.cmd)}</button>`).join('')}</div>`);
    const out = el.querySelector('[data-out]');
    let busy = false;
    const run = (cmd) => {
      const c = o.cmds.find(x => x.cmd === cmd.trim()) || o.cmds.find(x => x.alias && x.alias.includes(cmd.trim()));
      out.innerHTML += `<span class="pr">$</span> ${esc(cmd)}\n`;
      out.innerHTML += c ? `<span class="o">${esc(c.out)}</span>\n${c.note ? `<span class="n"># ${esc(c.note)}</span>\n` : ''}` : `<span class="n"># comando não disponível nesta simulação</span>\n`;
      out.scrollTop = out.scrollHeight;
    };
    el.querySelectorAll('.wg-chip').forEach(b => {
      b.onclick = () => {
        if (busy) return;
        busy = true;
        const cmd = o.cmds[+b.dataset.i].cmd, inp = el.querySelector('[data-in]');
        let k = 0;
        const t = every(() => { inp.value = cmd.slice(0, ++k); if (k >= cmd.length) { stop(t); later(() => { run(cmd); inp.value = ''; busy = false; }, 160); } }, 22);
      };
    });
    el.querySelector('[data-f]').onsubmit = e => { e.preventDefault(); const v = el.querySelector('[data-in]').value; if (v.trim()) run(v); el.querySelector('[data-in]').value = ''; };
  };

  /* ---------- Abas comparativas (diagramas simples) ---------- */
  W.tabs = (el, o) => {
    el.innerHTML = shell(o.title || 'Comparar', `
      <div class="wg-tabs">${o.tabs.map((t, i) => `<button class="wg-tab${i ? '' : ' on'}" data-i="${i}">${esc(t.label)}</button>`).join('')}</div>
      <div class="wg-tabbody" data-body></div>`);
    const show = i => {
      el.querySelectorAll('.wg-tab').forEach((b, k) => b.classList.toggle('on', k === i));
      const t = o.tabs[i];
      el.querySelector('[data-body]').innerHTML = (t.html || '') + (t.code ? `<pre class="wg-code"><code>${highlight(t.code, t.lang || 'rust')}</code></pre>` : '') + (t.note ? `<p class="wg-note">${t.note}</p>` : '');
    };
    el.querySelectorAll('.wg-tab').forEach(b => { b.onclick = () => show(+b.dataset.i); });
    show(0);
  };

  /* ---------- Lifetimes ---------- */
  W.lifetime = (el) => {
    el.innerHTML = shell('Quem vive mais?', `
      <div class="wg-row"><label class="wg-label">Usar <code>r</code> na linha</label><input type="range" min="4" max="9" value="5" class="wg-range" data-r><b class="wg-mono" data-v></b></div>
      <div class="wg-life">
        <pre class="wg-code"><code>${highlight(`let x = String::from("bateria");     // 1
{                                     // 2
    let y = String::from("usb");      // 3
    let r = maior(&x, &y);            // 4
    // ...                            // 5
}                                     // 6  y é liberado aqui
// ...                                // 7
// ...                                // 8
// ...                                // 9`, 'rust')}</code></pre>
        <div class="wg-spans"><div class="sp" style="--a:1;--b:9;--c:#6dffb0">x</div><div class="sp" style="--a:3;--b:6;--c:#ffc46b">y</div><div class="sp r" data-sp style="--a:4;--b:5;--c:#5ef0ff">r</div></div>
      </div>
      <div class="wg-log" data-log></div>`);
    const upd = () => {
      const v = +el.querySelector('[data-r]').value;
      el.querySelector('[data-v]').textContent = v;
      el.querySelector('[data-sp]').style.setProperty('--b', v);
      const bad = v > 6;
      el.querySelector('[data-sp]').classList.toggle('bad', bad);
      el.querySelector('[data-log]').innerHTML = bad
        ? `<b class="bad">error[E0597]: `+'`y`'+` does not live long enough</b> — <code>r</code> pode apontar para <code>y</code>, e <code>y</code> morre na linha 6. O <code>'a</code> exige que <code>r</code> não viva mais que a <b>menor</b> das entradas.`
        : `<b class="ok">Compila.</b> <code>r</code> é usado enquanto <code>x</code> e <code>y</code> ainda existem. Nada foi copiado: <code>'a</code> é só uma regra que o compilador verifica.`;
    };
    el.querySelector('[data-r]').addEventListener('input', upd);
    upd();
  };

  /* ---------- Git graph ---------- */
  W.gitgraph = (el) => {
    let commits, n;
    const reset = () => { n = 3; commits = [{ id: 'A', b: 0, p: [] }, { id: 'B', b: 0, p: ['A'] }, { id: 'C', b: 1, p: ['B'] }]; draw('main e feature compartilham A–B. Faça commits e teste merge vs rebase.'); };
    const tip = b => [...commits].reverse().find(c => c.b === b);
    el.innerHTML = shell('merge × rebase', `
      <div class="wg-row wrap"><button class="wg-btn ghost" data-a="cm">commit na main</button><button class="wg-btn ghost" data-a="cf">commit na feature</button><button class="wg-btn" data-a="merge">git merge main</button><button class="wg-btn" data-a="rebase">git rebase main</button><button class="wg-btn ghost" data-a="reset">reset</button></div>
      <svg class="wg-git" viewBox="0 0 100 34" data-svg></svg>
      <div class="wg-log" data-log></div>`);
    function draw(msg) {
      const xs = {}; commits.forEach((c, i) => { xs[c.id] = 8 + i * (84 / Math.max(1, commits.length - 1 || 1)); });
      const y = b => b ? 24 : 10;
      const svg = el.querySelector('[data-svg]');
      svg.innerHTML = `<text x="1" y="11" class="lane">main</text><text x="1" y="25" class="lane">feat</text>` +
        commits.map(c => c.p.map(pid => { const pc = commits.find(q => q.id === pid); return pc ? `<line class="${c.ghost ? 'ghost' : ''}" x1="${xs[pid]}" y1="${y(pc.b)}" x2="${xs[c.id]}" y2="${y(c.b)}"/>` : ''; }).join('')).join('') +
        commits.map(c => `<g class="${c.b ? 'f' : 'm'}${c.merge ? ' mg' : ''}${c.ghost ? ' ghost' : ''}"><circle cx="${xs[c.id]}" cy="${y(c.b)}" r="3"/><text x="${xs[c.id]}" y="${y(c.b) + 7.5}">${c.id}</text></g>`).join('');
      el.querySelector('[data-log]').innerHTML = msg;
    }
    el.querySelectorAll('[data-a]').forEach(btn => {
      btn.onclick = () => {
        const a = btn.dataset.a;
        commits = commits.filter(c => !c.ghost);
        if (a === 'reset') return reset();
        if (a === 'cm' || a === 'cf') { const b = a === 'cf' ? 1 : 0; const id = String.fromCharCode(65 + n++); commits.push({ id, b, p: [tip(b).id] }); return draw(`Novo commit ${id} na ${b ? 'feature' : 'main'}.`); }
        if (a === 'merge') {
          const id = 'M' + n++;
          commits.push({ id, b: 1, p: [tip(1).id, tip(0).id], merge: true });
          return draw('<b>merge</b>: cria um commit de merge com dois pais. Nada é reescrito — o histórico mostra que houve uma junção.');
        }
        if (a === 'rebase') {
          const feat = commits.filter(c => c.b === 1 && !c.merge);
          const old = feat.map(c => ({ ...c, ghost: true }));
          commits = commits.filter(c => c.b === 0);
          let parent = tip(0).id;
          feat.forEach(c => { const id = c.id + '′'; commits.push({ id, b: 1, p: [parent] }); parent = id; });
          commits.push(...old);
          return draw('<b>rebase</b>: os commits da feature são <b>recriados</b> em cima da main (C → C′). Histórico linear, mas os hashes mudam — por isso não se faz rebase em branch que outras pessoas usam.');
        }
      };
    });
    reset();
  };

  /* ---------- Linha do tempo: sequencial × threads × async ---------- */
  W.timeline = (el, o) => {
    const jobs = o.jobs || [{ name: 'bateria', w: 3 }, { name: 'usb', w: 5 }, { name: 'disco', w: 4 }];
    let mode = 'seq';
    el.innerHTML = shell('Três diagnósticos, três estratégias', `
      <div class="wg-row"><button class="wg-btn" data-m="seq">Sequencial</button><button class="wg-btn ghost" data-m="thr">Threads</button><button class="wg-btn ghost" data-m="asy">Async (1 thread)</button></div>
      <div class="wg-lanes" data-l></div><div class="wg-log" data-log></div>`);
    const draw = () => {
      let lanes = [], total;
      if (mode === 'seq') { let t = 0; lanes = [{ name: 'thread main', seg: jobs.flatMap(j => { const s = [{ a: t, b: t + 1, k: 'cpu', l: j.name }, { a: t + 1, b: t + 1 + j.w, k: 'io', l: 'espera I/O' }]; t += 1 + j.w; return s; }) }]; total = t; }
      else if (mode === 'thr') { lanes = jobs.map(j => ({ name: 'thread ' + j.name, seg: [{ a: 0, b: 1, k: 'cpu', l: j.name }, { a: 1, b: 1 + j.w, k: 'io', l: 'espera' }] })); total = 1 + Math.max(...jobs.map(j => j.w)); }
      else { lanes = [{ name: 'runtime tokio', seg: jobs.map((j, i) => ({ a: i, b: i + 1, k: 'cpu', l: j.name })) }, ...jobs.map((j, i) => ({ name: 'task ' + j.name, ghost: true, seg: [{ a: i + 1, b: i + 1 + j.w, k: 'io', l: '.await' }] }))]; total = Math.max(...jobs.map((j, i) => i + 1 + j.w)); }
      const max = 15;
      el.querySelector('[data-l]').innerHTML = lanes.map(L => `<div class="wg-lane${L.ghost ? ' ghost' : ''}"><span>${esc(L.name)}</span><div>${L.seg.map(s => `<i class="${s.k}" style="left:${s.a / max * 100}%;width:${(s.b - s.a) / max * 100}%">${esc(s.l)}</i>`).join('')}</div></div>`).join('') + `<div class="wg-lane axis"><span></span><div><i class="end" style="left:${total / max * 100}%">${total}s</i></div></div>`;
      el.querySelector('[data-log]').innerHTML = { seq: `Um depois do outro: <b>${total}s</b>. A CPU passa quase todo o tempo parada esperando I/O.`, thr: `Uma thread por diagnóstico: <b>${total}s</b>. Ótimo para poucos trabalhos; cada thread custa memória (≈2–8 MB de stack) e troca de contexto.`, asy: `Uma thread, várias tasks: enquanto uma task espera (<code>.await</code>), o runtime roda outra. Também <b>${total}s</b>, com tasks que custam poucos KB — ideal para centenas de dispositivos.` }[mode];
      el.querySelectorAll('[data-m]').forEach(b => b.classList.toggle('ghost', b.dataset.m !== mode));
    };
    el.querySelectorAll('[data-m]').forEach(b => { b.onclick = () => { mode = b.dataset.m; draw(); }; });
    draw();
  };

  /* ---------- Condição de corrida ---------- */
  W.race = (el) => {
    el.innerHTML = shell('Duas threads, um contador', `
      <div class="wg-row"><button class="wg-btn" data-r="0">Sem Mutex</button><button class="wg-btn" data-r="1">Com Mutex</button></div>
      <div class="wg-two"><div class="wg-race" data-a></div><div class="wg-race" data-b></div></div>
      <div class="wg-log" data-log>Cada thread faz 1.000 vezes: <code>ler → somar 1 → escrever</code>. Total esperado: 2.000.</div>`);
    const anim = (safe) => {
      const lines = safe
        ? ['T1: lock()', 'T1: lê 41, escreve 42', 'T1: unlock', 'T2: lock()', 'T2: lê 42, escreve 43', 'T2: unlock']
        : ['T1: lê 41', 'T2: lê 41', 'T1: escreve 42', 'T2: escreve 42  ← perdeu o +1 da T1'];
      el.querySelector('[data-a]').innerHTML = lines.filter(l => l.startsWith('T1')).map(l => `<em>${esc(l)}</em>`).join('');
      el.querySelector('[data-b]').innerHTML = lines.filter(l => l.startsWith('T2')).map(l => `<em class="${l.includes('perdeu') ? 'bad' : ''}">${esc(l)}</em>`).join('');
      const total = safe ? 2000 : 2000 - Math.floor(80 + Math.random() * 600);
      el.querySelector('[data-log]').innerHTML = safe
        ? `Resultado: <b class="ok">2.000</b>. O <code>Mutex</code> garante que só uma thread faz ler-somar-escrever por vez. Em Rust, sem ele, o código <b>nem compila</b>: <code>&mut</code> compartilhado entre threads é proibido.`
        : `Resultado simulado: <b class="bad">${total.toLocaleString('pt-BR')}</b> (muda a cada execução). Atualizações se perdem quando as duas leem o mesmo valor. É o bug que o Rust impede em tempo de compilação.`;
    };
    el.querySelectorAll('[data-r]').forEach(b => { b.onclick = () => anim(b.dataset.r === '1'); });
  };

  /* ---------- Pacotes TCP × UDP ---------- */
  W.packets = (el) => {
    let timer;
    el.innerHTML = shell('Perda de pacote: TCP × UDP', `
      <div class="wg-row"><button class="wg-btn" data-go>▶ Enviar 8 pacotes (o 3 se perde)</button></div>
      <div class="wg-pk"><span>TCP</span><div data-t></div></div><div class="wg-pk"><span>UDP</span><div data-u></div></div>
      <div class="wg-log" data-log>O pacote 3 será perdido na rede. Veja o que a aplicação recebe em cada protocolo.</div>`);
    const go = () => {
      stop(timer);
      const T = el.querySelector('[data-t]'), U = el.querySelector('[data-u]');
      T.innerHTML = U.innerHTML = '';
      let t = 0;
      timer = every(() => {
        t++;
        if (t <= 8) U.innerHTML += `<i class="${t === 3 ? 'lost' : ''}">${t === 3 ? '✕' : t}</i>`;
        if (t <= 2) T.innerHTML += `<i>${t}</i>`;
        else if (t >= 3 && t <= 5) T.innerHTML += t === 3 ? `<i class="wait">…</i>` : '';
        if (t === 6) { T.innerHTML = T.innerHTML.replace('<i class="wait">…</i>', '<i class="re">3</i>') + '<i>4</i><i>5</i><i>6</i><i>7</i><i>8</i>'; }
        if (t >= 8) {
          stop(timer);
          el.querySelector('[data-log]').innerHTML = '<b>TCP</b> segura 4–8 até o 3 ser retransmitido: tudo chega, em ordem, mas atrasado (head-of-line blocking). <b>UDP</b> entrega o que chegou e segue: perde o 3, mas sem atraso — melhor para áudio, vídeo e jogos.';
        }
      }, 420);
    };
    el.querySelector('[data-go]').onclick = go;
  };

  /* ---------- Docker: imagem × containers ---------- */
  W.docker = (el) => {
    let n = 0, multi = false;
    const conts = [];
    el.innerHTML = shell('Imagem × containers', `
      <div class="wg-row wrap"><button class="wg-btn" data-run>docker run devdiag</button><button class="wg-btn ghost" data-rm>docker rm (último)</button><label class="wg-check"><input type="checkbox" data-ms> build multi-stage</label></div>
      <div class="wg-docker"><div class="wg-image" data-img></div><div class="wg-conts" data-c></div></div>
      <div class="wg-log" data-log></div>`);
    const draw = (msg) => {
      const layers = multi
        ? [['debian:bookworm-slim', 74], ['COPY devdiag (binário)', 9]]
        : [['rust:1.8x (toolchain)', 1400], ['COPY . . (código-fonte)', 2], ['cargo build --release', 640], ['binário devdiag', 9]];
      const size = layers.reduce((s, l) => s + l[1], 0);
      el.querySelector('[data-img]').innerHTML = `<div class="wg-sub">Imagem devdiag · ${size >= 1000 ? (size / 1000).toFixed(1) + ' GB' : size + ' MB'}</div>` + layers.slice().reverse().map(l => `<div class="wg-imgl"><span>${esc(l[0])}</span><small>${l[1]} MB</small></div>`).join('') + '<small class="wg-muted">camadas somente leitura</small>';
      el.querySelector('[data-c]').innerHTML = conts.map(c => `<div class="wg-cont"><b>${c}</b><small>camada gravável própria</small><em>● rodando</em></div>`).join('') || '<span class="wg-muted">Nenhum container. Clique em docker run.</span>';
      el.querySelector('[data-log]').innerHTML = msg || 'A imagem é o molde (imutável). Cada <b>docker run</b> cria um container: uma instância com sua própria camada gravável em cima das camadas da imagem.';
    };
    el.querySelector('[data-run]').onclick = () => { conts.push('devdiag_' + (++n)); draw(`Container <b>devdiag_${n}</b> criado a partir da mesma imagem — as camadas são compartilhadas, não copiadas.`); };
    el.querySelector('[data-rm]').onclick = () => { const c = conts.pop(); draw(c ? `<b>${c}</b> removido. O que ele escreveu na camada gravável se foi; a imagem continua intacta.` : ''); };
    el.querySelector('[data-ms]').onchange = e => { multi = e.target.checked; draw(multi ? 'Multi-stage: compila numa imagem com toolchain e copia <b>só o binário</b> para uma base mínima. De ~2 GB para ~80 MB.' : 'Build simples: o toolchain e o código-fonte vão junto para produção.'); };
    draw();
  };

  /* ---------- Flamegraph ---------- */
  W.flame = (el, o) => {
    const data = o.data || { n: 'main', v: 100, c: [{ n: 'coletar_dispositivos', v: 62, c: [{ n: 'ler_sysfs', v: 48, c: [{ n: 'fs::read_to_string', v: 40 }, { n: 'String::clone', v: 8 }] }, { n: 'parse_uevent', v: 14 }] }, { n: 'gerar_relatorio', v: 30, c: [{ n: 'serde_json::to_string', v: 22 }, { n: 'format!', v: 8 }] }, { n: 'outros', v: 8 }] };
    const rows = [];
    const walk = (node, depth, x) => { (rows[depth] = rows[depth] || []).push({ ...node, x, depth }); let cx = x; (node.c || []).forEach(ch => { walk(ch, depth + 1, cx); cx += ch.v; }); };
    walk(data, 0, 0);
    const pal = ['#ff8f6b', '#ffc46b', '#ff6fb5', '#ffa36b', '#f5e46b'];
    el.innerHTML = shell('Flamegraph do devdiag (exemplo)', `
      <div class="wg-flame">${rows.slice().reverse().map(r => `<div class="fr">${r.map(f => `<i style="left:${f.x}%;width:${f.v}%;--c:${pal[(f.n.length + f.depth) % pal.length]}" data-t="${esc(f.n)} — ${f.v}% do tempo">${f.v > 9 ? esc(f.n) : ''}</i>`).join('')}</div>`).join('')}</div>
      <div class="wg-log" data-log>Largura = tempo de CPU. Cada barra é uma função; a de baixo chama as de cima. Passe o mouse ou toque nas barras.</div>`);
    el.querySelectorAll('.wg-flame i').forEach(i => { const f = () => { el.querySelector('[data-log]').innerHTML = `<b>${esc(i.dataset.t)}</b>`; }; i.onmouseenter = f; i.onclick = f; });
  };

  /* ---------- React: useEffect ---------- */
  W.react = (el) => {
    let count = 0, mounted = true;
    const logs = [];
    el.innerHTML = shell('Quando cada efeito roda?', `
      <div class="wg-row"><button class="wg-btn" data-inc>setCount(c + 1)</button><button class="wg-btn ghost" data-other>re-render sem mudar count</button><button class="wg-btn ghost" data-mount>desmontar</button></div>
      <div class="wg-two"><pre class="wg-code"><code>${highlight(`useEffect(() => log("sem deps"));
useEffect(() => log("[]"), []);
useEffect(() => log("[count]"), [count]);
useEffect(() => () => log("cleanup"), []);`, 'ts')}</code></pre><div class="wg-term sm"><div class="wg-term-bar"><i></i><i></i><i></i><span>console</span></div><pre data-out></pre></div></div>`);
    const out = el.querySelector('[data-out]');
    const push = (...xs) => { logs.push(...xs); out.textContent = logs.slice(-12).join('\n'); out.scrollTop = 1e6; };
    push('— montou (count = 0) —', 'efeito "sem deps"', 'efeito "[]"', 'efeito "[count]"');
    el.querySelector('[data-inc]').onclick = () => { if (!mounted) return; count++; push(`— render (count = ${count}) —`, 'efeito "sem deps"', 'efeito "[count]"'); };
    el.querySelector('[data-other]').onclick = () => { if (!mounted) return; push(`— render (count = ${count}) —`, 'efeito "sem deps"'); };
    el.querySelector('[data-mount]').onclick = (e) => {
      mounted = !mounted;
      e.target.textContent = mounted ? 'desmontar' : 'montar de novo';
      if (mounted) { count = 0; push('— montou (count = 0) —', 'efeito "sem deps"', 'efeito "[]"', 'efeito "[count]"'); } else push('— desmontou —', 'cleanup');
    };
  };

  /* ---------- Arquitetura hexagonal ---------- */
  W.hexagon = (el) => {
    const adapters = [['CLI (clap)', 'entrada'], ['gRPC (tonic)', 'entrada'], ['sysfs real', 'saída'], ['sysfs falso (fixtures)', 'saída']];
    let out = 2;
    el.innerHTML = shell('Ports & adapters no devdiag', `
      <div class="wg-hex"><div class="core"><b>core</b><small>regras de diagnóstico<br>sem I/O</small><span class="port in">port: Comandos</span><span class="port out">port: trait LeitorDispositivos</span></div>
      ${adapters.map((a, i) => `<button class="ad ${a[1] === 'entrada' ? 'l' : 'r'}${i === out ? ' on' : ''}" data-i="${i}" style="--k:${i % 2}">${esc(a[0])}</button>`).join('')}</div>
      <div class="wg-log" data-log></div>`);
    const draw = msg => {
      el.querySelectorAll('.ad.r').forEach(b => b.classList.toggle('on', +b.dataset.i === out));
      el.querySelector('[data-log]').innerHTML = msg || 'O core só conhece a <b>trait</b>. Troque o adaptador de saída (clique à direita): a lógica não muda — em produção lê o hardware, no notebook lê arquivos de exemplo.';
    };
    el.querySelectorAll('.ad').forEach(b => { b.onclick = () => { const i = +b.dataset.i; if (i >= 2) { out = i; draw(i === 3 ? 'Agora o core lê de <b>arquivos de exemplo</b>: dá para rodar e testar sem o hardware.' : 'Agora o core lê do <b>/sys real</b>.'); } else draw(`<b>${esc(adapters[i][0])}</b> é um adaptador de entrada: traduz o mundo externo em chamadas ao core.`); }; });
    draw();
  };

  function mount(el, spec) {
    if (!el || !spec || !W[spec.type]) return;
    el.classList.add('wg', 'wg-' + spec.type);
    try { W[spec.type](el, spec); } catch (e) { el.innerHTML = '<p class="wg-note">Não foi possível carregar este visual.</p>'; console.warn(e); }
  }
  function unmountAll() { timers.forEach(t => { clearTimeout(t); clearInterval(t); }); timers.clear(); }

  window.CareerWidgets = { mount, unmountAll, highlight, types: Object.keys(W) };
})();
