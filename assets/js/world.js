/* Career OS — a ilha em 3D (Three.js, carregado sob demanda quando a página abre).
   Recebe os números de quest.js e só desenha: nada aqui muda o progresso.
   CareerWorld.mount(host, dados) · update(dados) · unmount() · cheer() */
(function () {
  'use strict';
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let impl = null, loading = null, want = null, data = null;

  window.CareerWorld = {
    mount(host, d) {
      want = host; data = d;
      if (impl) return impl.mount(host, d);
      if (document.documentElement.classList.contains('no-webgl')) { host.classList.add('failed'); return; }
      loading = loading || Promise.all([import('three'), import('three/addons/controls/OrbitControls.js')])
        .then(([THREE, C]) => { impl = create(THREE, C.OrbitControls); })
        .catch(e => { console.warn('[Career OS] ilha 3D indisponível:', e); loading = null; if (want) want.classList.add('failed'); });
      loading.then(() => { if (impl && want) impl.mount(want, data); });
    },
    update(d) { data = d; if (impl) impl.update(d); },
    unmount() { want = null; if (impl) impl.unmount(); },
    cheer() { if (impl) impl.cheer(); }
  };

  function rng(seed) { return () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; }; }

  function create(THREE, OrbitControls) {
    const coarse = matchMedia('(pointer: coarse)').matches || matchMedia('(max-width: 760px)').matches;
    const renderer = new THREE.WebGLRenderer({ antialias: !coarse, alpha: true });
    renderer.setPixelRatio(Math.min(devicePixelRatio || 1, coarse ? 1.5 : 2));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.shadowMap.enabled = !coarse;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    const canvas = renderer.domElement;
    canvas.className = 'world-canvas';

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(36, 1, 0.1, 100);
    camera.position.set(9.5, 7.2, 13.5);
    const controls = new OrbitControls(camera, canvas);
    Object.assign(controls, { enablePan: false, enableDamping: true, minDistance: 9, maxDistance: 24, minPolarAngle: 0.5, maxPolarAngle: 1.62, autoRotate: !reduced, autoRotateSpeed: 0.45 });
    controls.target.set(0, 0.8, 0);
    if (coarse) { controls.enableZoom = false; canvas.style.touchAction = 'pan-y'; }   // deixa rolar a página

    const hemi = new THREE.HemisphereLight('#cfe8ff', '#3b2f4a', 1.4);
    const sun = new THREE.DirectionalLight('#fff1d6', 2.6);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    Object.assign(sun.shadow.camera, { left: -7, right: 7, top: 7, bottom: -7 });
    sun.shadow.bias = -0.002;
    scene.add(hemi, sun);

    const root = new THREE.Group();
    scene.add(root);
    const M = (color, o = {}) => new THREE.MeshStandardMaterial(Object.assign({ color, roughness: 0.85, flatShading: true }, o));
    const mesh = (g, m, x = 0, y = 0, z = 0) => { const k = new THREE.Mesh(g, m); k.position.set(x, y, z); k.castShadow = k.receiveShadow = true; return k; };
    const cyl = (a, b, h, n = 8) => new THREE.CylinderGeometry(a, b, h, n);
    const box = (a, b, c) => new THREE.BoxGeometry(a, b, c);
    const cone = (r, h, n = 7) => new THREE.ConeGeometry(r, h, n);

    /* ---------------- ilha ---------------- */
    const R = 5;
    const grass = M('#5fbf74'), soil = M('#7a5a48'), rock = M('#5d5470');
    function lumpy(g, amount, seed) {
      const p = g.attributes.position, r = rng(seed), map = {};
      for (let i = 0; i < p.count; i++) {
        const k = [p.getX(i), p.getY(i), p.getZ(i)].map(v => v.toFixed(2)).join();
        const o = map[k] = map[k] || [1 + (r() - 0.5) * amount, (r() - 0.5) * amount];
        if (Math.hypot(p.getX(i), p.getZ(i)) > 0.4) { p.setX(i, p.getX(i) * o[0]); p.setZ(i, p.getZ(i) * o[0]); }
        if (amount > 0.12) p.setY(i, p.getY(i) + o[1]);
      }
      g.computeVertexNormals();
      return g;
    }
    root.add(mesh(lumpy(cyl(R, R * 0.97, 0.45, 26), 0.05, 11), grass, 0, -0.22, 0));
    root.add(mesh(lumpy(cyl(R * 0.96, R * 0.78, 0.9, 20), 0.1, 23), soil, 0, -0.88, 0));
    root.add(mesh(lumpy(new THREE.CylinderGeometry(R * 0.78, 0.3, 3.6, 14, 4), 0.32, 37), rock, 0, -3.05, 0));
    const floaters = [[-5.9, -1.6, 2.6, 0.5], [6.1, -0.9, -2.2, 0.38], [4.6, -2.7, 4.2, 0.3]].map(([x, y, z, s], i) => {
      const g = new THREE.Group();
      g.add(mesh(lumpy(cyl(s, s * 0.9, s * 0.35, 9), 0.1, 5 + i), grass), mesh(lumpy(cone(s * 0.92, s * 1.7, 8), 0.2, 9 + i).rotateX(Math.PI), rock, 0, -s, 0));
      g.position.set(x, y, z); g.userData.y = y; root.add(g); return g;
    });

    /* Lugares fixos; árvores e flores desviam deles. */
    const SPOT = { rocket: [-2.7, -1.9, 1.35], fire: [1.0, 1.7, 0.95], pet: [0.1, 2.75, 0.8], tent: [2.5, 2.3, 0.9], lake: [-2.5, 2.1, 1.35], mill: [2.6, -2.5, 1.0], library: [0.1, -3.1, 1.15], scope: [4.1, -0.2, 0.6] };
    const free = (x, z, pad) => Object.values(SPOT).every(([a, b, r]) => Math.hypot(x - a, z - b) > r + pad);
    function spots(n, seed, pad, rmax) {
      const r = rng(seed), out = [];
      for (let i = 0; i < 6000 && out.length < n; i++) {
        const a = r() * Math.PI * 2, d = Math.sqrt(r()) * rmax, x = Math.cos(a) * d, z = Math.sin(a) * d;
        if (free(x, z, pad) && out.every(p => Math.hypot(p.x - x, p.z - z) > pad * 1.55)) out.push({ x, z, s: 0.75 + r() * 0.55, a: r() * 6.3, k: r() });
      }
      return out;
    }

    /* ---------------- árvores e flores (instanciadas) ---------------- */
    const leafMat = M('#ffffff'), trunkMat = M('#7b5641');
    const treeSpots = spots(70, 77, 0.24, R * 0.9);
    const inst = (g, m, n) => { const k = new THREE.InstancedMesh(g, m, n); k.castShadow = k.receiveShadow = true; k.frustumCulled = false; root.add(k); return k; };
    const trunks = inst(cyl(0.05, 0.08, 0.4, 6).translate(0, 0.2, 0), trunkMat, 70);
    const lower = inst(cone(0.36, 0.62).translate(0, 0.62, 0), leafMat, 70);
    const upper = inst(cone(0.25, 0.5).translate(0, 0.98, 0), leafMat, 70);
    const flowerSpots = spots(140, 991, 0.1, R * 0.94);
    const petals = inst(new THREE.IcosahedronGeometry(0.065, 0).translate(0, 0.17, 0), M('#ffffff', { emissive: '#ffffff', emissiveIntensity: 0.08 }), 140);
    const stems = inst(cyl(0.012, 0.012, 0.16, 4).translate(0, 0.08, 0), M('#4f9b5e'), 140);
    const FLOWERS = ['#ff9ed0', '#ffd36b', '#c7a6ff', '#ff8a7a', '#ffffff'].map(c => new THREE.Color(c));
    const grown = { trees: 0, flowers: 0 };
    const obj = new THREE.Object3D(), col = new THREE.Color();

    /* ---------------- construções ---------------- */
    const things = {};
    const add = (id, build) => { const g = new THREE.Group(); build(g); if (SPOT[id]) g.position.set(SPOT[id][0], 0, SPOT[id][1]); g.visible = false; root.add(g); things[id] = g; return g; };
    const wood = M('#a9795a'), dark = M('#3c3550'), cream = M('#f3e6d2'), red = M('#e8695f'), metal = M('#dfe6ff', { roughness: 0.35, metalness: 0.35 }), glow = new THREE.MeshBasicMaterial({ color: '#ffd98a' });

    /* foguete: monta de baixo para cima conforme o roadmap avança */
    const rocketParts = [];
    const rocket = add('rocket', g => {
      g.add(mesh(cyl(1.0, 1.1, 0.12, 12), M('#8b88a8')));
      const part = (...ms) => { const p = new THREE.Group(); p.add(...ms); g.add(p); rocketParts.push(p); };
      const fin = a => { const f = mesh(box(0.07, 0.7, 0.42), red, Math.cos(a) * 0.5, 0.5, Math.sin(a) * 0.5); f.rotation.y = -a + Math.PI / 2; return f; };
      part(mesh(cyl(0.24, 0.34, 0.24, 10), dark, 0, 0.22, 0));
      part(fin(0.5), fin(0.5 + 2.09), fin(0.5 + 4.19));
      for (let i = 0; i < 5; i++) part(mesh(cyl(0.4, 0.4, 0.42, 14), i % 2 ? red : metal, 0, 0.55 + i * 0.42, 0));
      part(mesh(new THREE.SphereGeometry(0.16, 12, 10), M('#6fd8ff', { roughness: 0.2, emissive: '#1f6f8f' }), 0.33, 1.85, 0.12));
      part(mesh(cone(0.4, 0.8, 14), red, 0, 2.84, 0));
      /* torre de montagem */
      g.add(mesh(box(0.1, 2.9, 0.1), wood, -0.78, 1.45, -0.3), mesh(box(0.5, 0.07, 0.07), wood, -0.55, 2.3, -0.3), mesh(box(0.5, 0.07, 0.07), wood, -0.55, 1.2, -0.3));
    });
    rocket.visible = true;

    /* fogueira */
    const fire = add('fire', g => {
      for (let i = 0; i < 7; i++) { const a = i / 7 * 6.28; g.add(mesh(new THREE.DodecahedronGeometry(0.09), rock, Math.cos(a) * 0.33, 0.05, Math.sin(a) * 0.33)); }
      for (let i = 0; i < 3; i++) { const l = mesh(cyl(0.045, 0.045, 0.5, 6), trunkMat, 0, 0.1, 0); l.rotation.set(Math.PI / 2.3, 0, 0); l.rotation.y = i * 2.1; l.rotation.order = 'YXZ'; g.add(l); }
    });
    fire.visible = true;
    const flames = [['#ff7a3d', 0.2, 0.6], ['#ffb347', 0.14, 0.45], ['#fff0a8', 0.07, 0.28]].map(([c, r, h]) => { const f = new THREE.Mesh(cone(r, h, 7).translate(0, h / 2, 0), new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0.92 })); f.position.y = 0.08; fire.add(f); return f; });
    const fireLight = new THREE.PointLight('#ff9a4d', 0, 6, 1.6);
    fireLight.position.y = 0.7; fire.add(fireLight);

    add('tent', g => { const t = mesh(cone(0.75, 0.95, 4), M('#f0a35e'), 0, 0.47, 0); t.rotation.y = 0.5; g.add(t); const d = mesh(cone(0.3, 0.55, 3), dark, -0.26, 0.26, 0.22); d.rotation.y = 0.9; g.add(d); });
    add('lake', g => { g.add(mesh(lumpy(cyl(1.2, 1.2, 0.06, 18), 0.12, 3), M('#e9d7a8'), 0, 0.0, 0)); const w = mesh(lumpy(cyl(1.02, 1.02, 0.07, 18), 0.12, 3), M('#58c6e8', { roughness: 0.12, metalness: 0.1 }), 0, 0.02, 0); g.add(w); [[0.35, 0.3], [-0.4, -0.2], [0.1, -0.5]].forEach(([x, z]) => g.add(mesh(cyl(0.13, 0.13, 0.02, 8), M('#5fae63'), x, 0.07, z))); });
    let blades = null;
    add('mill', g => { g.add(mesh(cyl(0.36, 0.55, 1.5, 8), cream, 0, 0.75, 0), mesh(cone(0.46, 0.45, 8), red, 0, 1.72, 0), mesh(box(0.24, 0.4, 0.06), dark, 0, 0.2, 0.52)); blades = new THREE.Group(); for (let i = 0; i < 4; i++) { const b = mesh(box(0.15, 0.85, 0.03).translate(0, 0.5, 0), cream); b.rotation.z = i * Math.PI / 2; blades.add(b); } blades.position.set(0, 1.4, 0.5); g.add(blades); g.rotation.y = 0.25; });
    add('library', g => { g.add(mesh(box(1.5, 0.75, 0.95), cream, 0, 0.38, 0)); const roof = mesh(cyl(0.72, 0.72, 1.65, 3), M('#7f6bd6'), 0, 0.98, 0); roof.rotation.set(0, 0, Math.PI / 2); roof.rotation.x = Math.PI / 6; roof.scale.z = 0.95; g.add(roof, mesh(box(0.26, 0.46, 0.05), wood, 0, 0.23, 0.49)); [-0.48, 0.48].forEach(x => g.add(new THREE.Mesh(box(0.26, 0.26, 0.05), glow).translateX(x).translateY(0.42).translateZ(0.48))); });
    add('scope', g => { for (let i = 0; i < 3; i++) { const l = mesh(cyl(0.025, 0.025, 0.7, 5), wood, Math.cos(i * 2.1) * 0.13, 0.33, Math.sin(i * 2.1) * 0.13); l.rotation.set(Math.sin(i * 2.1) * -0.35, 0, Math.cos(i * 2.1) * 0.35); g.add(l); } const t = mesh(cyl(0.09, 0.12, 0.75, 10), metal, 0, 0.8, 0); t.rotation.z = -0.85; g.add(t); });
    add('lamps', g => { [[0.1, 0.9], [-0.9, 0.35], [1.6, 0.4], [-0.6, -1.4]].forEach(([x, z]) => { g.add(mesh(cyl(0.025, 0.035, 0.75, 6), dark, x, 0.37, z)); const b = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 6), glow); b.position.set(x, 0.8, z); g.add(b); }); });
    add('balloon', g => { const c = new THREE.SphereGeometry(0.75, 12, 10); c.scale(1, 1.12, 1); g.add(mesh(c, M('#ff8fb8')), mesh(new THREE.TorusGeometry(0.72, 0.09, 6, 18).rotateX(Math.PI / 2), M('#ffe08a')), mesh(box(0.3, 0.24, 0.3), wood, 0, -1.25, 0)); [[-1, -1], [1, 1], [-1, 1], [1, -1]].forEach(([x, z]) => g.add(mesh(cyl(0.01, 0.01, 0.5, 4), dark, x * 0.13, -0.95, z * 0.13))); });
    add('moon', g => g.add(mesh(new THREE.IcosahedronGeometry(0.62, 1), M('#cfc6ff', { emissive: '#7a6bd0', emissiveIntensity: 0.5 }))));
    let tail = null;
    add('whale', g => { const b = new THREE.SphereGeometry(0.8, 14, 10); b.scale(1.5, 0.75, 0.85); g.add(mesh(b, M('#5f8fe8'))); const belly = new THREE.SphereGeometry(0.76, 14, 8); belly.scale(1.42, 0.6, 0.8); g.add(mesh(belly, M('#dbe8ff'), 0.05, -0.16, 0)); [1, -1].forEach(s => { g.add(mesh(new THREE.SphereGeometry(0.05, 8, 6), dark, 0.88, 0.02, 0.5 * s)); const f = mesh(box(0.42, 0.06, 0.5), M('#4d79cc'), 0.15, -0.28, 0.72 * s); f.rotation.x = 0.4 * s; g.add(f); }); tail = new THREE.Group(); tail.position.x = -1.05; tail.add(mesh(cone(0.3, 0.8, 8).rotateZ(Math.PI / 2), M('#5f8fe8'), -0.25, 0.05, 0), mesh(box(0.34, 0.07, 1.0), M('#4d79cc'), -0.62, 0.1, 0)); g.add(tail); });

    /* ---------------- mascote ---------------- */
    const pet = new THREE.Group();
    const skin = M('#8ff0e0', { flatShading: false, roughness: 0.55 });
    const bodyG = new THREE.SphereGeometry(0.42, 22, 16); bodyG.scale(1, 0.98, 0.95);
    const body = mesh(bodyG, skin, 0, 0.42, 0);
    pet.add(body);
    const ink = new THREE.MeshBasicMaterial({ color: '#18343a' });
    const eyes = [-1, 1].map(s => { const e = new THREE.Mesh(new THREE.SphereGeometry(0.052, 10, 8), ink); e.position.set(0.14 * s, 0.5, 0.375); pet.add(e); return e; });
    [-1, 1].forEach(s => { const c = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 6), new THREE.MeshBasicMaterial({ color: '#ff9cc0' })); c.scale.set(1.2, 0.6, 0.4); c.position.set(0.235 * s, 0.405, 0.335); pet.add(c); });
    const mouth = new THREE.Mesh(new THREE.TorusGeometry(0.05, 0.013, 6, 12, Math.PI), ink); mouth.position.set(0, 0.42, 0.4); pet.add(mouth);
    const leaf = new THREE.Group(); leaf.position.y = 0.82;
    const petLeaf = M('#6dd68f', { flatShading: false, side: THREE.DoubleSide });
    leaf.add(mesh(cyl(0.02, 0.025, 0.2, 6), petLeaf, 0, 0.08, 0));
    [-1, 1].forEach(s => { const l = new THREE.SphereGeometry(0.15, 10, 8); l.scale(1.25, 0.28, 0.7); const k = mesh(l, petLeaf, 0.15 * s, 0.22, 0); k.rotation.z = 0.5 * s; leaf.add(k); });
    pet.add(leaf);
    pet.position.set(SPOT.pet[0], 0, SPOT.pet[1]);
    root.add(pet);

    /* ---------------- nuvens, chuva e vaga-lumes ---------------- */
    const cloudMat = M('#ffffff', { transparent: true, opacity: 0.92 });
    const clouds = [[-3.5, 4.4, -2, 1], [3.4, 5.0, -1.2, 0.8], [0.4, 5.5, 2.6, 0.65]].map(([x, y, z, s]) => { const g = new THREE.Group(); [[0, 0, 0.55], [0.55, -0.05, 0.4], [-0.55, -0.08, 0.38], [0.15, 0.24, 0.36]].forEach(([a, b, r]) => { const m = mesh(new THREE.IcosahedronGeometry(r, 1), cloudMat, a, b, 0); m.castShadow = false; g.add(m); }); g.scale.setScalar(s); g.position.set(x, y, z); g.userData.x = x; root.add(g); return g; });
    const ptsGeo = (n, f) => { const p = new Float32Array(n * 3); for (let i = 0; i < n; i++) p.set(f(i), i * 3); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); return g; };
    const rr = rng(5);
    const rain = new THREE.Points(ptsGeo(220, () => [(rr() - 0.5) * 9, rr() * 5, (rr() - 0.5) * 9]), new THREE.PointsMaterial({ color: '#9fc4ff', size: 0.06, transparent: true, opacity: 0.65 }));
    const flies = new THREE.Points(ptsGeo(40, () => { const a = rr() * 6.28, d = 1 + rr() * 3.6; return [Math.cos(a) * d, 0.3 + rr() * 1.6, Math.sin(a) * d]; }), new THREE.PointsMaterial({ color: '#ffe89a', size: 0.09, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false }));
    root.add(rain, flies);

    /* ---------------- estado visual ---------------- */
    let D = { vit: 70, trees: 2, flowers: 0, rocket: 0, streak: 0, has: {}, mood: 'calm' }, first = true, jump = 0;
    const appear = {};                        // construção → escala atual (animação de surgir)
    function paint() {
      const v = Math.min(1, D.vit / 85), h = new Date().getHours();
      const night = h < 6 || h >= 19, dusk = !night && (h < 8 || h >= 17);
      sun.color.set(night ? '#8fa8ff' : dusk ? '#ffb27a' : '#fff1d6');
      sun.intensity = (night ? 1.1 : 2.6) * (0.65 + 0.35 * v);
      hemi.intensity = night ? 0.95 : 1.5;
      hemi.color.set(night ? '#7f8fd8' : '#cfe8ff');
      sun.position.set(night ? -5 : 5, 9, 4);
      grass.color.set('#a08a5c').lerp(col.set('#5fbf74'), v);
      petLeaf.color.set('#b08a4a').lerp(col.set('#6dd68f'), v);
      cloudMat.color.set('#8a8fa6').lerp(col.set(night ? '#aab3e0' : '#ffffff'), v);
      rain.visible = D.vit < 35;
      flies.visible = night && D.vit >= 35;
      for (let i = 0; i < 70; i++) {
        const s = treeSpots[i]; if (!s) continue;
        col.setHSL((0.09 + 0.27 * v) + (s.k - 0.5) * 0.05, 0.3 + 0.2 * v, 0.36 + s.k * 0.12);
        lower.setColorAt(i, col); upper.setColorAt(i, col.offsetHSL(0, 0, 0.05));
      }
      for (let i = 0; i < 140; i++) petals.setColorAt(i, col.copy(FLOWERS[i % FLOWERS.length]).lerp(new THREE.Color('#8a7a62'), 1 - v));
      [lower, upper, petals].forEach(m => { if (m.instanceColor) m.instanceColor.needsUpdate = true; });
      const live = Math.min(rocketParts.length, Math.floor(D.rocket * rocketParts.length + 1e-6));
      rocketParts.forEach((p, i) => { p.visible = i < live; });
      const sad = D.mood === 'sad';
      mouth.rotation.z = sad ? 0 : Math.PI;
      mouth.position.y = sad ? 0.37 : 0.43;
      eyes.forEach(e => { e.scale.y = D.mood === 'happy' ? 0.45 : D.mood === 'sleepy' ? 0.15 : 1; });
    }
    function plant(list, meshes, n, t) {
      list.forEach((s, i) => {
        const k = Math.max(0, Math.min(1, n - i)) * s.s;
        obj.position.set(s.x, 0, s.z);
        obj.rotation.set(reduced ? 0 : Math.sin(t * 1.3 + s.x * 2) * 0.025, s.a, reduced ? 0 : Math.cos(t * 1.1 + s.z * 2) * 0.025);
        obj.scale.setScalar(k || 0.0001);
        obj.updateMatrix();
        meshes.forEach(m => m.setMatrixAt(i, obj.matrix));
      });
      meshes.forEach(m => { m.instanceMatrix.needsUpdate = true; });
    }

    let host = null, visible = true, t = 0, last = 0;
    const ro = new ResizeObserver(size), io = new IntersectionObserver(e => { visible = e[e.length - 1].isIntersecting; run(); });
    document.addEventListener('visibilitychange', run);
    function size() {
      if (!host) return;
      const w = host.clientWidth, h = host.clientHeight;
      if (!w || !h) return;
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.fov = w / h < 1 ? 50 : 36;
      camera.updateProjectionMatrix();
      renderer.render(scene, camera);
    }
    function run() { last = performance.now(); renderer.setAnimationLoop(host && visible && !document.hidden ? frame : null); }
    function frame(now) {
      const dt = Math.min(0.05, (now - last) / 1000); last = now; t += dt;
      const amp = reduced ? 0 : 1;
      root.position.y = Math.sin(t * 0.6) * 0.08 * amp;
      floaters.forEach((f, i) => { f.position.y = f.userData.y + Math.sin(t * 0.8 + i * 2) * 0.12 * amp; });
      clouds.forEach((c, i) => { c.position.x = c.userData.x + Math.sin(t * 0.12 + i) * 1.2 * amp; });
      grown.trees += (D.trees - grown.trees) * Math.min(1, dt * 1.6);
      grown.flowers += (D.flowers - grown.flowers) * Math.min(1, dt * 1.6);
      if (D.trees - grown.trees < 0.02) grown.trees = D.trees;
      if (D.flowers - grown.flowers < 0.02) grown.flowers = D.flowers;
      plant(treeSpots, [trunks, lower, upper], grown.trees, t);
      plant(flowerSpots, [petals, stems], grown.flowers, t);
      Object.keys(things).forEach(id => {
        if (id === 'rocket' || id === 'fire') return;
        const on = !!D.has[id];
        appear[id] = appear[id] == null ? (on && first ? 1 : 0) : appear[id] + ((on ? 1 : 0) - appear[id]) * Math.min(1, dt * 4);
        things[id].visible = appear[id] > 0.02;
        things[id].scale.setScalar(Math.max(0.001, appear[id]));
      });
      first = false;
      if (blades) blades.rotation.z = -t * (0.3 + D.vit / 100) * (amp || 0);
      things.balloon.position.set(-4.2 + Math.sin(t * 0.15) * 0.7 * amp, 4.0 + Math.sin(t * 0.5) * 0.2 * amp, 1.6);
      things.moon.position.set(3.4, 6.6, -4.5);
      const wa = t * 0.12 * (amp || 0) + 2;
      things.whale.position.set(Math.cos(wa) * 7, 3.2 + Math.sin(t * 0.4) * 0.35 * amp, Math.sin(wa) * 7);
      things.whale.rotation.y = -wa - Math.PI / 2;
      if (tail) tail.rotation.z = Math.sin(t * 1.8) * 0.22 * amp;
      /* fogueira: tamanho pela sequência */
      const f = D.streak > 0 ? 0.55 + Math.min(1, D.streak / 30) * 1.1 : 0;
      flames.forEach((m, i) => { m.visible = f > 0; m.scale.set(f, f * (1 + Math.sin(t * (9 + i * 3)) * 0.13 * amp), f); m.rotation.y = t * (1 + i); });
      fireLight.intensity = f * (5 + Math.sin(t * 11) * 0.7 * amp);
      if (rain.visible) { const p = rain.geometry.attributes.position; for (let i = 0; i < p.count; i++) { let y = p.getY(i) - dt * 5; if (y < 0) y += 5; p.setY(i, y); } p.needsUpdate = true; }
      flies.position.y = Math.sin(t * 0.7) * 0.15; flies.rotation.y = t * 0.03;
      /* mascote */
      const hop = jump > 0 ? Math.abs(Math.sin(jump * Math.PI * 2)) * 0.6 : 0;
      jump = Math.max(0, jump - dt * 0.7);
      const bounce = D.mood === 'happy' ? Math.abs(Math.sin(t * 3.2)) * 0.12 : 0;
      pet.position.y = (bounce + hop) * amp;
      const br = 1 + Math.sin(t * 2.2) * 0.02 * amp;
      body.scale.set(1 / br, br, 1 / br);
      leaf.rotation.z = (D.mood === 'sad' ? 0.95 : 0) + Math.sin(t * 1.9) * 0.1 * amp;
      pet.rotation.y = Math.atan2(camera.position.x - pet.position.x, camera.position.z - pet.position.z) + Math.sin(t * 0.5) * 0.2 * amp;
      controls.update();
      renderer.render(scene, camera);
    }

    /* toque no mascote (sem confundir com arrastar) */
    const ray = new THREE.Raycaster(), at = new THREE.Vector2();
    let down = null;
    const hit = e => { const r = canvas.getBoundingClientRect(); at.set((e.clientX - r.left) / r.width * 2 - 1, -(e.clientY - r.top) / r.height * 2 + 1); ray.setFromCamera(at, camera); return ray.intersectObject(pet, true).length > 0; };
    canvas.addEventListener('pointerdown', e => { down = [e.clientX, e.clientY]; controls.autoRotate = false; });
    canvas.addEventListener('pointerup', e => { if (down && Math.hypot(e.clientX - down[0], e.clientY - down[1]) < 6 && hit(e)) { jump = 1; if (window.FX) window.FX.burst(e.clientX, e.clientY, { count: 14, power: 4 }); } down = null; });
    canvas.addEventListener('pointermove', e => { if (e.pointerType === 'mouse' && !e.buttons) canvas.style.cursor = hit(e) ? 'pointer' : 'grab'; });

    const update = d => { D = d; paint(); };
    return {
      mount(h, d) { if (host) { ro.unobserve(host); io.unobserve(host); } host = h; host.prepend(canvas); update(d); ro.observe(host); io.observe(host); size(); run(); },
      update,
      unmount() { if (host) { ro.unobserve(host); io.unobserve(host); } host = null; canvas.remove(); run(); },
      cheer() { jump = 1; }
    };
  }
})();
