import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';

/* =========================================================
   VEIO TRAIDOR — jogo de túneis com papéis secretos, em 3D
   ========================================================= */

// ---------- utilidades ----------
const $ = (s) => document.querySelector(s);
const N = 0, E = 1, S = 2, W = 3;
const DX = [0, 1, 0, -1], DY = [-1, 0, 1, 0];
const OPP = (d) => (d + 2) % 4;
const key = (x, y) => x + ',' + y;
const rotSides = (s, r) => { const o = [0, 0, 0, 0]; for (let i = 0; i < 4; i++) o[(i + r) % 4] = s[i]; return o; };
function rng(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
function shuffle(a) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
const ease = {
  outCubic: (t) => 1 - Math.pow(1 - t, 3),
  inOut: (t) => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2,
  outBounce: (t) => { const n = 7.5625, d = 2.75; if (t < 1 / d) return n * t * t; if (t < 2 / d) return n * (t -= 1.5 / d) * t + .75; if (t < 2.5 / d) return n * (t -= 2.25 / d) * t + .9375; return n * (t -= 2.625 / d) * t + .984375; },
  outBack: (t) => { const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2); },
};

const TOOLS = { pick: { name: 'Picareta', icon: '⛏️' }, lamp: { name: 'Lanterna', icon: '🏮' }, cart: { name: 'Carrinho', icon: '🛒' } };
const COLORS = ['#ff9f43', '#54a0ff', '#5dff9a', '#ff6b9d', '#c56cf0', '#feca57', '#48dbfb', '#ff4757', '#a3cb38', '#e0e0e0'];
const BOUNDS = { x0: -5, x1: 13, y0: -6, y1: 6 };
const GOAL_X = 8, GOAL_YS = [-2, 0, 2];

// ---------- som (Web Audio sintetizado) ----------
let actx = null, muted = false;
function ac() { if (!actx) actx = new (window.AudioContext || window.webkitAudioContext)(); if (actx.state === 'suspended') actx.resume(); return actx; }
function tone(f, dur, type = 'sine', vol = .2, slide = 0, delay = 0) {
  if (muted) return; const a = ac(), t = a.currentTime + delay;
  const o = a.createOscillator(), g = a.createGain(); o.type = type; o.frequency.setValueAtTime(f, t);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(20, f + slide), t + dur);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
  o.connect(g).connect(a.destination); o.start(t); o.stop(t + dur + .05);
}
function noise(dur, vol = .3, freq = 1000, delay = 0) {
  if (muted) return; const a = ac(), t = a.currentTime + delay;
  const b = a.createBuffer(1, a.sampleRate * dur, a.sampleRate), d = b.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const s = a.createBufferSource(); s.buffer = b; const f = a.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = freq;
  const g = a.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
  s.connect(f).connect(g).connect(a.destination); s.start(t);
}
const sfx = {
  click: () => tone(900, .05, 'square', .04),
  select: () => { tone(500, .07, 'triangle', .1); tone(750, .08, 'triangle', .08, 0, .05); },
  rotate: () => { noise(.08, .15, 2500); tone(300, .06, 'triangle', .06, 120); },
  place: () => { noise(.3, .6, 500); tone(110, .25, 'sine', .5, -60); },
  bad: () => { tone(160, .14, 'square', .08); tone(120, .2, 'square', .08, 0, .1); },
  clank: () => { tone(420, .2, 'square', .12, -250); noise(.15, .3, 4000); tone(1300, .3, 'sine', .05, 0, .02); },
  fix: () => { [523, 659, 784].forEach((f, i) => tone(f, .18, 'triangle', .1, 0, i * .07)); },
  rumble: () => { noise(1.4, .8, 250); noise(.6, .5, 900, .1); tone(55, 1.2, 'sawtooth', .12, -25); },
  flip: () => { noise(.25, .25, 1800); tone(600, .15, 'sine', .06, 400); },
  draw: () => { noise(.12, .12, 3000); tone(700, .08, 'sine', .05, 300); },
  gold: () => { [523, 659, 784, 1047, 1319, 1568].forEach((f, i) => tone(f, .5, 'triangle', .12, 0, i * .09)); },
  stone: () => { tone(200, .4, 'sine', .15, -100); noise(.3, .3, 700); },
  lose: () => { [392, 349, 311, 233].forEach((f, i) => tone(f, .45, 'sawtooth', .07, 0, i * .22)); },
};

// ---------- three.js: cena ----------
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.45;
$('#stage').appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x0a0705);
scene.fog = new THREE.FogExp2(0x0a0705, 0.03);
const camera = new THREE.PerspectiveCamera(45, innerWidth / innerHeight, .1, 200);
const CAM_HOME = { pos: new THREE.Vector3(3.2, 8.5, 8), target: new THREE.Vector3(4, 0, 0) };
camera.position.copy(CAM_HOME.pos);
const controls = new OrbitControls(camera, renderer.domElement);
controls.target.copy(CAM_HOME.target); controls.enableDamping = true; controls.dampingFactor = .08;
controls.maxPolarAngle = 1.35; controls.minDistance = 3.5; controls.maxDistance = 30;
controls.mouseButtons = { LEFT: THREE.MOUSE.ROTATE, MIDDLE: THREE.MOUSE.DOLLY, RIGHT: THREE.MOUSE.PAN };
controls.screenSpacePanning = false;

scene.add(new THREE.HemisphereLight(0xb0b8ff, 0x4a3018, 1.0));
const sun = new THREE.DirectionalLight(0xffdcb0, 1.6);
sun.position.set(-3, 16, 7); sun.target.position.set(4, 0, 0);
sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -13, right: 13, top: 11, bottom: -11, near: 2, far: 40 });
sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.02;
scene.add(sun, sun.target);
const handLamp = new THREE.PointLight(0xffa64d, 0, 7, 1.3); scene.add(handLamp);

// ---------- texturas procedurais ----------
function canvasTex(size, draw, repeat = 1) {
  const c = document.createElement('canvas'); c.width = c.height = size; draw(c.getContext('2d'), size);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeat, repeat); t.anisotropy = 4; return t;
}
function rockPaint(base, n, spread) {
  return (g, s) => {
    g.fillStyle = base; g.fillRect(0, 0, s, s);
    for (let i = 0; i < n; i++) {
      const v = (Math.random() - .5) * spread, r = Math.random() * s * .05 + 1;
      g.fillStyle = v > 0 ? `rgba(255,230,200,${v})` : `rgba(0,0,0,${-v})`;
      g.beginPath(); g.arc(Math.random() * s, Math.random() * s, r, 0, 7); g.fill();
    }
    g.strokeStyle = 'rgba(0,0,0,.35)'; g.lineWidth = 1.2;
    for (let i = 0; i < n / 60; i++) { g.beginPath(); let x = Math.random() * s, y = Math.random() * s; g.moveTo(x, y); for (let k = 0; k < 6; k++) { x += (Math.random() - .5) * 30; y += (Math.random() - .5) * 30; g.lineTo(x, y); } g.stroke(); }
  };
}
const TEX = {
  rock: canvasTex(256, rockPaint('#7d6a58', 1600, .28)),
  floor: canvasTex(256, rockPaint('#5a3e2a', 2200, .22)),
  ground: canvasTex(512, rockPaint('#2e2219', 4000, .25), 14),
};
const M = {
  wall: new THREE.MeshStandardMaterial({ map: TEX.rock, color: 0xb8a38c, roughness: .95 }),
  floor: new THREE.MeshStandardMaterial({ map: TEX.floor, color: 0xc89a70, roughness: 1 }),
  rail: new THREE.MeshStandardMaterial({ color: 0xb9c2cc, metalness: .9, roughness: .3 }),
  wood: new THREE.MeshStandardMaterial({ color: 0x7a4a22, roughness: .85 }),
  gold: new THREE.MeshStandardMaterial({ color: 0xffc93c, metalness: 1, roughness: .2, emissive: 0x7a5200, emissiveIntensity: .7 }),
  coal: new THREE.MeshStandardMaterial({ color: 0x3a3a40, roughness: .7, metalness: .2 }),
  ground: new THREE.MeshStandardMaterial({ map: TEX.ground, color: 0x9a8070, roughness: 1 }),
  ghost: new THREE.MeshStandardMaterial({ color: 0x66ff99, emissive: 0x22aa55, emissiveIntensity: .6, transparent: true, opacity: .45, depthWrite: false }),
  iron: new THREE.MeshStandardMaterial({ color: 0x444a52, metalness: .8, roughness: .45 }),
};
const CRYSTAL_COLORS = [0x58d6ff, 0xffa040, 0xc070ff, 0x60ffb0];
const crystalMats = CRYSTAL_COLORS.map((c) => new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: 1.6, roughness: .2, transparent: true, opacity: .9 }));
const G = {
  base: new THREE.BoxGeometry(.96, .08, .96),
  box: new THREE.BoxGeometry(1, 1, 1),
  pebble: new THREE.DodecahedronGeometry(.05, 0),
  crystal: new THREE.OctahedronGeometry(.06, 0),
  nugget: new THREE.IcosahedronGeometry(.055, 0),
};

// chão + área da mina
const ground = new THREE.Mesh(new THREE.PlaneGeometry(90, 90), M.ground);
ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);
(() => {
  const w = BOUNDS.x1 - BOUNDS.x0 + 1, h = BOUNDS.y1 - BOUNDS.y0 + 1;
  const c = document.createElement('canvas'); c.width = w * 32; c.height = h * 32; const g = c.getContext('2d');
  g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(0, 0, c.width, c.height);
  g.strokeStyle = 'rgba(255,190,110,.10)'; g.lineWidth = 1;
  for (let i = 0; i <= w; i++) { g.beginPath(); g.moveTo(i * 32, 0); g.lineTo(i * 32, c.height); g.stroke(); }
  for (let i = 0; i <= h; i++) { g.beginPath(); g.moveTo(0, i * 32); g.lineTo(c.width, i * 32); g.stroke(); }
  g.strokeStyle = 'rgba(255,170,70,.35)'; g.lineWidth = 3; g.strokeRect(1, 1, c.width - 2, c.height - 2);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false }));
  m.rotation.x = -Math.PI / 2; m.position.set((BOUNDS.x0 + BOUNDS.x1) / 2, .005, (BOUNDS.y0 + BOUNDS.y1) / 2); scene.add(m);
})();

// cenário: estalagmites e cristais ao redor
const flickers = [];
(() => {
  const r = rng(42);
  const coneG = new THREE.ConeGeometry(1, 1, 7, 1);
  for (let i = 0; i < 70; i++) {
    let x, z;
    do { x = -14 + r() * 36; z = -15 + r() * 30; } while (x > BOUNDS.x0 - 1.5 && x < BOUNDS.x1 + 1.5 && z > BOUNDS.y0 - 1.5 && z < BOUNDS.y1 + 1.5);
    const h = .8 + r() * 3.5, w = .25 + r() * .6;
    const m = new THREE.Mesh(coneG, M.wall); m.scale.set(w, h, w); m.position.set(x, h / 2, z); m.rotation.y = r() * 6;
    m.castShadow = true; m.receiveShadow = true; scene.add(m);
    if (r() < .35) {
      const cm = crystalMats[Math.floor(r() * crystalMats.length)];
      for (let k = 0; k < 3; k++) {
        const c = new THREE.Mesh(G.crystal, cm); const s = 2 + r() * 4; c.scale.set(s * .6, s * 1.8, s * .6);
        c.position.set(x + (r() - .5) * 1.2, .15, z + (r() - .5) * 1.2); c.rotation.set((r() - .5) * .6, r() * 6, (r() - .5) * .6); scene.add(c);
      }
    }
  }
  // tochas nos cantos
  [[-6, -7], [14, -7], [-6, 7], [14, 7]].forEach(([x, z]) => {
    const post = new THREE.Mesh(G.box, M.wood); post.scale.set(.15, 1.6, .15); post.position.set(x, .8, z); post.castShadow = true; scene.add(post);
    const fl = new THREE.Mesh(new THREE.SphereGeometry(.14, 10, 8), new THREE.MeshBasicMaterial({ color: 0xffb050 })); fl.position.set(x, 1.7, z); scene.add(fl);
    const l = new THREE.PointLight(0xff8a30, 6, 9, 1.4); l.position.set(x, 1.9, z); scene.add(l); flickers.push({ l, fl, base: 6, ph: Math.random() * 10 });
  });
})();

// poeira flutuante
const motes = (() => {
  const n = 500, pos = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { pos[i * 3] = -8 + Math.random() * 24; pos[i * 3 + 1] = Math.random() * 6; pos[i * 3 + 2] = -9 + Math.random() * 18; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const p = new THREE.Points(g, new THREE.PointsMaterial({ color: 0xffd9a0, size: .04, transparent: true, opacity: .55, depthWrite: false, blending: THREE.AdditiveBlending }));
  scene.add(p); return p;
})();

// ---------- construtores 3D ----------
function shadowAll(o, cast = true) { o.traverse((m) => { if (m.isMesh) { m.castShadow = cast; m.receiveShadow = true; } }); }

function buildTile(sides, link, seed) {
  const g = new THREE.Group(), r = rng(seed * 9973 + 17);
  const base = new THREE.Mesh(G.base, M.floor); base.position.y = .04; g.add(base);
  const SZ = .32;
  const openAt = (i, j) => (i === 0 && j === 0) ? link : (i === 0 && j === -1) ? sides[N] : (i === 1 && j === 0) ? sides[E] : (i === 0 && j === 1) ? sides[S] : (i === -1 && j === 0) ? sides[W] : false;
  for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) {
    if (openAt(i, j)) continue;
    const h = .2 + r() * .16;
    const m = new THREE.Mesh(G.box, M.wall);
    m.scale.set(SZ * (.97 + r() * .05), h, SZ * (.97 + r() * .05)); m.position.set(i * SZ, .08 + h / 2, j * SZ); m.rotation.y = (r() - .5) * .1;
    g.add(m);
    if (r() < .6) { const p = new THREE.Mesh(G.pebble, M.wall); p.position.set(i * SZ + (r() - .5) * .18, .08 + h + .02, j * SZ + (r() - .5) * .18); p.scale.setScalar(.8 + r() * 1.4); p.rotation.set(r() * 3, r() * 3, 0); g.add(p); }
    if (r() < .16) { const c = new THREE.Mesh(G.crystal, crystalMats[Math.floor(r() * 4)]); c.scale.set(.9, 2.2, .9); c.position.set(i * SZ + (r() - .5) * .15, .08 + h + .08, j * SZ + (r() - .5) * .15); c.rotation.z = (r() - .5) * .5; g.add(c); }
  }
  // trilhos + dormentes
  for (let d = 0; d < 4; d++) {
    if (!sides[d]) continue;
    const a = link ? 0 : .16, b = .48, len = b - a, mid = (a + b) / 2;
    const dx = DX[d], dz = DY[d], px = -dz, pz = dx;
    for (const off of [-.07, .07]) {
      const rl = new THREE.Mesh(G.box, M.rail);
      if (dx) rl.scale.set(len, .02, .022); else rl.scale.set(.022, .02, len);
      rl.position.set(dx * mid + px * off, .1, dz * mid + pz * off); g.add(rl);
    }
    for (let t = a + .05; t < b; t += .11) {
      const sl = new THREE.Mesh(G.box, M.wood);
      if (dx) sl.scale.set(.04, .015, .22); else sl.scale.set(.22, .015, .04);
      sl.position.set(dx * t, .088, dz * t); g.add(sl);
    }
    if (!link) { // entulho no fim do beco
      for (let k = 0; k < 4; k++) { const p = new THREE.Mesh(G.pebble, M.wall); p.scale.setScalar(1.2 + r() * 1.5); p.position.set(dx * (.2 + r() * .06) + (r() - .5) * .14 * px, .12, dz * (.2 + r() * .06) + (r() - .5) * .14 * pz); g.add(p); }
    }
  }
  if (link) { const sl = new THREE.Mesh(G.box, M.wood); sl.scale.set(.2, .016, .2); sl.position.y = .087; g.add(sl); }
  shadowAll(g);
  return g;
}

function buildStart() {
  const g = buildTile([1, 1, 1, 1], true, 1);
  const post = (x, z) => { const p = new THREE.Mesh(G.box, M.wood); p.scale.set(.07, 1.1, .07); p.position.set(x, .6, z); g.add(p); };
  post(-.38, -.38); post(.38, -.38); post(-.38, .38); post(.38, .38);
  const beam = (rx, z) => { const b = new THREE.Mesh(G.box, M.wood); b.scale.set(.86, .07, .07); b.position.set(0, 1.15, z); g.add(b); };
  beam(0, -.38); beam(0, .38);
  const wheel = new THREE.Mesh(new THREE.TorusGeometry(.18, .03, 8, 20), M.iron); wheel.position.set(0, 1.28, 0); g.add(wheel);
  const axle = new THREE.Mesh(G.box, M.iron); axle.scale.set(.04, .04, .8); axle.position.set(0, 1.15, 0); g.add(axle);
  // carrinho
  const cart = new THREE.Group();
  const body = new THREE.Mesh(G.box, M.iron); body.scale.set(.26, .14, .2); body.position.y = .2; cart.add(body);
  const ore = new THREE.Mesh(G.box, M.coal); ore.scale.set(.22, .05, .16); ore.position.y = .28; cart.add(ore);
  for (const [x, z] of [[-.09, -.08], [.09, -.08], [-.09, .08], [.09, .08]]) { const w = new THREE.Mesh(new THREE.CylinderGeometry(.04, .04, .02, 10), M.iron); w.rotation.x = Math.PI / 2; w.position.set(x, .13, z); cart.add(w); }
  cart.position.set(.24, 0, 0); g.add(cart); g.userData.cart = cart;
  // lampião
  const glow = new THREE.Mesh(new THREE.SphereGeometry(.06, 10, 8), new THREE.MeshBasicMaterial({ color: 0xffd080 })); glow.position.set(0, .98, 0); g.add(glow);
  const l = new THREE.PointLight(0xffb060, 4, 5, 1.4); l.position.set(0, .95, 0); g.add(l); flickers.push({ l, fl: glow, base: 4, ph: 2 });
  shadowAll(g);
  return g;
}

function runeTexture() {
  return canvasTex(256, (g, s) => {
    const gr = g.createRadialGradient(s / 2, s / 2, 10, s / 2, s / 2, s * .7); gr.addColorStop(0, '#3b2050'); gr.addColorStop(1, '#120a18');
    g.fillStyle = gr; g.fillRect(0, 0, s, s);
    rockPaint('rgba(0,0,0,0)', 500, .25)(g, s);
    g.strokeStyle = '#c99bff'; g.lineWidth = 6; g.strokeRect(14, 14, s - 28, s - 28);
    g.font = 'bold 150px Georgia,serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#e8c8ff';
    g.shadowColor = '#b060ff'; g.shadowBlur = 25; g.fillText('?', s / 2, s / 2 + 8);
  });
}
const runeTex = runeTexture();
function buildGoal(gold, idx, sides) {
  const g = new THREE.Group();
  const hidden = new THREE.Group();
  const side = new THREE.MeshStandardMaterial({ color: 0x2a1a35, roughness: .9 });
  const top = new THREE.MeshStandardMaterial({ map: runeTex, emissive: 0xffffff, emissiveMap: runeTex, emissiveIntensity: .5, roughness: .6 });
  const slab = new THREE.Mesh(new THREE.BoxGeometry(.96, .3, .96), [side, side, top, side, side, side]); slab.position.y = .15; hidden.add(slab);
  hidden.userData.topMat = top;
  const content = buildTile(sides, true, 900 + idx);
  const pile = new THREE.Group(); const r = rng(77 + idx);
  const n = gold ? 26 : 14;
  for (let i = 0; i < n; i++) {
    const a = r() * Math.PI * 2, rad = r() * .15, h = (1 - rad / .15) * .14;
    const m = new THREE.Mesh(gold ? G.nugget : G.pebble, gold ? M.gold : M.coal);
    m.scale.setScalar(gold ? .8 + r() * .8 : 1.5 + r() * 1.5);
    m.position.set(Math.cos(a) * rad, .12 + h + r() * .05, Math.sin(a) * rad); m.rotation.set(r() * 3, r() * 3, r() * 3); pile.add(m);
  }
  content.add(pile);
  if (gold) { const l = new THREE.PointLight(0xffc040, 0, 3, 1.5); l.position.y = .6; content.add(l); content.userData.light = l; }
  shadowAll(content); shadowAll(hidden);
  content.visible = false;
  g.add(hidden, content); g.userData = { hidden, content };
  return g;
}

function makeGhost(sides, link) {
  const g = buildTile(sides, link, 3);
  g.traverse((m) => { if (m.isMesh) { m.material = M.ghost; m.castShadow = false; m.receiveShadow = false; } });
  return g;
}

// ---------- animações ----------
const tweens = [];
function tween(dur, fn, done, ef = (t) => t) { const tw = { t: 0, dur, fn, done, ef }; tweens.push(tw); fn(ef(0)); return tw; }
const wait = (s) => new Promise((res) => tween(s, () => { }, res));
let shake = 0;
const particles = [];
let dotTex = canvasTex(64, (g, s) => { const gr = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, s, s); });
function burst(pos, { n = 40, color = 0xc8a080, speed = 2, up = 1.5, life = 1.2, size = .12, grav = -3, add = false } = {}) {
  const p = new Float32Array(n * 3), v = [];
  for (let i = 0; i < n; i++) {
    p[i * 3] = pos.x + (Math.random() - .5) * .5; p[i * 3 + 1] = pos.y + Math.random() * .2; p[i * 3 + 2] = pos.z + (Math.random() - .5) * .5;
    const a = Math.random() * 6.283, s = Math.random() * speed; v.push(Math.cos(a) * s, Math.random() * up + .2, Math.sin(a) * s);
  }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(p, 3));
  const mat = new THREE.PointsMaterial({ color, size, map: dotTex, transparent: true, depthWrite: false, blending: add ? THREE.AdditiveBlending : THREE.NormalBlending });
  const pts = new THREE.Points(geo, mat); scene.add(pts);
  particles.push({ kind: 'pts', obj: pts, v, life, t: 0, grav });
}
function debris(pos, n = 14) {
  for (let i = 0; i < n; i++) {
    const m = new THREE.Mesh(G.box, M.wall); const s = .06 + Math.random() * .12; m.scale.set(s, s, s);
    m.position.set(pos.x + (Math.random() - .5) * .7, .2 + Math.random() * .3, pos.z + (Math.random() - .5) * .7); m.castShadow = true; scene.add(m);
    particles.push({ kind: 'mesh', obj: m, v: new THREE.Vector3((Math.random() - .5) * 4, 2 + Math.random() * 3, (Math.random() - .5) * 4), spin: new THREE.Vector3(Math.random() * 8, Math.random() * 8, 0), life: 1.6, t: 0, grav: -12, s });
  }
}
function flyCardFromDeck() {
  const m = new THREE.Mesh(new THREE.BoxGeometry(.5, .02, .72), new THREE.MeshStandardMaterial({ map: cardBackTex, emissive: 0x332211 }));
  m.position.copy(deckMesh.position).add(new THREE.Vector3(0, deckMesh.scale.y + .1, 0)); scene.add(m);
  const from = m.position.clone();
  tween(.6, (k) => {
    const to = camera.position.clone().add(new THREE.Vector3(0, -2.5, 0).applyQuaternion(camera.quaternion)).lerp(camera.position, .3);
    m.position.lerpVectors(from, to, k); m.position.y += Math.sin(k * Math.PI) * 1.5; m.rotation.x = k * 4; m.rotation.z = k * 2;
    m.material.opacity = 1 - k; m.material.transparent = true;
  }, () => { scene.remove(m); m.geometry.dispose(); m.material.dispose(); }, ease.inOut);
}

// ---------- baralho 3D ----------
const cardBackTex = canvasTex(128, (g, s) => {
  g.fillStyle = '#3a2414'; g.fillRect(0, 0, s, s);
  for (let i = -s; i < s * 2; i += 14) { g.strokeStyle = '#4c301b'; g.lineWidth = 6; g.beginPath(); g.moveTo(i, 0); g.lineTo(i + s, s); g.stroke(); }
  g.strokeStyle = '#ffb347'; g.lineWidth = 5; g.strokeRect(6, 6, s - 12, s - 12);
  g.font = '60px serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('⛏', s / 2, s / 2 + 4);
});
const pileSide = new THREE.MeshStandardMaterial({ color: 0xe8dcc0, roughness: .9 });
const pileTop = new THREE.MeshStandardMaterial({ map: cardBackTex, roughness: .7 });
const deckMesh = new THREE.Mesh(new THREE.BoxGeometry(.7, 1, 1), [pileSide, pileSide, pileTop, pileSide, pileSide, pileSide]);
deckMesh.geometry.translate(0, .5, 0); deckMesh.position.set(-3, 0, -4.2); deckMesh.rotation.y = .15; deckMesh.castShadow = true; scene.add(deckMesh);
const discardMesh = new THREE.Mesh(deckMesh.geometry, [pileSide, pileSide, pileTop, pileSide, pileSide, pileSide]);
discardMesh.position.set(-1.8, 0, -4.4); discardMesh.rotation.y = -.25; discardMesh.castShadow = true; scene.add(discardMesh);
function updatePiles() {
  deckMesh.scale.y = Math.max(.001, state.deck.length * .014); deckMesh.visible = state.deck.length > 0;
  discardMesh.scale.y = Math.max(.001, state.discards * .014); discardMesh.visible = state.discards > 0;
}

// marcadores de jogada válida + seletor
const markerGeo = new THREE.PlaneGeometry(.9, .9); markerGeo.rotateX(-Math.PI / 2);
const markerMat = new THREE.MeshBasicMaterial({ color: 0x5dff9a, transparent: true, opacity: .25, depthWrite: false, blending: THREE.AdditiveBlending });
const markers = [];
function setMarkers(list, color = 0x5dff9a) {
  markerMat.color.setHex(color);
  while (markers.length < list.length) { const m = new THREE.Mesh(markerGeo, markerMat); m.position.y = .02; scene.add(m); markers.push(m); }
  markers.forEach((m, i) => { m.visible = i < list.length; if (m.visible) m.position.set(list[i][0], .02, list[i][1]); });
}
const selector = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(1, .5, 1)), new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: .9 }));
selector.position.y = .25; selector.visible = false; scene.add(selector);

// ---------- estado do jogo ----------
const state = { players: [], deck: [], board: new Map(), cur: 0, phase: 'setup', sel: null, rot: 0, acted: false, peek: null, seen: new Set(), discards: 0, log: [], spare: null, hover: null };
let lastNames = [];

function buildDeck() {
  const d = []; let id = 1;
  const P = (name, sides, link, n) => { for (let i = 0; i < n; i++) d.push({ id: id++, kind: 'path', name, sides, link }); };
  // 40 túneis (31 normais + 9 becos). Só giram 180°, então cada orientação conta.
  P('Cruzamento', [1, 1, 1, 1], true, 5);
  P('Bifurcação', [1, 1, 1, 0], true, 5); P('Bifurcação', [1, 1, 0, 1], true, 5);
  P('Reta', [1, 0, 1, 0], true, 4); P('Reta', [0, 1, 0, 1], true, 3);
  P('Curva', [1, 1, 0, 0], true, 5); P('Curva', [1, 0, 0, 1], true, 4);
  P('Beco', [1, 0, 0, 0], false, 1); P('Beco', [0, 1, 0, 0], false, 1); P('Beco cruzado', [1, 1, 1, 1], false, 1);
  P('Beco em T', [1, 1, 1, 0], false, 1); P('Beco em T', [1, 1, 0, 1], false, 1); P('Beco reto', [1, 0, 1, 0], false, 1);
  P('Beco reto', [0, 1, 0, 1], false, 1); P('Beco curvo', [1, 1, 0, 0], false, 1); P('Beco curvo', [1, 0, 0, 1], false, 1);
  const A = (kind, tools, n) => { for (let i = 0; i < n; i++) d.push({ id: id++, kind, tools }); };
  for (const t of ['pick', 'lamp', 'cart']) { A('break', [t], 3); A('repair', [t], 2); }
  A('repair', ['pick', 'lamp'], 1); A('repair', ['pick', 'cart'], 1); A('repair', ['lamp', 'cart'], 1);
  A('map', [], 6); A('rockfall', [], 3);
  return shuffle(d);
}

const cellAt = (x, y) => state.board.get(key(x, y));
const hiddenGoal = (c) => c && c.type === 'goal' && !c.revealed;
const inBounds = (x, y) => x >= BOUNDS.x0 && x <= BOUNDS.x1 && y >= BOUNDS.y0 && y <= BOUNDS.y1;

function reachable() {
  const seen = new Set([key(0, 0)]), q = [cellAt(0, 0)];
  while (q.length) {
    const c = q.shift();
    for (let d = 0; d < 4; d++) {
      if (!c.sides[d]) continue;
      const nb = cellAt(c.x + DX[d], c.y + DY[d]);
      if (!nb || hiddenGoal(nb) || !nb.sides[OPP(d)] || !nb.link) continue;
      const k = key(nb.x, nb.y); if (!seen.has(k)) { seen.add(k); q.push(nb); }
    }
  }
  return seen;
}
function canPlace(x, y, sides, link, reach = reachable()) {
  if (!inBounds(x, y) || cellAt(x, y)) return false;
  let touches = false;
  for (let d = 0; d < 4; d++) {
    const nb = cellAt(x + DX[d], y + DY[d]);
    if (!nb || hiddenGoal(nb)) continue;
    if (!!nb.sides[OPP(d)] !== !!sides[d]) return false;
    if (sides[d] && reach.has(key(nb.x, nb.y))) touches = true;
  }
  return touches;
}
function validSpots(sides, link) {
  const reach = reachable(), out = [], tried = new Set();
  for (const k of reach) {
    const c = state.board.get(k);
    for (let d = 0; d < 4; d++) {
      const x = c.x + DX[d], y = c.y + DY[d], kk = key(x, y);
      if (tried.has(kk)) continue; tried.add(kk);
      if (canPlace(x, y, sides, link, reach)) out.push([x, y]);
    }
  }
  return out;
}

const curP = () => state.players[state.cur];
const hasBroken = (p) => Object.values(p.broken).some(Boolean);

function log(msg) { state.log.unshift(msg); state.log = state.log.slice(0, 60); renderLog(); }
let toastT;
function toast(msg, bad = false) { const t = $('#toast'); t.textContent = msg; t.className = 'on' + (bad ? ' bad' : ''); clearTimeout(toastT); toastT = setTimeout(() => t.className = '', 2200); if (bad) sfx.bad(); }

// ---------- montar partida ----------
function clearBoard() {
  for (const c of state.board.values()) scene.remove(c.mesh);
  state.board.clear();
}
function addCell(x, y, type, sides, link, mesh, extra = {}) {
  const c = { x, y, type, sides, link, mesh, ...extra };
  mesh.position.set(x, 0, y); scene.add(mesh); state.board.set(key(x, y), c); return c;
}
function startGame(names) {
  lastNames = names.slice();
  state.round = 0; state.log = [];
  state.nuggets = shuffle([...Array(16).fill(1), ...Array(8).fill(2), ...Array(4).fill(3)]);
  state.players = names.map((name, i) => ({ name, gold: 0, color: COLORS[i], hand: [], role: 'min', broken: {} }));
  state.cur = Math.floor(Math.random() * names.length);
  startRound();
}
function startRound() {
  state.round++;
  const n = state.players.length;
  const sabs = { 3: 1, 4: 1, 5: 2, 6: 2, 7: 3, 8: 3, 9: 3, 10: 4 }[n];
  const roles = shuffle([...Array(sabs).fill('sab'), ...Array(n + 1 - sabs).fill('min')]);
  state.spare = roles[n];
  const handSize = n <= 5 ? 6 : n <= 7 ? 5 : 4;
  state.deck = buildDeck(); state.discards = 0; state.seen = new Set(); state.peek = null; state.lastPlacer = null;
  state.players.forEach((p, i) => { p.role = roles[i]; p.hand = state.deck.splice(0, handSize); p.broken = { pick: false, lamp: false, cart: false }; });
  clearBoard();
  addCell(0, 0, 'start', [1, 1, 1, 1], true, buildStart());
  const goldIdx = Math.floor(Math.random() * 3);
  const stoneShapes = shuffle([[1, 0, 0, 1], [1, 1, 0, 0]]);
  GOAL_YS.forEach((y, i) => { const gold = i === goldIdx, base = gold ? [1, 1, 1, 1] : stoneShapes.pop(); addCell(GOAL_X, y, 'goal', base, true, buildGoal(gold, i, base), { gold, base, revealed: false }); });
  // animação de entrada
  [...state.board.values()].forEach((c, i) => { const m = c.mesh; m.position.y = 6; tween(.9, (k) => m.position.y = 6 * (1 - k), null, ease.outBounce); });
  state.phase = 'pass';
  log(`⛏ Rodada ${state.round} de 3 — ${n} jogadores, mão de ${handSize} cartas.`);
  $('#setup').classList.add('hidden'); $('#over').classList.add('hidden'); $('#hud').classList.remove('hidden');
  flyCamHome();
  updatePiles(); renderAll(); showPass();
}

// ---------- fluxo de turno ----------
function showPass() {
  state.phase = 'pass'; deselect();
  $('#passName').textContent = curP().name; $('#pass').classList.remove('hidden');
  $('#rolePeek').classList.add('hidden'); $('#roleTag').classList.add('hidden');
  renderAll();
}
$('#passBtn').onclick = () => {
  sfx.select(); $('#pass').classList.add('hidden');
  const p = curP();
  if (!state.seen.has(state.cur)) { state.seen.add(state.cur); showRole(p); } else beginTurn();
};
function showRole(p) {
  $('#roleName').textContent = p.name;
  const f = $('#roleFront');
  f.className = 'face front ' + p.role;
  f.innerHTML = p.role === 'min'
    ? `<div class="ico">⛏️</div><div class="t" style="color:var(--min)">MINERADOR</div><div class="d">Abra caminho até o ouro. Desconfie de quem joga becos sem saída…</div>`
    : `<div class="ico">🧨</div><div class="t" style="color:var(--sab)">SABOTADOR</div><div class="d">Impeça que achem o ouro até as cartas acabarem. Finja ser minerador!</div>`;
  const flip = $('#flip'); flip.classList.remove('show'); $('#roleOk').disabled = true;
  flip.onclick = () => { if (!flip.classList.contains('show')) { flip.classList.add('show'); sfx.flip(); setTimeout(() => (p.role === 'sab' ? sfx.clank() : sfx.fix()), 500); $('#roleOk').disabled = false; } };
  $('#role').classList.remove('hidden');
}
$('#roleOk').onclick = () => { $('#role').classList.add('hidden'); beginTurn(); };
function beginTurn() {
  state.phase = 'turn'; state.acted = false; state.rot = 0;
  $('#rolePeek').classList.remove('hidden');
  renderAll();
  if (hasBroken(curP())) toast('Você está com ferramenta quebrada: não pode cavar túneis!', false);
}
function afterAction() {
  state.acted = true; deselect();
  const p = curP();
  if (state.deck.length) { p.hand.push(state.deck.pop()); flyCardFromDeck(); setTimeout(sfx.draw, 300); }
  updatePiles(); renderAll();
}
function endTurn() {
  if (!state.acted || state.phase !== 'turn') return;
  sfx.click();
  if (state.peek) { flipGoal(state.peek, false); state.peek = null; }
  if (state.players.every((p) => p.hand.length === 0)) { gameOver('sab'); return; }
  let i = state.cur;
  do { i = (i + 1) % state.players.length; } while (state.players[i].hand.length === 0);
  state.cur = i;
  showPass();
}
$('#endTurn').onclick = endTurn;

// ---------- seleção / ações ----------
function deselect() { state.sel = null; updateGhost(); renderHand(); renderPlayers(); updateModeTip(); }
function selectCard(card) {
  if (state.phase !== 'turn' || state.acted) return;
  if (state.sel === card) { if (card.kind === 'path') rotate(1); return; }
  state.sel = card; state.rot = 0; sfx.select();
  if (card.kind === 'path' && hasBroken(curP())) toast('Ferramenta quebrada! Só dá pra descartar essa carta.', true);
  updateGhost(); renderHand(); renderPlayers(); updateModeTip();
}
function rotate(dir) {
  if (!state.sel || state.sel.kind !== 'path') return;
  state.rot = (state.rot + 2) % 4; sfx.rotate();
  updateGhost(true); renderHand();
}
function updateModeTip() {
  const t = $('#modeTip'), c = state.sel;
  if (!c || state.phase !== 'turn') { t.classList.add('hidden'); return; }
  const msg = {
    path: hasBroken(curP()) ? '🔒 Ferramenta quebrada — descarte ou escolha outra carta' : 'Escolha um quadrado verde no tabuleiro · R / clique direito gira',
    break: `Escolha um jogador para quebrar ${TOOLS[c.tools?.[0]]?.icon || ''}`,
    repair: 'Escolha um jogador para consertar',
    map: 'Clique num destino roxo para espiar em segredo',
    rockfall: 'Clique num túnel para desabar',
  }[c.kind];
  t.textContent = msg; t.classList.remove('hidden');
}

let ghost = null, ghostKey = '';
function updateGhost(animRot = false) {
  const c = state.sel;
  const want = c && c.kind === 'path' && !hasBroken(curP()) ? c.id + ':' : '';
  if (want !== ghostKey) {
    if (ghost) scene.remove(ghost); ghost = null; ghostKey = want;
    if (want) { ghost = makeGhost(c.sides, c.link); ghost.visible = false; ghost.rotation.y = -state.rot * Math.PI / 2; scene.add(ghost); }
  }
  if (ghost && animRot) { const from = ghost.rotation.y, to = -state.rot * Math.PI / 2; let tgt = to; while (tgt - from > Math.PI) tgt -= Math.PI * 2; while (tgt - from < -Math.PI) tgt += Math.PI * 2; tween(.22, (k) => ghost && (ghost.rotation.y = from + (tgt - from) * k), null, ease.outBack); }
  // marcadores
  if (!c || state.phase !== 'turn') setMarkers([]);
  else if (c.kind === 'path' && !hasBroken(curP())) setMarkers(validSpots(rotSides(c.sides, state.rot), c.link));
  else if (c.kind === 'map') setMarkers([...state.board.values()].filter(hiddenGoal).map((g) => [g.x, g.y]), 0xc070ff);
  else if (c.kind === 'rockfall') setMarkers([...state.board.values()].filter((g) => g.type === 'path').map((g) => [g.x, g.y]), 0xff5d5d);
  else setMarkers([]);
}

function playerTargetable(p) {
  const c = state.sel; if (!c || state.acted || state.phase !== 'turn') return false;
  if (c.kind === 'break') return p !== curP() && !p.broken[c.tools[0]];
  if (c.kind === 'repair') return c.tools.some((t) => p.broken[t]);
  return false;
}
function removeFromHand(card) { const h = curP().hand; h.splice(h.indexOf(card), 1); }

function onPlayerClick(i) {
  const p = state.players[i], c = state.sel;
  if (!playerTargetable(p)) { if (c && (c.kind === 'break' || c.kind === 'repair')) toast('Não dá pra usar essa carta nesse jogador.', true); return; }
  const me = curP();
  if (c.kind === 'break') {
    p.broken[c.tools[0]] = true; sfx.clank();
    log(`${me.name} quebrou ${TOOLS[c.tools[0]].icon} ${TOOLS[c.tools[0]].name} de ${p.name}`);
  } else {
    const t = c.tools.find((t) => p.broken[t]); p.broken[t] = false; sfx.fix();
    log(`${me.name} consertou ${TOOLS[t].icon} ${TOOLS[t].name} de ${p === me ? 'si mesmo' : p.name}`);
  }
  removeFromHand(c); state.discards++;
  afterAction();
  const el = document.querySelectorAll('.pl')[i]; if (el) { el.classList.remove('shake'); void el.offsetWidth; el.classList.add('shake'); }
}

function onBoardClick(x, y) {
  if (state.phase !== 'turn' || state.acted || !state.sel) return;
  const c = state.sel, cell = cellAt(x, y);
  if (c.kind === 'path') {
    if (hasBroken(curP())) return toast('Ferramenta quebrada! Conserte antes de cavar.', true);
    const sides = rotSides(c.sides, state.rot);
    if (!canPlace(x, y, sides, c.link)) return toast(cell ? 'Esse lugar já está ocupado.' : 'Não encaixa aqui — os lados precisam combinar e ligar à entrada.', true);
    placeTile(c, x, y, sides);
  } else if (c.kind === 'rockfall') {
    if (!cell || cell.type !== 'path') return toast('Escolha um túnel colocado (não a entrada nem os destinos).', true);
    removeFromHand(c); state.discards++;
    collapse(cell); log(`${curP().name} causou um desabamento 💥`);
    afterAction();
  } else if (c.kind === 'map') {
    if (!hiddenGoal(cell)) return toast('Clique num dos destinos escondidos (roxos).', true);
    removeFromHand(c); state.discards++;
    state.peek = cell; flipGoal(cell, true);
    log(`${curP().name} espiou um destino com o mapa 🗺️`);
    toast(cell.gold ? '✨ Tem OURO aqui!' : '🪨 Só pedra aqui…');
    afterAction();
  } else toast('Essa carta é usada nos jogadores (painel à esquerda).', true);
}

function placeTile(card, x, y, sides) {
  removeFromHand(card);
  const mesh = buildTile(card.sides, card.link, card.id);
  mesh.rotation.y = -state.rot * Math.PI / 2;
  const cell = addCell(x, y, 'path', sides, card.link, mesh);
  mesh.position.y = 2.5; mesh.scale.setScalar(1.15);
  tween(.55, (k) => { mesh.position.y = 2.5 * (1 - k); }, () => {
    sfx.place(); shake = .12; burst(new THREE.Vector3(x, .1, y), { n: 50, color: 0xb59070, speed: 1.6, up: .8, life: 1.1, size: .1, grav: -1 });
    tween(.25, (k) => mesh.scale.setScalar(1.15 - .15 * k), null, ease.outBack);
    checkGoals();
  }, ease.outBounce);
  state.lastPlacer = state.cur;
  log(`${curP().name} cavou um túnel (${card.name})${card.link ? '' : ' 🤨'}`);
  afterAction();
}

function collapse(cell) {
  state.board.delete(key(cell.x, cell.y));
  const m = cell.mesh, p = new THREE.Vector3(cell.x, .2, cell.y);
  sfx.rumble(); shake = .35;
  tween(.35, (k) => { m.position.x = cell.x + Math.sin(k * 60) * .05 * (1 - k); m.position.z = cell.y + Math.cos(k * 50) * .05; }, () => {
    scene.remove(m); debris(p, 18); burst(p, { n: 90, color: 0x9a8270, speed: 2.4, up: 1.8, life: 1.8, size: .16, grav: -.8 });
  });
}

function flipGoal(cell, show, permanent = false) {
  const g = cell.mesh, { hidden, content } = g.userData;
  sfx.flip();
  tween(.9, (k) => {
    g.position.y = Math.sin(k * Math.PI) * 1.3;
    g.rotation.x = (k < .5 ? k : k - 1) * Math.PI;
    const showContent = k >= .5 ? show : !show;
    hidden.visible = !showContent; content.visible = showContent;
  }, () => { g.position.y = 0; g.rotation.x = 0; }, ease.inOut);
  if (show && cell.gold && content.userData.light) tween(.9, (k) => content.userData.light.intensity = k * 3);
}

function checkGoals() {
  const reach = reachable();
  for (const c of [...state.board.values()]) {
    if (!hiddenGoal(c)) continue;
    let hit = false;
    for (let d = 0; d < 4; d++) { const nb = cellAt(c.x + DX[d], c.y + DY[d]); if (nb && reach.has(key(nb.x, nb.y)) && nb.sides[OPP(d)]) hit = true; }
    if (!hit) continue;
    c.revealed = true;
    // vira a carta de destino (0° ou 180°) para encaixar no caminho que chegou, se possível
    const arr = []; for (let d = 0; d < 4; d++) { const nb = cellAt(c.x + DX[d], c.y + DY[d]); if (nb && reach.has(key(nb.x, nb.y)) && nb.sides[OPP(d)]) arr.push(d); }
    const rot = arr.some((d) => c.base[d]) ? 0 : 2;
    c.sides = rotSides(c.base, rot); c.mesh.userData.content.rotation.y = -rot * Math.PI / 2;
    if (c.gold) { state.phase = 'ending'; $('#rolePeek').classList.add('hidden'); renderAll(); }
    if (state.peek === c) state.peek = null; // já revelado de verdade
    else flipGoal(c, true);
    setTimeout(() => {
      if (c.gold) {
        sfx.gold(); burst(new THREE.Vector3(c.x, .4, c.y), { n: 160, color: 0xffd050, speed: 2.5, up: 4, life: 2.5, size: .12, grav: -3, add: true });
        log('✨ O caminho chegou ao OURO!');
        focusCam(c.x, c.y);
        setTimeout(() => gameOver('min'), 2200);
      } else { sfx.stone(); log('🪨 Um destino revelado… era só pedra.'); toast('🪨 Só pedra nesse destino!'); }
    }, 900);
  }
}

function gameOver(winner) {
  state.phase = 'over'; deselect();
  $('#rolePeek').classList.add('hidden'); $('#roleTag').classList.add('hidden'); $('#pass').classList.add('hidden');
  for (const c of state.board.values()) if (hiddenGoal(c)) { c.revealed = true; flipGoal(c, true); }
  if (winner === 'sab') { sfx.lose(); log('🧨 As cartas acabaram. Os sabotadores venceram!'); }
  state.winner = winner; state.roundGold = state.players.map(() => 0);
  state.nextStart = (state.cur + 1) % state.players.length;
  const n = state.players.length;
  if (winner === 'min') {
    // quem achou o ouro compra pepitas (uma por jogador, máx. 9) e escolhe primeiro; depois segue no sentido anti-horário entre os mineradores
    state.offer = state.nuggets.splice(0, Math.min(n, 9)).sort((a, b) => b - a);
    const order = []; const f = state.lastPlacer ?? state.cur;
    for (let k = 0; k < n; k++) { const i = (f - k + n) % n; if (state.players[i].role === 'min') order.push(i); }
    state.chooseOrder = order; state.chooseK = 0;
  } else {
    const sabs = state.players.filter((p) => p.role === 'sab');
    const each = sabs.length === 1 ? 4 : sabs.length <= 3 ? 3 : 2;
    state.players.forEach((p, i) => { if (p.role === 'sab') { p.gold += each; state.roundGold[i] = each; } });
    state.offer = [];
  }
  setTimeout(() => { renderOver(); $('#over').classList.remove('hidden'); }, winner === 'sab' ? 1400 : 300);
  renderAll();
}
function renderOver() {
  const winner = state.winner, last = state.round >= 3, done = !state.offer.length;
  $('#overTitle').innerHTML = (winner === 'min' ? '⛏️ <span style="color:var(--min)">Mineradores venceram!</span>' : '🧨 <span style="color:var(--sab)">Sabotadores venceram!</span>') + `<div style="font-size:15px;opacity:.6;margin-top:4px">Rodada ${state.round} de 3</div>`;
  $('#overSub').textContent = winner === 'min' ? `O ouro foi encontrado${state.lastPlacer != null ? ' por ' + state.players[state.lastPlacer].name : ''}.` : 'As cartas acabaram e ninguém chegou ao ouro.';
  const chooser = done ? null : state.chooseOrder[state.chooseK % state.chooseOrder.length];
  $('#overTable').innerHTML = state.players.map((p, i) => `<tr style="${i === chooser ? 'background:rgba(255,180,60,.12)' : ''}"><td><span style="color:${p.color}">●</span> ${p.name}</td><td>${p.role === 'min' ? '⛏️ Minerador' : '🧨 Sabotador'}</td><td class="${p.role === winner ? 'win' : ''}">${state.roundGold[i] ? '+' + state.roundGold[i] + ' 💰' : ''}</td><td style="text-align:right">Total: <b style="color:var(--amber)">${p.gold}</b> 💰</td></tr>`).join('')
    + `<tr><td style="opacity:.6">Papel que sobrou</td><td style="opacity:.6">${state.spare === 'min' ? '⛏️ Minerador' : '🧨 Sabotador'}</td><td></td><td></td></tr>`;
  const ga = $('#goldArea');
  if (!done) {
    ga.innerHTML = `<div style="text-align:center;margin-bottom:8px"><b style="color:${state.players[chooser].color}">${state.players[chooser].name}</b>, escolha uma pepita:</div><div class="row">` + state.offer.map((v, k) => `<button class="nug" data-k="${k}">${'💰'.repeat(v)}<br><b>${v}</b></button>`).join('') + '</div>';
    ga.querySelectorAll('.nug').forEach((b) => b.onclick = () => {
      const v = state.offer.splice(+b.dataset.k, 1)[0]; state.players[chooser].gold += v; state.roundGold[chooser] += v; state.chooseK++;
      tone(700 + v * 200, .25, 'triangle', .12); renderOver(); renderPlayers();
    });
  } else if (last) {
    const max = Math.max(...state.players.map((p) => p.gold));
    const champs = state.players.filter((p) => p.gold === max).map((p) => p.name);
    ga.innerHTML = `<div style="text-align:center;font-size:22px;margin:6px 0">🏆 Fim das 3 rodadas! ${champs.length > 1 ? 'Empate entre' : 'Mais rico:'} <b style="color:var(--amber)">${champs.join(' e ')}</b> com ${max} pepitas</div>`;
    if (!state.finalSfx) { state.finalSfx = true; sfx.gold(); }
  } else ga.innerHTML = '';
  const ab = $('#againBtn'); ab.disabled = !done;
  ab.textContent = last ? '🔁 Nova partida' : `▶ Rodada ${state.round + 1}`;
}
$('#againBtn').onclick = () => {
  if (state.round >= 3) { state.finalSfx = false; startGame(lastNames); return; }
  state.cur = state.nextStart; $('#over').classList.add('hidden'); startRound();
};
$('#newBtn').onclick = () => { $('#over').classList.add('hidden'); $('#hud').classList.add('hidden'); $('#setup').classList.remove('hidden'); };
$('#lookBtn').onclick = () => { $('#over').classList.add('hidden'); toast('Clique em 🎥 no topo para voltar ao placar'); $('#camBtn').dataset.over = '1'; };

// ---------- UI ----------
function drawCard(cv, card, rot = 0) {
  const g = cv.getContext('2d'), w = cv.width, h = cv.height; g.clearRect(0, 0, w, h);
  if (card.kind === 'path') {
    const s = w, u = s / 3; g.save(); g.translate(s / 2, s / 2); g.rotate(rot * Math.PI / 2); g.translate(-s / 2, -s / 2);
    g.fillStyle = '#5a4434'; g.fillRect(0, 0, s, s);
    for (let i = 0; i < 120; i++) { g.fillStyle = `rgba(0,0,0,${Math.random() * .25})`; g.fillRect(Math.random() * s, Math.random() * s, 3, 3); }
    g.fillStyle = '#e0a860';
    const sd = card.sides;
    const cell = (i, j) => g.fillRect(i * u + 1, j * u + 1, u - 2, u - 2);
    if (card.link) { cell(1, 1); }
    if (sd[N]) g.fillRect(u + 1, 0, u - 2, card.link ? u + 2 : u);
    if (sd[S]) g.fillRect(u + 1, card.link ? 2 * u - 2 : 2 * u, u - 2, card.link ? u + 2 : u);
    if (sd[W]) g.fillRect(0, u + 1, card.link ? u + 2 : u, u - 2);
    if (sd[E]) g.fillRect(card.link ? 2 * u - 2 : 2 * u, u + 1, card.link ? u + 2 : u, u - 2);
    if (!card.link) { g.fillStyle = '#2a1c12'; g.beginPath(); g.arc(s / 2, s / 2, u * .45, 0, 7); g.fill(); g.fillStyle = '#ff5d5d'; g.font = `bold ${u * .5}px sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('✖', s / 2, s / 2 + 1); }
    g.strokeStyle = 'rgba(255,220,160,.5)'; g.lineWidth = 2; g.strokeRect(1, 1, s - 2, s - 2);
    g.restore();
  }
}
function cardFace(card) {
  const d = document.createElement('div'); d.className = 'card';
  const bg = document.createElement('canvas'); bg.width = 96; bg.height = 138; d.appendChild(bg);
  const g = bg.getContext('2d');
  const colors = { path: ['#4a3322', '#24160d'], break: ['#6b1a22', '#2a0a0e'], repair: ['#1a5a34', '#0a2414'], map: ['#3a2a5e', '#140c24'], rockfall: ['#5e4a2a', '#241a0c'] }[card.kind];
  const gr = g.createLinearGradient(0, 0, 0, 138); gr.addColorStop(0, colors[0]); gr.addColorStop(1, colors[1]); g.fillStyle = gr; g.fillRect(0, 0, 96, 138);
  g.strokeStyle = 'rgba(255,200,120,.55)'; g.lineWidth = 2; g.strokeRect(4, 4, 88, 130);
  let label = '';
  if (card.kind === 'path') {
    const rc = document.createElement('div'); rc.className = 'rotc'; const cv = document.createElement('canvas'); cv.width = cv.height = 90; drawCard(cv, card); rc.appendChild(cv); d.appendChild(rc);
    d.rotCanvas = cv; label = card.name;
  } else {
    g.textAlign = 'center'; g.textBaseline = 'middle';
    if (card.kind === 'break') { g.font = '44px serif'; g.fillText(TOOLS[card.tools[0]].icon, 48, 58); g.fillStyle = '#ff4d4d'; g.font = 'bold 54px sans-serif'; g.fillText('✖', 48, 60); label = 'Quebrar ' + TOOLS[card.tools[0]].name; }
    if (card.kind === 'repair') { g.font = card.tools.length > 1 ? '32px serif' : '44px serif'; if (card.tools.length > 1) { g.fillText(TOOLS[card.tools[0]].icon, 30, 50); g.fillText(TOOLS[card.tools[1]].icon, 66, 50); g.fillStyle = '#fff'; g.font = '14px sans-serif'; g.fillText('ou', 48, 80); } else g.fillText(TOOLS[card.tools[0]].icon, 48, 58); g.font = '22px serif'; g.fillText('🔧', 74, 98); label = 'Consertar'; }
    if (card.kind === 'map') { g.font = '52px serif'; g.fillText('🗺️', 48, 60); label = 'Mapa'; }
    if (card.kind === 'rockfall') { g.font = '50px serif'; g.fillText('💥', 48, 60); label = 'Desabamento'; }
  }
  const l = document.createElement('div'); l.className = 'lbl'; l.textContent = label; d.appendChild(l);
  return d;
}
let lastHandKey = '';
function renderHand() {
  const el = $('#hand'); const p = curP();
  if (!p || state.phase !== 'turn') { el.innerHTML = ''; lastHandKey = ''; return; }
  const hk = state.cur + ':' + p.hand.map((c) => c.id).join(',');
  if (hk !== lastHandKey) {
    el.innerHTML = ''; lastHandKey = hk;
    p.hand.forEach((card, i) => {
      const d = cardFace(card); d.style.animationDelay = i * .05 + 's'; d.card = card;
      d.onclick = () => selectCard(card);
      d.onmousemove = (e) => { if (d.classList.contains('sel')) return; const r = d.getBoundingClientRect(); const rx = ((e.clientY - r.top) / r.height - .5) * -22, ry = ((e.clientX - r.left) / r.width - .5) * 22; d.style.transform = `translateY(-14px) rotateX(${rx}deg) rotateY(${ry}deg) scale(1.05)`; };
      d.onmouseleave = () => { d.style.transform = ''; };
      d.onmouseenter = () => sfx.click();
      el.appendChild(d);
    });
  }
  [...el.children].forEach((d) => {
    const sel = d.card === state.sel;
    d.classList.toggle('sel', sel); d.classList.toggle('off', state.acted);
    d.classList.toggle('blocked', d.card.kind === 'path' && hasBroken(p));
    if (sel) d.style.transform = '';
    if (d.rotCanvas) d.rotCanvas.style.transform = `rotate(${sel ? state.rot * 90 : 0}deg)`;
  });
  $('#rotBtn').disabled = !(state.sel && state.sel.kind === 'path') || state.acted;
  $('#discardBtn').disabled = !state.sel || state.acted;
  const et = $('#endTurn'); et.disabled = !state.acted; et.classList.toggle('ready', state.acted);
}
function renderPlayers() {
  const el = $('#players');
  el.innerHTML = state.players.map((p, i) => `<div class="pl ${i === state.cur && state.phase !== 'over' ? 'cur' : ''} ${playerTargetable(p) ? 'target' : ''}" data-i="${i}">
    <span class="dot" style="background:${p.color};box-shadow:0 0 8px ${p.color}"></span><span class="nm">${p.name}</span>
    <span class="cards">🂠${p.hand.length} · 💰${p.gold}</span>
    <span class="tools">${Object.keys(TOOLS).map((t) => `<span class="tool ${p.broken[t] ? 'broken' : ''}" title="${TOOLS[t].name}${p.broken[t] ? ' (quebrada)' : ''}">${TOOLS[t].icon}</span>`).join('')}</span></div>`).join('');
  el.querySelectorAll('.pl').forEach((d) => d.onclick = () => onPlayerClick(+d.dataset.i));
}
function renderLog() { $('#log').innerHTML = state.log.map((l) => `<div>${l}</div>`).join(''); }
function renderAll() {
  renderPlayers(); renderHand(); renderLog();
  $('#curName').textContent = curP()?.name || '—'; $('#curName').style.color = curP()?.color || '';
  $('#deckCount').textContent = state.deck.length; const rn = $('#roundNum'); if (rn) rn.textContent = state.round;
  $('#phaseInfo').textContent = state.phase === 'turn' ? (state.acted ? '✔ Ação feita — encerre o turno' : 'Jogue ou descarte 1 carta') : '';
  updateModeTip();
}

$('#discardBtn').onclick = () => {
  const c = state.sel; if (!c || state.acted) return;
  removeFromHand(c); state.discards++; noise(.2, .2, 2000);
  log(`${curP().name} descartou uma carta`); afterAction();
};
$('#rotBtn').onclick = () => rotate(1);
const rp = $('#rolePeek'), rt = $('#roleTag');
const showTag = () => { const p = curP(); if (!p || state.phase !== 'turn') return; rt.className = p.role; rt.textContent = p.role === 'min' ? '⛏️ MINERADOR' : '🧨 SABOTADOR'; };
const hideTag = () => rt.className = 'hidden';
rp.addEventListener('pointerdown', showTag); rp.addEventListener('pointerup', hideTag); rp.addEventListener('pointerleave', hideTag);
$('#muteBtn').onclick = (e) => { muted = !muted; e.target.textContent = muted ? '🔇' : '🔊'; };
$('#camBtn').onclick = (e) => { if (e.target.dataset.over) { delete e.target.dataset.over; $('#over').classList.remove('hidden'); } flyCamHome(); };
$('#rulesBtn').onclick = () => { $('#rulesBox').open = true; $('#setup').classList.remove('hidden'); $('#startBtn').textContent = '↩ Voltar ao jogo'; $('#startBtn').dataset.back = '1'; };

// setup
let pcount = 4;
function renderSetup() {
  $('#countRow').innerHTML = [3, 4, 5, 6, 7, 8, 9, 10].map((n) => `<button class="${n === pcount ? 'on' : ''}" data-n="${n}">${n}</button>`).join('');
  $('#countRow').querySelectorAll('button').forEach((b) => b.onclick = () => { const old = [...document.querySelectorAll('#names input')].map((i) => i.value); pcount = +b.dataset.n; sfx.click(); renderSetup(); document.querySelectorAll('#names input').forEach((inp, i) => { if (old[i]) inp.value = old[i]; }); });
  $('#names').innerHTML = Array.from({ length: pcount }, (_, i) => `<input placeholder="Jogador ${i + 1}" maxlength="14" style="border-left:4px solid ${COLORS[i]}">`).join('');
}
renderSetup();
$('#startBtn').onclick = (e) => {
  ac();
  if (e.target.dataset.back) { delete e.target.dataset.back; e.target.textContent = '⛏ Descer à mina'; $('#setup').classList.add('hidden'); return; }
  const names = [...document.querySelectorAll('#names input')].map((i, k) => i.value.trim() || `Jogador ${k + 1}`);
  startGame(names);
};

// ---------- câmera ----------
function moveCam(pos, target, dur = 1.2) {
  const p0 = camera.position.clone(), t0 = controls.target.clone();
  tween(dur, (k) => { camera.position.lerpVectors(p0, pos, k); controls.target.lerpVectors(t0, target, k); }, null, ease.inOut);
}
function flyCamHome() { moveCam(CAM_HOME.pos, CAM_HOME.target); }
function focusCam(x, y) { moveCam(new THREE.Vector3(x - 1.5, 4.5, y + 4.5), new THREE.Vector3(x, 0, y), 1.4); }

// ---------- entrada no tabuleiro ----------
const ray = new THREE.Raycaster(), mouse = new THREE.Vector2(), plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -.1), hit = new THREE.Vector3();
let downPos = null, mouseIn = false;
const cv = renderer.domElement;
cv.addEventListener('pointermove', (e) => {
  mouse.set(e.clientX / innerWidth * 2 - 1, -(e.clientY / innerHeight) * 2 + 1); mouseIn = true;
  ray.setFromCamera(mouse, camera);
  if (ray.ray.intersectPlane(plane, hit)) {
    const x = Math.round(hit.x), y = Math.round(hit.z);
    const nh = inBounds(x, y) ? { x, y } : null;
    if ((nh?.x !== state.hover?.x || nh?.y !== state.hover?.y) && nh && state.sel?.kind === 'path') sfx.click();
    state.hover = nh; handLamp.userData.target = hit.clone();
  } else state.hover = null;
});
cv.addEventListener('pointerleave', () => { mouseIn = false; state.hover = null; });
cv.addEventListener('pointerdown', (e) => { downPos = { x: e.clientX, y: e.clientY, b: e.button }; });
cv.addEventListener('pointerup', (e) => {
  if (!downPos) return; const moved = Math.hypot(e.clientX - downPos.x, e.clientY - downPos.y); const b = downPos.b; downPos = null;
  if (moved > 6) return;
  if (b === 0 && state.hover) onBoardClick(state.hover.x, state.hover.y);
  if (b === 2) rotate(1);
});
cv.addEventListener('dblclick', () => { if (state.hover && !state.sel) focusCam(state.hover.x, state.hover.y); });
cv.addEventListener('contextmenu', (e) => e.preventDefault());
addEventListener('keydown', (e) => {
  if (e.target.tagName === 'INPUT') return;
  const k = e.key.toLowerCase();
  if (k === 'r' || k === 'e') rotate(1);
  else if (k === 'q') rotate(-1);
  else if (k === 'escape') deselect();
  else if ((k === 'enter' || k === ' ') && state.acted && state.phase === 'turn') { e.preventDefault(); endTurn(); }
  else if (/^[1-9]$/.test(k) && state.phase === 'turn') { const c = curP().hand[+k - 1]; if (c) selectCard(c); }
});
addEventListener('resize', () => { camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); renderer.setSize(innerWidth, innerHeight); });

// ---------- loop ----------
const clock = new THREE.Clock(); let shakeOff = new THREE.Vector3();
function loop() {
  requestAnimationFrame(loop);
  const dt = Math.min(clock.getDelta(), .05), t = clock.elapsedTime;
  for (let i = tweens.length - 1; i >= 0; i--) { const tw = tweens[i]; tw.t += dt; const k = Math.min(1, tw.t / tw.dur); tw.fn(tw.ef(k)); if (k >= 1) { tweens.splice(i, 1); tw.done && tw.done(); } }
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i]; p.t += dt; const k = p.t / p.life;
    if (p.kind === 'pts') {
      const a = p.obj.geometry.attributes.position;
      for (let j = 0; j < a.count; j++) { p.v[j * 3 + 1] += p.grav * dt; a.array[j * 3] += p.v[j * 3] * dt; a.array[j * 3 + 1] = Math.max(.02, a.array[j * 3 + 1] + p.v[j * 3 + 1] * dt); a.array[j * 3 + 2] += p.v[j * 3 + 2] * dt; p.v[j * 3] *= .97; p.v[j * 3 + 2] *= .97; }
      a.needsUpdate = true; p.obj.material.opacity = 1 - k;
    } else {
      p.v.y += p.grav * dt; p.obj.position.addScaledVector(p.v, dt);
      if (p.obj.position.y < p.s / 2) { p.obj.position.y = p.s / 2; p.v.y *= -.35; p.v.x *= .6; p.v.z *= .6; }
      p.obj.rotation.x += p.spin.x * dt; p.obj.rotation.y += p.spin.y * dt; if (k > .7) p.obj.scale.setScalar(p.s * (1 - k) / .3);
    }
    if (k >= 1) { scene.remove(p.obj); if (p.kind === 'pts') { p.obj.geometry.dispose(); p.obj.material.dispose(); } particles.splice(i, 1); }
  }
  // tochas tremulando
  for (const f of flickers) { const v = .8 + Math.sin(t * 9 + f.ph) * .1 + Math.sin(t * 23 + f.ph * 3) * .08 + Math.random() * .05; f.l.intensity = f.base * v; f.fl.scale.setScalar(.9 + v * .15); }
  // poeira
  const mp = motes.geometry.attributes.position; for (let i = 0; i < mp.count; i++) { mp.array[i * 3 + 1] += Math.sin(t * .5 + i) * .0015 + .0008; if (mp.array[i * 3 + 1] > 6) mp.array[i * 3 + 1] = 0; mp.array[i * 3] += Math.cos(t * .3 + i * .7) * .001; } mp.needsUpdate = true;
  // destinos pulsando
  for (const c of state.board.values()) if (c.type === 'goal' && c.mesh.userData.hidden.visible) { c.mesh.userData.hidden.userData.topMat.emissiveIntensity = .4 + Math.sin(t * 2.5 + c.y) * .25; c.mesh.userData.hidden.position.y = Math.sin(t * 1.5 + c.y) * .03; }
  for (const c of state.board.values()) if (c.type === 'goal' && c.gold && c.mesh.userData.content.visible) c.mesh.userData.content.children.forEach((ch) => { if (ch.isGroup && ch !== c.mesh.userData.content) ch.rotation.y = t * .3; });
  const st = cellAt(0, 0); if (st?.mesh.userData.cart) st.mesh.userData.cart.position.x = .24 + Math.sin(t * .8) * .04;
  // lanterna do mouse
  const lt = handLamp.userData.target;
  if (lt && mouseIn && state.phase === 'turn') { handLamp.position.lerp(new THREE.Vector3(lt.x, 1.6, lt.z), .2); handLamp.intensity += (5 - handLamp.intensity) * .1; } else handLamp.intensity *= .92;
  // fantasma e seletor
  const h = state.hover, sel = state.sel;
  if (ghost) {
    ghost.visible = !!h && !cellAt(h.x, h.y);
    if (ghost.visible) {
      ghost.position.x += (h.x - ghost.position.x) * .35; ghost.position.z += (h.y - ghost.position.z) * .35; ghost.position.y = .15 + Math.sin(t * 4) * .05;
      const ok = canPlace(h.x, h.y, rotSides(sel.sides, state.rot), sel.link);
      M.ghost.color.setHex(ok ? 0x66ff99 : 0xff5d5d); M.ghost.emissive.setHex(ok ? 0x22aa55 : 0xaa2222);
    }
  }
  selector.visible = !!h && state.phase === 'turn' && !!sel && !state.acted;
  if (selector.visible) {
    selector.position.set(h.x, .25, h.y);
    const c = cellAt(h.x, h.y); let col = 0xffffff;
    if (sel.kind === 'rockfall') col = c?.type === 'path' ? 0xff5d5d : 0x666666;
    else if (sel.kind === 'map') col = hiddenGoal(c) ? 0xd08cff : 0x666666;
    else if (sel.kind === 'path') col = ghost && canPlace(h.x, h.y, rotSides(sel.sides, state.rot), sel.link) ? 0x5dff9a : 0xff5d5d;
    selector.material.color.setHex(col); selector.scale.setScalar(1 + Math.sin(t * 6) * .03);
  }
  markerMat.opacity = .4 + Math.sin(t * 4) * .15;
  // câmera
  camera.position.sub(shakeOff); controls.update();
  shake *= .9; shakeOff.set((Math.random() - .5) * shake, (Math.random() - .5) * shake, (Math.random() - .5) * shake); camera.position.add(shakeOff);
  renderer.render(scene, camera);
}
loop();
window.__veio = { state, onBoardClick, selectCard, endTurn, onPlayerClick, validSpots, rotSides, startGame };
