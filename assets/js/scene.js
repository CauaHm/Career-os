/* Career OS — cenas 3D (Three.js via import map).
   Um único WebGLRenderer é "movido" para o palco da página ativa:
   - dashboard:    Career Core — núcleo de plasma + órbita com as 13 fases
   - skills:       Skill Crown — colunas hexagonais com altura = domínio
   - achievements: Hall of Fame — troféu metálico + medalhas orbitando
   Um segundo renderer leve desenha o campo de estrelas de fundo. */
(function () {
  'use strict';

  const root = document.documentElement;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const pending = { view: null, data: null };
  let impl = null;

  window.CareerScene = {
    mount(view) { pending.view = view; if (impl) impl.mount(view); },
    update(data) { pending.data = data; if (impl) impl.update(data); }
  };

  function hasWebGL() {
    try {
      const c = document.createElement('canvas');
      const gl = c.getContext('webgl2') || c.getContext('webgl');
      if (!gl) return false;
      const lose = gl.getExtension('WEBGL_lose_context');
      if (lose) lose.loseContext();
      return true;
    } catch (e) { return false; }
  }

  if (!hasWebGL()) { root.classList.add('no-webgl'); return; }

  Promise.all([import('three'), import('three/addons/environments/RoomEnvironment.js')])
    .then(([THREE, envMod]) => {
      impl = createStage(THREE, envMod.RoomEnvironment);
      if (pending.data) impl.update(pending.data);
      if (pending.view) impl.mount(pending.view);
      startBackground(THREE);
      root.classList.add('webgl-ready');
    })
    .catch(err => {
      console.warn('[Career OS] 3D indisponível:', err);
      root.classList.add('no-webgl');
    });

  /* =======================================================================
     Shaders
     ======================================================================= */
  const NOISE = /* glsl */`
    vec3 mod289(vec3 x){ return x - floor(x * (1.0 / 289.0)) * 289.0; }
    vec4 mod289(vec4 x){ return x - floor(x * (1.0 / 289.0)) * 289.0; }
    vec4 permute(vec4 x){ return mod289(((x * 34.0) + 1.0) * x); }
    vec4 taylorInvSqrt(vec4 r){ return 1.79284291400159 - 0.85373472095314 * r; }
    float snoise(vec3 v){
      const vec2 C = vec2(1.0/6.0, 1.0/3.0);
      const vec4 D = vec4(0.0, 0.5, 1.0, 2.0);
      vec3 i = floor(v + dot(v, C.yyy));
      vec3 x0 = v - i + dot(i, C.xxx);
      vec3 g = step(x0.yzx, x0.xyz);
      vec3 l = 1.0 - g;
      vec3 i1 = min(g.xyz, l.zxy);
      vec3 i2 = max(g.xyz, l.zxy);
      vec3 x1 = x0 - i1 + C.xxx;
      vec3 x2 = x0 - i2 + C.yyy;
      vec3 x3 = x0 - D.yyy;
      i = mod289(i);
      vec4 p = permute(permute(permute(
                i.z + vec4(0.0, i1.z, i2.z, 1.0))
              + i.y + vec4(0.0, i1.y, i2.y, 1.0))
              + i.x + vec4(0.0, i1.x, i2.x, 1.0));
      float n_ = 0.142857142857;
      vec3 ns = n_ * D.wyz - D.xzx;
      vec4 j = p - 49.0 * floor(p * ns.z * ns.z);
      vec4 x_ = floor(j * ns.z);
      vec4 y_ = floor(j - 7.0 * x_);
      vec4 x = x_ * ns.x + ns.yyyy;
      vec4 y = y_ * ns.x + ns.yyyy;
      vec4 h = 1.0 - abs(x) - abs(y);
      vec4 b0 = vec4(x.xy, y.xy);
      vec4 b1 = vec4(x.zw, y.zw);
      vec4 s0 = floor(b0) * 2.0 + 1.0;
      vec4 s1 = floor(b1) * 2.0 + 1.0;
      vec4 sh = -step(h, vec4(0.0));
      vec4 a0 = b0.xzyw + s0.xzyw * sh.xxyy;
      vec4 a1 = b1.xzyw + s1.xzyw * sh.zzww;
      vec3 p0 = vec3(a0.xy, h.x);
      vec3 p1 = vec3(a0.zw, h.y);
      vec3 p2 = vec3(a1.xy, h.z);
      vec3 p3 = vec3(a1.zw, h.w);
      vec4 norm = taylorInvSqrt(vec4(dot(p0,p0), dot(p1,p1), dot(p2,p2), dot(p3,p3)));
      p0 *= norm.x; p1 *= norm.y; p2 *= norm.z; p3 *= norm.w;
      vec4 m = max(0.6 - vec4(dot(x0,x0), dot(x1,x1), dot(x2,x2), dot(x3,x3)), 0.0);
      m = m * m;
      return 42.0 * dot(m * m, vec4(dot(p0,x0), dot(p1,x1), dot(p2,x2), dot(p3,x3)));
    }`;

  const CORE_VS = /* glsl */`
    uniform float uTime;
    uniform float uAmp;
    uniform float uFreq;
    varying vec3 vN;
    varying vec3 vV;
    varying float vD;
    varying vec3 vP;
    ${NOISE}
    float field(vec3 p){
      return snoise(p * uFreq + vec3(0.0, uTime * 0.32, uTime * 0.18)) * 0.72
           + snoise(p * uFreq * 2.4 - vec3(uTime * 0.38)) * 0.28;
    }
    vec3 orth(vec3 v){
      return normalize(abs(v.x) > abs(v.z) ? vec3(-v.y, v.x, 0.0) : vec3(0.0, -v.z, v.y));
    }
    void main(){
      vec3 n = normalize(position);
      vec3 t = orth(n);
      vec3 b = normalize(cross(n, t));
      float e = 0.015;
      vec3 p1 = normalize(n + t * e);
      vec3 p2 = normalize(n + b * e);
      float d0 = field(n);
      vec3 q0 = n  * (1.0 + d0 * uAmp);
      vec3 q1 = p1 * (1.0 + field(p1) * uAmp);
      vec3 q2 = p2 * (1.0 + field(p2) * uAmp);
      vec3 nn = normalize(cross(q1 - q0, q2 - q0));
      if (dot(nn, n) < 0.0) nn = -nn;
      vec4 mv = modelViewMatrix * vec4(q0, 1.0);
      vN = normalize(normalMatrix * nn);
      vV = normalize(-mv.xyz);
      vD = d0;
      vP = q0;
      gl_Position = projectionMatrix * mv;
    }`;

  const CORE_FS = /* glsl */`
    uniform vec3 uA;
    uniform vec3 uB;
    uniform vec3 uC;
    uniform float uEnergy;
    uniform float uTime;
    varying vec3 vN;
    varying vec3 vV;
    varying float vD;
    varying vec3 vP;
    void main(){
      float facing = max(dot(normalize(vN), normalize(vV)), 0.0);
      float fres = pow(1.0 - facing, 2.3);
      float band = smoothstep(-0.35, 0.85, vD);
      vec3 deep = vec3(0.012, 0.016, 0.05);
      vec3 tint = mix(uB, uA, band);
      vec3 col = mix(deep, tint * 0.55, 0.28 + band * 0.5);
      float lines = smoothstep(0.92, 1.0, sin(vP.y * 22.0 + vD * 9.0 - uTime * 1.6) * 0.5 + 0.5);
      col += tint * lines * 0.22 * (0.4 + uEnergy);
      col += mix(uB, uA, clamp(vP.y * 0.55 + 0.5, 0.0, 1.0)) * fres * (1.05 + 1.5 * uEnergy);
      col += uC * pow(max(vD, 0.0), 2.6) * 1.6 * (0.35 + uEnergy);
      col += uA * pow(facing, 6.0) * 0.12;
      gl_FragColor = vec4(col, 1.0);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`;

  const ARC_VS = /* glsl */`
    varying vec2 vUv;
    void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;

  const ARC_FS = /* glsl */`
    uniform float uProg;
    uniform float uTime;
    uniform float uAlpha;
    uniform vec3 uA;
    uniform vec3 uB;
    uniform vec3 uC;
    varying vec2 vUv;
    void main(){
      if (vUv.x > uProg) discard;
      float k = vUv.x / max(uProg, 0.0001);
      vec3 col = mix(mix(uC, uA, smoothstep(0.0, 0.55, k)), uB, smoothstep(0.55, 1.0, k));
      float pulse = 0.65 + 0.35 * sin(vUv.x * 60.0 - uTime * 4.0);
      float head = smoothstep(0.9, 1.0, k);
      gl_FragColor = vec4(col * (1.0 + pulse * 0.5 + head * 1.5), uAlpha);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`;

  const PTS_VS = /* glsl */`
    attribute float aSize;
    attribute float aPhase;
    attribute vec3 aColor;
    uniform float uTime;
    uniform float uSize;
    uniform float uPR;
    uniform float uH;
    varying vec3 vColor;
    varying float vAlpha;
    void main(){
      vec3 p = position;
      float a = 0.55 + 0.45 * sin(uTime * (0.6 + aPhase * 1.8) + aPhase * 6.2831);
      #ifdef RISE
        p.y = mod(p.y + uTime * (0.18 + aPhase * 0.32), uH);
        a *= smoothstep(0.0, 0.5, p.y) * smoothstep(uH, uH - 1.4, p.y);
      #endif
      vec4 mv = modelViewMatrix * vec4(p, 1.0);
      gl_Position = projectionMatrix * mv;
      gl_PointSize = uSize * aSize * uPR / max(-mv.z, 0.5);
      vColor = aColor;
      vAlpha = a;
    }`;

  const PTS_FS = /* glsl */`
    uniform float uOpacity;
    varying vec3 vColor;
    varying float vAlpha;
    void main(){
      float d = length(gl_PointCoord - 0.5);
      float a = pow(smoothstep(0.5, 0.0, d), 1.7);
      gl_FragColor = vec4(vColor, a * vAlpha * uOpacity);
      #include <colorspace_fragment>
    }`;

  const FLOOR_FS = /* glsl */`
    uniform float uTime;
    uniform vec3 uColor;
    uniform vec3 uColor2;
    varying vec2 vUv;
    float gridLine(float x, float w){
      float fw = fwidth(x);
      return 1.0 - smoothstep(0.0, fw * 1.4 + w, abs(fract(x - 0.5) - 0.5));
    }
    void main(){
      vec2 p = (vUv - 0.5) * 2.0 * 7.0;
      float r = length(p);
      float ang = atan(p.y, p.x);
      float rings = gridLine(r * 1.1, 0.0);
      float spokes = gridLine(ang / 6.28318 * 22.0, 0.0) * smoothstep(0.6, 2.0, r);
      float fade = smoothstep(7.0, 1.5, r);
      float wave = smoothstep(0.35, 0.0, abs(r - mod(uTime * 1.4, 9.0))) * 0.9;
      float glow = smoothstep(4.2, 0.0, r) * 0.18;
      vec3 col = uColor * (rings * 0.55 + spokes * 0.22 + wave * 0.6) + uColor2 * glow;
      float alpha = (rings * 0.55 + spokes * 0.22 + wave * 0.5 + glow) * fade;
      gl_FragColor = vec4(col, alpha);
      #include <colorspace_fragment>
    }`;

  const BEAM_FS = /* glsl */`
    uniform vec3 uColor;
    uniform float uTime;
    uniform float uOpacity;
    varying vec2 vUv;
    void main(){
      float f = pow(1.0 - vUv.y, 1.6);
      float flick = 0.8 + 0.2 * sin(uTime * 3.0 + vUv.y * 12.0);
      gl_FragColor = vec4(uColor, f * flick * uOpacity);
      #include <colorspace_fragment>
    }`;

  /* =======================================================================
     Helpers
     ======================================================================= */
  const ease = {
    outBack: t => { const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2); },
    outCubic: t => 1 - Math.pow(1 - t, 3),
    outExpo: t => (t >= 1 ? 1 : 1 - Math.pow(2, -10 * t))
  };
  const clamp01 = v => Math.max(0, Math.min(1, v));
  const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  function makeGlowTexture(THREE) {
    const s = 128;
    const c = document.createElement('canvas');
    c.width = c.height = s;
    const g = c.getContext('2d');
    const grd = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
    grd.addColorStop(0, 'rgba(255,255,255,1)');
    grd.addColorStop(0.15, 'rgba(255,255,255,.6)');
    grd.addColorStop(0.4, 'rgba(255,255,255,.14)');
    grd.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grd;
    g.fillRect(0, 0, s, s);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }

  function spinner(auto) {
    return {
      rot: 0, vel: 0, auto,
      drag(dx) { this.vel = dx * 0.0065; this.rot += dx * 0.0065; },
      step(dt, down, motion) {
        if (down) return;
        this.rot += this.vel;
        this.vel *= Math.pow(0.03, dt);
        this.rot += this.auto * dt * motion;
      }
    };
  }

  /* =======================================================================
     Stage manager
     ======================================================================= */
  function createStage(THREE, RoomEnvironment) {
    const coarse = matchMedia('(pointer: coarse)').matches || matchMedia('(max-width: 760px)').matches;
    const renderer = new THREE.WebGLRenderer({ antialias: !coarse, alpha: true, powerPreference: coarse ? 'default' : 'high-performance' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, coarse ? 1.25 : 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    renderer.setClearColor(0x000000, 0);
    const canvas = renderer.domElement;
    canvas.className = 'stage-canvas';
    canvas.setAttribute('aria-hidden', 'true');

    const pmrem = new THREE.PMREMGenerator(renderer);
    const envScene = new RoomEnvironment();
    const env = pmrem.fromScene(envScene, 0.04).texture;
    pmrem.dispose();

    const ctx = {
      THREE, env, coarse,
      glow: makeGlowTexture(THREE),
      motion: reduced ? 0.15 : 1,
      pr: renderer.getPixelRatio(),
      sprite(color, scale, opacity = 1) {
        const m = new THREE.SpriteMaterial({ map: this.glow, color, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false });
        const s = new THREE.Sprite(m);
        s.scale.setScalar(scale);
        return s;
      },
      points(positions, colors, sizes, phases, o = {}) {
        const g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
        g.setAttribute('aColor', new THREE.Float32BufferAttribute(colors, 3));
        g.setAttribute('aSize', new THREE.Float32BufferAttribute(sizes, 1));
        g.setAttribute('aPhase', new THREE.Float32BufferAttribute(phases, 1));
        const m = new THREE.ShaderMaterial({
          uniforms: { uTime: { value: 0 }, uSize: { value: o.size || 30 }, uPR: { value: this.pr }, uOpacity: { value: o.opacity == null ? 1 : o.opacity }, uH: { value: o.height || 4 } },
          vertexShader: PTS_VS, fragmentShader: PTS_FS,
          transparent: true, depthWrite: false, blending: THREE.AdditiveBlending
        });
        if (o.rise) m.defines = { RISE: '' };
        return new THREE.Points(g, m);
      }
    };

    const scenes = {
      dashboard: coreScene(ctx),
      skills: skillsScene(ctx),
      achievements: trophyScene(ctx)
    };

    const tip = document.getElementById('tooltip3d');
    const ray = new THREE.Raycaster();
    const ndc = new THREE.Vector2();
    const clock = new THREE.Clock();
    const pointer = { x: 0, y: 0, sx: 0, sy: 0, cx: 0, cy: 0, inside: false, down: false, lastX: 0, moved: 0, type: 'mouse' };
    let active = null, host = null, inView = true, hovered = null, tipTimer = 0;

    const ro = new ResizeObserver(() => resize());
    const io = new IntersectionObserver(entries => { inView = entries[entries.length - 1].isIntersecting; schedule(); });
    document.addEventListener('visibilitychange', schedule);

    function schedule() {
      const run = !!(active && host && inView && !document.hidden);
      renderer.setAnimationLoop(run ? frame : null);
      if (run) clock.getDelta();
    }

    function resize() {
      if (!host || !active) return;
      const w = Math.max(1, host.clientWidth);
      const h = Math.max(1, host.clientHeight);
      renderer.setSize(w, h, false);
      active.resize(w, h);
    }

    function frame() {
      const dt = Math.min(clock.getDelta(), 1 / 20);
      pointer.sx = damp(pointer.sx, pointer.x, 4, dt);
      pointer.sy = damp(pointer.sy, pointer.y, 4, dt);
      active.tick(dt, pointer);
      if (pointer.inside && !pointer.down && pointer.type === 'mouse') pick();
      renderer.render(active.scene, active.camera);
    }

    function setPointer(e) {
      const r = host.getBoundingClientRect();
      pointer.x = ((e.clientX - r.left) / r.width) * 2 - 1;
      pointer.y = -(((e.clientY - r.top) / r.height) * 2 - 1);
      pointer.cx = e.clientX;
      pointer.cy = e.clientY;
      pointer.type = e.pointerType || 'mouse';
    }
    function onMove(e) {
      setPointer(e);
      pointer.inside = true;
      if (pointer.down) {
        const dx = e.clientX - pointer.lastX;
        pointer.lastX = e.clientX;
        pointer.moved += Math.abs(dx);
        active.spin.drag(dx);
      }
      if (hovered) placeTip();
    }
    function onDown(e) {
      setPointer(e);
      pointer.down = true;
      pointer.lastX = e.clientX;
      pointer.moved = 0;
      host.classList.add('grabbing');
      if (pointer.type === 'mouse') { try { host.setPointerCapture(e.pointerId); } catch (err) { /* ok */ } }
    }
    function onUp(e) {
      if (!pointer.down) return;
      pointer.down = false;
      host.classList.remove('grabbing');
      if (pointer.moved < 6) {
        setPointer(e);
        const prevKey = hovered && hovered.key;
        const info = pick();
        // No toque: 1º toque mostra o tooltip, 2º toque no mesmo item abre.
        if (info && info.onClick && (pointer.type === 'mouse' || prevKey === info.key)) info.onClick();
        if (pointer.type !== 'mouse') {
          clearTimeout(tipTimer);
          tipTimer = setTimeout(() => setHover(null), 2600);
        }
      }
    }
    function onCancel() { pointer.down = false; host && host.classList.remove('grabbing'); }
    function onLeave() {
      pointer.inside = false;
      pointer.x = pointer.y = 0;
      if (pointer.type === 'mouse') setHover(null);
    }
    const listeners = { pointermove: onMove, pointerdown: onDown, pointerup: onUp, pointercancel: onCancel, pointerleave: onLeave };

    function pick() {
      if (!active || !active.pickables || !active.pickables.length) return null;
      ndc.set(pointer.x, pointer.y);
      ray.setFromCamera(ndc, active.camera);
      const hit = ray.intersectObjects(active.pickables, false)[0];
      const info = hit ? active.info(hit.object) : null;
      setHover(info);
      return info;
    }

    function setHover(info) {
      if (info && hovered && info.key === hovered.key) { placeTip(); return; }
      hovered = info;
      if (active && active.hover) active.hover(info ? info.key : null);
      if (!info) {
        tip.classList.remove('show');
        if (host) host.classList.remove('pointing');
        return;
      }
      tip.style.setProperty('--tt', info.color || '#5ef0ff');
      tip.classList.toggle('has-img', !!info.img);
      tip.innerHTML =
        (info.img ? `<img class="tt-img" src="${esc(info.img)}" alt="" width="64" height="64">` : '') +
        `<span class="tt-kicker">${esc(info.kicker)}</span><strong>${esc(info.title)}</strong>` +
        (info.meta ? `<span class="tt-meta">${esc(info.meta)}</span>` : '') +
        (info.bar != null ? `<span class="tt-bar"><i style="width:${Math.round(info.bar * 100)}%"></i></span>` : '') +
        (info.cta ? `<span class="tt-cta">${esc(pointer.type === 'mouse' ? info.cta : 'Toque de novo para abrir')}</span>` : '');
      tip.classList.add('show');
      if (host) host.classList.toggle('pointing', !!info.onClick);
      placeTip();
    }

    function placeTip() {
      const w = tip.offsetWidth || 220;
      const h = tip.offsetHeight || 90;
      let x = pointer.cx + 18;
      let y = pointer.cy + 18;
      if (x + w > innerWidth - 12) x = pointer.cx - w - 18;
      if (y + h > innerHeight - 12) y = pointer.cy - h - 18;
      tip.style.transform = `translate3d(${Math.max(8, x)}px, ${Math.max(8, y)}px, 0)`;
    }

    function mount(view) {
      const next = scenes[view] || null;
      const nextHost = next ? document.querySelector(`[data-stage="${view}"]`) : null;
      if (host) {
        ro.unobserve(host);
        io.unobserve(host);
        for (const k in listeners) host.removeEventListener(k, listeners[k]);
        host.classList.remove('grabbing', 'pointing');
      }
      setHover(null);
      pointer.down = false;
      active = next && nextHost ? next : null;
      host = active ? nextHost : null;
      if (!active) { canvas.remove(); schedule(); return; }
      host.prepend(canvas);
      canvas.style.animation = 'none';
      void canvas.offsetWidth;
      canvas.style.animation = '';
      for (const k in listeners) host.addEventListener(k, listeners[k]);
      ro.observe(host);
      io.observe(host);
      resize();
      active.enter();
      schedule();
    }

    function update(data) {
      for (const k in scenes) scenes[k].update(data);
    }

    return { mount, update };
  }

  /* =======================================================================
     Dashboard — Career Core
     ======================================================================= */
  function coreScene(ctx) {
    const { THREE, coarse } = ctx;
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(36, 1, 0.1, 100);
    const root = new THREE.Group();
    scene.add(root);
    const spin = spinner(0.14);
    const C = {
      cyan: new THREE.Color('#5ef0ff'), violet: new THREE.Color('#9d7bff'), green: new THREE.Color('#6dffb0'),
      pink: new THREE.Color('#ff6fb5'), lock: new THREE.Color('#3a4566'), partial: new THREE.Color('#b9a3ff')
    };

    // Núcleo de plasma
    const coreU = {
      uTime: { value: 0 }, uAmp: { value: 0.16 }, uFreq: { value: 1.3 }, uEnergy: { value: 0.4 },
      uA: { value: C.cyan.clone() }, uB: { value: C.violet.clone() }, uC: { value: C.pink.clone() }
    };
    const core = new THREE.Mesh(
      new THREE.IcosahedronGeometry(1, coarse ? 30 : 48),
      new THREE.ShaderMaterial({ uniforms: coreU, vertexShader: CORE_VS, fragmentShader: CORE_FS })
    );
    root.add(core);
    const halo = ctx.sprite(C.cyan, 6.2, 0.3);
    const halo2 = ctx.sprite(C.violet, 3.6, 0.45);
    root.add(halo, halo2);

    // Casca geodésica
    const shellGeo = new THREE.IcosahedronGeometry(1.62, 1);
    const shellLines = new THREE.LineSegments(
      new THREE.EdgesGeometry(shellGeo),
      new THREE.LineBasicMaterial({ color: '#7fdcff', transparent: true, opacity: 0.16, blending: THREE.AdditiveBlending, depthWrite: false })
    );
    const pos = shellGeo.attributes.position;
    const seen = new Set();
    const verts = [];
    for (let i = 0; i < pos.count; i++) {
      const k = `${pos.getX(i).toFixed(3)},${pos.getY(i).toFixed(3)},${pos.getZ(i).toFixed(3)}`;
      if (!seen.has(k)) { seen.add(k); verts.push(pos.getX(i), pos.getY(i), pos.getZ(i)); }
    }
    const vGeo = new THREE.BufferGeometry();
    vGeo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
    const shellPts = new THREE.Points(vGeo, new THREE.PointsMaterial({ map: ctx.glow, color: '#bdf6ff', size: 0.17, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false }));
    const shell = new THREE.Group();
    shell.add(shellLines, shellPts);
    root.add(shell);

    // Órbita das fases
    const orbit = new THREE.Group();
    orbit.rotation.set(0.42, 0, -0.18);
    root.add(orbit);
    const R = 2.75;
    const N = 13;

    const ringPts = [];
    for (let i = 0; i <= 256; i++) {
      const a = (i / 256) * Math.PI * 2;
      ringPts.push(new THREE.Vector3(Math.cos(a) * R, 0, Math.sin(a) * R));
    }
    orbit.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(ringPts), new THREE.LineBasicMaterial({ color: '#5a6a9a', transparent: true, opacity: 0.35 })));
    const outer = [];
    for (let i = 0; i <= 256; i++) {
      const a = (i / 256) * Math.PI * 2;
      outer.push(new THREE.Vector3(Math.cos(a) * (R + 0.32), 0, Math.sin(a) * (R + 0.32)));
    }
    const outerLine = new THREE.Line(new THREE.BufferGeometry().setFromPoints(outer), new THREE.LineDashedMaterial({ color: '#4b5a85', dashSize: 0.06, gapSize: 0.12, transparent: true, opacity: 0.4 }));
    outerLine.computeLineDistances();
    orbit.add(outerLine);

    const arcU = {
      uProg: { value: 0 }, uTime: { value: 0 }, uAlpha: { value: 1 },
      uA: { value: C.cyan.clone() }, uB: { value: C.violet.clone() }, uC: { value: C.green.clone() }
    };
    const arcGeo = new THREE.TorusGeometry(R, 0.02, 8, 400);
    arcGeo.rotateX(Math.PI / 2);
    const arc = new THREE.Mesh(arcGeo, new THREE.ShaderMaterial({ uniforms: arcU, vertexShader: ARC_VS, fragmentShader: ARC_FS, transparent: true }));
    const arcGlowU = Object.assign({}, arcU, { uAlpha: { value: 0.22 } });
    const arcGlowGeo = new THREE.TorusGeometry(R, 0.08, 8, 400);
    arcGlowGeo.rotateX(Math.PI / 2);
    const arcGlow = new THREE.Mesh(arcGlowGeo, new THREE.ShaderMaterial({ uniforms: arcGlowU, vertexShader: ARC_VS, fragmentShader: ARC_FS, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
    orbit.add(arc, arcGlow);
    const head = ctx.sprite(C.cyan, 0.9, 0.9);
    orbit.add(head);

    // Raios do núcleo até cada fase
    const spokeGeo = new THREE.BufferGeometry();
    const spokePos = new Float32Array(N * 6);
    const spokeCol = new Float32Array(N * 6);
    spokeGeo.setAttribute('position', new THREE.BufferAttribute(spokePos, 3));
    spokeGeo.setAttribute('color', new THREE.BufferAttribute(spokeCol, 3));
    const spokes = new THREE.LineSegments(spokeGeo, new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false }));
    orbit.add(spokes);

    // Nós das fases
    const nodeGeo = new THREE.SphereGeometry(0.075, 20, 20);
    const hitGeo = new THREE.SphereGeometry(0.32, 8, 8);
    const hitMat = new THREE.MeshBasicMaterial({ visible: false });
    const ringGeo = new THREE.RingGeometry(0.15, 0.18, 48);
    const nodes = [];
    for (let i = 0; i < N; i++) {
      const a = (i / N) * Math.PI * 2;
      const g = new THREE.Group();
      g.position.set(Math.cos(a) * R, 0, Math.sin(a) * R);
      const dot = new THREE.Mesh(nodeGeo, new THREE.MeshBasicMaterial({ color: C.lock.clone() }));
      const gl = ctx.sprite(C.lock.clone(), 0.75, 0.9);
      const ring = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ color: C.cyan, transparent: true, opacity: 0, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false }));
      const hit = new THREE.Mesh(hitGeo, hitMat);
      hit.userData.i = i;
      g.add(gl, dot, ring, hit);
      orbit.add(g);
      nodes.push({ g, dot, gl, ring, hit, status: 'locked', color: C.lock.clone(), target: C.lock.clone(), hover: 0, info: null });
      spokePos.set([0, 0, 0, g.position.x, g.position.y, g.position.z], i * 6);
    }

    // Poeira estelar no plano da órbita
    const DUST = coarse ? 520 : 1100;
    const dp = [], dc = [], ds = [], dph = [];
    const palette = [C.cyan, C.violet, C.pink, new THREE.Color('#ffffff'), C.green];
    for (let i = 0; i < DUST; i++) {
      const r = 1.9 + Math.pow(Math.random(), 0.75) * 3.1;
      const a = Math.random() * Math.PI * 2;
      const y = (Math.random() - 0.5) * 0.06 * r * r * (Math.random() < 0.85 ? 1 : 4);
      dp.push(Math.cos(a) * r, y, Math.sin(a) * r);
      const c = palette[Math.random() < 0.55 ? 0 : (Math.random() * palette.length) | 0];
      dc.push(c.r, c.g, c.b);
      ds.push(0.4 + Math.random() * 1.6);
      dph.push(Math.random());
    }
    const dust = ctx.points(dp, dc, ds, dph, { size: 34, opacity: 0.85 });
    orbit.add(dust);

    // Pacotes de dados percorrendo a órbita
    const packets = [0, 1, 2].map(i => {
      const s = ctx.sprite(i === 1 ? C.violet : C.cyan, 0.42, 0.95);
      orbit.add(s);
      return { s, speed: 0.22 + i * 0.09, off: i * 2.1 };
    });

    const target = { prog: 0, energy: 0.4 };
    let time = 0, intro = 1, hoverKey = null;

    function update(d) {
      if (!d || !d.phases) return;
      target.prog = d.progress;
      target.energy = 0.32 + d.progress * 0.68;
      d.phases.forEach((p, i) => {
        const n = nodes[i];
        n.status = p.complete ? 'done' : p.current ? 'current' : p.ratio > 0 ? 'partial' : 'locked';
        n.target.copy(n.status === 'done' ? C.green : n.status === 'current' ? C.cyan : n.status === 'partial' ? C.partial : C.lock);
        n.info = {
          key: 'phase-' + i,
          kicker: `Fase ${p.phase} · ${p.month}`,
          img: p.art,
          title: p.title,
          meta: p.complete ? 'Fase concluída ✓' : `${p.done}/${p.total} tópicos${p.current ? ' · fase atual' : ''}`,
          bar: p.ratio,
          color: n.status === 'locked' ? '#8f9bc4' : '#' + n.target.getHexString(),
          cta: 'Clique para abrir no roadmap',
          onClick: () => window.dispatchEvent(new CustomEvent('career:open-phase', { detail: i }))
        };
        const c = n.status === 'locked' ? 0.12 : n.status === 'partial' ? 0.35 : 0.8;
        spokeCol.set([n.target.r * c * 0.6, n.target.g * c * 0.6, n.target.b * c * 0.6, n.target.r * c, n.target.g * c, n.target.b * c], i * 6);
      });
      spokeGeo.attributes.color.needsUpdate = true;
    }

    function tick(dt, ptr) {
      time += dt * ctx.motion;
      spin.step(dt, ptr.down, ctx.motion);
      intro = Math.min(1, intro + dt / 1.8);
      root.rotation.y = spin.rot + ptr.sx * 0.35;
      root.rotation.x = -ptr.sy * 0.16;

      const energy = coreU.uEnergy.value = damp(coreU.uEnergy.value, target.energy, 2, dt);
      coreU.uTime.value = time;
      coreU.uAmp.value = 0.11 + energy * 0.1;
      const s = Math.max(0.001, ease.outBack(clamp01(intro * 1.15)));
      core.scale.setScalar(s * (1 + Math.sin(time * 1.3) * 0.012));
      halo.material.opacity = (0.18 + energy * 0.22) * intro;
      halo.scale.setScalar(5.6 + Math.sin(time * 0.9) * 0.3 + energy);
      halo2.material.opacity = (0.3 + energy * 0.2) * intro;

      shell.rotation.y = -time * 0.07;
      shell.rotation.x = time * 0.045;
      shell.scale.setScalar(0.6 + ease.outCubic(clamp01(intro * 1.3 - 0.1)) * 0.4);
      shellLines.material.opacity = 0.16 * intro;

      dust.rotation.y = time * 0.035;
      dust.material.uniforms.uTime.value = time;
      dust.material.uniforms.uOpacity.value = 0.85 * intro;

      arcU.uTime.value = time;
      arcU.uProg.value = damp(arcU.uProg.value, target.prog * clamp01(intro * 1.4 - 0.3), 2.2, dt);
      const pa = arcU.uProg.value * Math.PI * 2;
      head.position.set(Math.cos(pa) * R, 0, Math.sin(pa) * R);
      head.material.opacity = arcU.uProg.value > 0.002 ? 0.9 : 0;
      head.scale.setScalar(0.8 + Math.sin(time * 4) * 0.12);

      for (let i = 0; i < N; i++) {
        const n = nodes[i];
        const appear = ease.outBack(clamp01(intro * 2.2 - 0.6 - i * 0.05));
        n.hover = damp(n.hover, hoverKey === 'phase-' + i ? 1 : 0, 10, dt);
        n.color.lerp(n.target, 1 - Math.exp(-5 * dt));
        n.dot.material.color.copy(n.color);
        n.gl.material.color.copy(n.color);
        const base = n.status === 'locked' ? 0.8 : n.status === 'current' ? 1.35 : 1.1;
        n.g.scale.setScalar(Math.max(0.001, appear) * base * (1 + n.hover * 0.6));
        n.gl.material.opacity = n.status === 'locked' ? 0.35 : 0.95;
        if (n.status === 'current') {
          const p = (time * 0.7) % 1;
          n.ring.material.opacity = (1 - p) * 0.9;
          n.ring.scale.setScalar(1 + p * 1.6);
          n.ring.lookAt(camera.position);
        } else {
          n.ring.material.opacity = 0;
        }
      }

      packets.forEach(p => {
        const a = time * p.speed + p.off;
        p.s.position.set(Math.cos(a) * R, 0, Math.sin(a) * R);
        p.s.material.opacity = 0.9 * intro;
      });
    }

    function resize(w, h) {
      camera.aspect = w / h;
      const dist = Math.max(8.4, 10.6 / camera.aspect);
      camera.position.set(0, dist * 0.1, dist);
      camera.lookAt(0, -0.05, 0);
      camera.updateProjectionMatrix();
    }

    return {
      scene, camera, spin, update, tick, resize,
      pickables: nodes.map(n => n.hit),
      info: obj => nodes[obj.userData.i].info,
      hover: key => { hoverKey = key; },
      enter: () => { intro = reduced ? 1 : 0; }
    };
  }

  /* =======================================================================
     Skills — Skill Crown
     ======================================================================= */
  function skillsScene(ctx) {
    const { THREE } = ctx;
    const scene = new THREE.Scene();
    scene.environment = ctx.env;
    const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 100);
    const root = new THREE.Group();
    scene.add(root);
    const spin = spinner(0.08);

    scene.add(new THREE.AmbientLight('#8090ff', 0.35));
    const key = new THREE.DirectionalLight('#ffffff', 1.4);
    key.position.set(3, 7, 5);
    scene.add(key);
    const l1 = new THREE.PointLight('#5ef0ff', 30, 14, 2);
    l1.position.set(-4, 3.5, 3);
    const l2 = new THREE.PointLight('#9d7bff', 30, 14, 2);
    l2.position.set(4, 3, -3);
    scene.add(l1, l2);

    // Piso holográfico
    const floorU = { uTime: { value: 0 }, uColor: { value: new THREE.Color('#5ef0ff') }, uColor2: { value: new THREE.Color('#9d7bff') } };
    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(14, 14),
      new THREE.ShaderMaterial({ uniforms: floorU, vertexShader: ARC_VS, fragmentShader: FLOOR_FS, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })
    );
    floor.rotation.x = -Math.PI / 2;
    root.add(floor);

    const R = 3.3;
    const MAXH = 2.8;
    const hexGeo = new THREE.CylinderGeometry(0.44, 0.44, 1, 6, 1);
    hexGeo.translate(0, 0.5, 0);
    const edgeGeo = new THREE.EdgesGeometry(hexGeo);
    const hitGeo = new THREE.CylinderGeometry(0.55, 0.55, 1, 6, 1);
    hitGeo.translate(0, 0.5, 0);
    const hitMat = new THREE.MeshBasicMaterial({ visible: false });
    const cols = [];

    function build(skills) {
      skills.forEach((s, i) => {
        const a = (i / skills.length) * Math.PI * 2 - Math.PI / 2;
        const color = new THREE.Color(s.color);
        const g = new THREE.Group();
        g.position.set(Math.cos(a) * R, 0, Math.sin(a) * R);
        g.rotation.y = -a;
        const mat = new THREE.MeshPhysicalMaterial({
          color: '#0d1326', metalness: 0.35, roughness: 0.22, clearcoat: 1, clearcoatRoughness: 0.15,
          emissive: color, emissiveIntensity: 0.25, transparent: true, opacity: 0.94, envMapIntensity: 0.9
        });
        const mesh = new THREE.Mesh(hexGeo, mat);
        const edges = new THREE.LineSegments(edgeGeo, new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false }));
        const ghost = new THREE.LineSegments(edgeGeo, new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0.1, depthWrite: false }));
        ghost.scale.y = MAXH;
        const cap = ctx.sprite(color, 1.3, 0.9);
        const hit = new THREE.Mesh(hitGeo, hitMat);
        hit.scale.y = MAXH;
        hit.userData.i = i;
        g.add(mesh, edges, ghost, cap, hit);
        root.add(g);
        cols.push({ g, mesh, edges, cap, hit, color, h: 0.02, target: 0.1, hover: 0, info: null });
      });
    }

    // Cristal central = domínio médio
    const crystal = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.62, 0),
      new THREE.MeshPhysicalMaterial({ color: '#b9a3ff', metalness: 0.2, roughness: 0.05, clearcoat: 1, iridescence: 1, iridescenceIOR: 1.6, emissive: '#5b3fd0', emissiveIntensity: 0.35, envMapIntensity: 1.4, flatShading: true })
    );
    const crystalWire = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.IcosahedronGeometry(1.05, 0)), new THREE.LineBasicMaterial({ color: '#5ef0ff', transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false }));
    const crystalGlow = ctx.sprite(new THREE.Color('#9d7bff'), 3.2, 0.5);
    const beam = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18, 0.7, 4.2, 32, 1, true),
      new THREE.ShaderMaterial({ uniforms: { uColor: { value: new THREE.Color('#5ef0ff') }, uTime: { value: 0 }, uOpacity: { value: 0.22 } }, vertexShader: ARC_VS, fragmentShader: BEAM_FS, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending })
    );
    beam.position.y = 2.1;
    const center = new THREE.Group();
    center.add(crystal, crystalWire, crystalGlow);
    root.add(center, beam);

    // Partículas ascendentes
    const pp = [], pc = [], ps = [], pph = [];
    const cyan = new THREE.Color('#5ef0ff'), vio = new THREE.Color('#9d7bff');
    for (let i = 0; i < 260; i++) {
      const r = Math.random() * 5.2;
      const a = Math.random() * Math.PI * 2;
      pp.push(Math.cos(a) * r, Math.random() * 4.5, Math.sin(a) * r);
      const c = Math.random() < 0.6 ? cyan : vio;
      pc.push(c.r, c.g, c.b);
      ps.push(0.4 + Math.random() * 1.2);
      pph.push(Math.random());
    }
    const motes = ctx.points(pp, pc, ps, pph, { size: 28, opacity: 0.8, rise: true, height: 4.5 });
    root.add(motes);

    let time = 0, intro = 1, hoverKey = null, overall = 0, overallTarget = 0;

    function update(d) {
      if (!d || !d.skills) return;
      if (!cols.length) build(d.skills);
      d.skills.forEach((s, i) => {
        const c = cols[i];
        c.target = 0.12 + s.ratio * (MAXH - 0.12);
        c.mesh.material.emissiveIntensity = 0.18 + s.ratio * 0.9;
        c.info = {
          key: 'skill-' + i,
          kicker: 'Skill',
          title: s.label,
          meta: `${s.done}/${s.total} tópicos · ${Math.round(s.ratio * 100)}%`,
          bar: s.ratio,
          color: s.color
        };
      });
      overallTarget = d.skillsAvg || 0;
    }

    function tick(dt, ptr) {
      time += dt * ctx.motion;
      spin.step(dt, ptr.down, ctx.motion);
      intro = Math.min(1, intro + dt / 2);
      root.rotation.y = spin.rot + ptr.sx * 0.25;
      root.rotation.x = -ptr.sy * 0.06;
      floorU.uTime.value = time;
      motes.material.uniforms.uTime.value = time;
      beam.material.uniforms.uTime.value = time;
      overall = damp(overall, overallTarget, 2, dt);

      cols.forEach((c, i) => {
        const grow = ease.outExpo(clamp01(intro * 1.6 - i * 0.05));
        c.h = damp(c.h, c.target * grow, 5, dt);
        const h = Math.max(0.02, c.h);
        c.hover = damp(c.hover, hoverKey === 'skill-' + i ? 1 : 0, 10, dt);
        c.mesh.scale.y = c.edges.scale.y = h;
        const sx = 1 + c.hover * 0.12;
        c.mesh.scale.x = c.mesh.scale.z = c.edges.scale.x = c.edges.scale.z = sx;
        c.cap.position.y = h + 0.04 + Math.sin(time * 2 + i) * 0.03;
        c.cap.scale.setScalar(1.1 + c.hover * 0.8 + Math.sin(time * 3 + i) * 0.08);
        c.edges.material.opacity = 0.7 + c.hover * 0.3;
      });

      center.position.y = 1.5 + Math.sin(time * 1.2) * 0.12;
      center.scale.setScalar(0.75 + overall * 0.6);
      crystal.rotation.y = time * 0.6;
      crystal.rotation.x = Math.sin(time * 0.5) * 0.3;
      crystalWire.rotation.y = -time * 0.3;
      crystalWire.rotation.z = time * 0.2;
      crystalGlow.material.opacity = 0.35 + overall * 0.4;
    }

    function resize(w, h) {
      camera.aspect = w / h;
      const dist = Math.max(10.5, 13.2 / camera.aspect);
      camera.position.set(0, dist * 0.42, dist);
      camera.lookAt(0, 0.85, 0);
      camera.updateProjectionMatrix();
    }

    return {
      scene, camera, spin, update, tick, resize,
      get pickables() { return cols.map(c => c.hit); },
      info: obj => cols[obj.userData.i].info,
      hover: key => { hoverKey = key; },
      enter: () => { intro = reduced ? 1 : 0; cols.forEach(c => { c.h = 0.02; }); }
    };
  }

  /* =======================================================================
     Achievements — Hall of Fame
     ======================================================================= */
  function trophyScene(ctx) {
    const { THREE } = ctx;
    const scene = new THREE.Scene();
    scene.environment = ctx.env;
    const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 100);
    const root = new THREE.Group();
    scene.add(root);
    const spin = spinner(0.22);

    scene.add(new THREE.AmbientLight('#ffffff', 0.25));
    const key = new THREE.DirectionalLight('#fff1d6', 2.2);
    key.position.set(4, 8, 6);
    scene.add(key);
    const rimA = new THREE.PointLight('#5ef0ff', 40, 14, 2);
    rimA.position.set(-4, 3, -2);
    const rimB = new THREE.PointLight('#ff6fb5', 30, 14, 2);
    rimB.position.set(4, 2, -3);
    scene.add(rimA, rimB);

    // Pedestal
    const pedestal = new THREE.Mesh(
      new THREE.CylinderGeometry(1.35, 1.55, 0.38, 6),
      new THREE.MeshPhysicalMaterial({ color: '#0c1020', metalness: 0.6, roughness: 0.25, clearcoat: 1, envMapIntensity: 0.8 })
    );
    pedestal.position.y = 0.19;
    const pedEdges = new THREE.LineSegments(new THREE.EdgesGeometry(pedestal.geometry), new THREE.LineBasicMaterial({ color: '#ffc46b', transparent: true, opacity: 0.6, blending: THREE.AdditiveBlending, depthWrite: false }));
    pedEdges.position.copy(pedestal.position);
    root.add(pedestal, pedEdges);

    // Taça (torno)
    const profile = [
      [0, 0], [0.82, 0], [0.84, 0.08], [0.7, 0.14], [0.5, 0.2], [0.44, 0.3],
      [0.17, 0.42], [0.13, 0.7], [0.15, 0.98], [0.24, 1.12],
      [0.52, 1.28], [0.8, 1.55], [0.97, 1.95], [1.04, 2.38], [1.07, 2.6], [1.0, 2.63],
      [0.97, 2.4], [0.9, 1.98], [0.74, 1.62], [0.45, 1.4], [0, 1.36]
    ].map(p => new THREE.Vector2(p[0], p[1]));
    const gold = new THREE.MeshPhysicalMaterial({ color: '#8d7c62', metalness: 1, roughness: 0.2, clearcoat: 0.6, clearcoatRoughness: 0.15, envMapIntensity: 1.5, emissive: '#ff9d3b', emissiveIntensity: 0, side: THREE.DoubleSide });
    const cup = new THREE.Mesh(new THREE.LatheGeometry(profile, 96), gold);
    const handleGeo = new THREE.TorusGeometry(0.42, 0.055, 16, 48, Math.PI * 1.15);
    const hL = new THREE.Mesh(handleGeo, gold);
    hL.position.set(-0.95, 1.95, 0);
    hL.rotation.z = Math.PI * 0.42;
    const hR = new THREE.Mesh(handleGeo, gold);
    hR.position.set(0.95, 1.95, 0);
    hR.rotation.z = -Math.PI * 0.42 + Math.PI;
    hR.rotation.y = Math.PI;
    const trophy = new THREE.Group();
    trophy.add(cup, hL, hR);
    trophy.position.y = 0.38;
    root.add(trophy);

    // Estrela flutuante
    const starShape = new THREE.Shape();
    for (let i = 0; i < 10; i++) {
      const r = i % 2 === 0 ? 0.34 : 0.15;
      const a = (i / 10) * Math.PI * 2 + Math.PI / 2;
      const x = Math.cos(a) * r, y = Math.sin(a) * r;
      if (i === 0) starShape.moveTo(x, y); else starShape.lineTo(x, y);
    }
    starShape.closePath();
    const starGeo = new THREE.ExtrudeGeometry(starShape, { depth: 0.08, bevelEnabled: true, bevelThickness: 0.04, bevelSize: 0.03, bevelSegments: 3 });
    starGeo.center();
    const star = new THREE.Mesh(starGeo, new THREE.MeshPhysicalMaterial({ color: '#ffe08a', metalness: 1, roughness: 0.15, emissive: '#ffb347', emissiveIntensity: 0.6, envMapIntensity: 1.6 }));
    const starGlow = ctx.sprite(new THREE.Color('#ffc46b'), 2.2, 0.6);
    const starG = new THREE.Group();
    starG.add(starGlow, star);
    starG.position.y = 3.55;
    root.add(starG);

    const trophyGlow = ctx.sprite(new THREE.Color('#ffb347'), 5.5, 0.15);
    trophyGlow.position.y = 2;
    root.add(trophyGlow);

    // Medalhas em órbita
    const ring = new THREE.Group();
    ring.position.y = 1.85;
    ring.rotation.x = 0.12;
    root.add(ring);
    const R = 2.55;
    const discGeo = new THREE.CylinderGeometry(0.3, 0.3, 0.07, 48);
    discGeo.rotateX(Math.PI / 2);
    const rimGeo = new THREE.TorusGeometry(0.3, 0.025, 10, 48);
    const hitGeo = new THREE.SphereGeometry(0.42, 8, 8);
    const hitMat = new THREE.MeshBasicMaterial({ visible: false });
    const lockedMat = new THREE.MeshPhysicalMaterial({ color: '#1a2036', metalness: 0.4, roughness: 0.45, transparent: true, opacity: 0.75, envMapIntensity: 0.5 });
    // Medalha desbloqueada: moeda escura com aro dourado e o ícone 3D da conquista nas duas faces
    const medalMat = new THREE.MeshPhysicalMaterial({ color: '#161c31', metalness: 0.7, roughness: 0.28, clearcoat: 1, envMapIntensity: 1.2, emissive: '#ff9d3b', emissiveIntensity: 0.06 });
    const faceGeo = new THREE.PlaneGeometry(0.52, 0.52);
    const loader = new THREE.TextureLoader();
    const rimLocked = new THREE.MeshBasicMaterial({ color: '#2f3858' });
    const rimGold = new THREE.MeshBasicMaterial({ color: '#ffe3a1' });
    const medals = [];
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2;
      const g = new THREE.Group();
      g.position.set(Math.cos(a) * R, 0, Math.sin(a) * R);
      g.lookAt(0, 0, 0);
      const disc = new THREE.Mesh(discGeo, lockedMat);
      const rim = new THREE.Mesh(rimGeo, rimLocked);
      const gl = ctx.sprite(new THREE.Color('#ffc46b'), 1.1, 0);
      const hit = new THREE.Mesh(hitGeo, hitMat);
      hit.userData.i = i;
      const faceMat = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, toneMapped: false });
      const faceIn = new THREE.Mesh(faceGeo, faceMat);
      faceIn.position.z = 0.045;
      const faceOut = new THREE.Mesh(faceGeo, faceMat);
      faceOut.position.z = -0.045;
      faceOut.rotation.y = Math.PI;
      g.add(gl, disc, rim, faceIn, faceOut, hit);
      ring.add(g);
      medals.push({ g, baseQ: g.quaternion.clone(), disc, rim, gl, hit, faceMat, art: null, unlocked: false, hover: 0, info: null, pop: 1 });
    }

    // Faíscas
    const sp = [], sc = [], ss = [], sph = [];
    const goldC = new THREE.Color('#ffd27a'), white = new THREE.Color('#ffffff'), cyan = new THREE.Color('#5ef0ff');
    for (let i = 0; i < 220; i++) {
      const r = 0.4 + Math.random() * 3.2;
      const a = Math.random() * Math.PI * 2;
      sp.push(Math.cos(a) * r, Math.random() * 4.6, Math.sin(a) * r);
      const c = Math.random() < 0.6 ? goldC : Math.random() < 0.5 ? white : cyan;
      sc.push(c.r, c.g, c.b);
      ss.push(0.4 + Math.random() * 1.4);
      sph.push(Math.random());
    }
    const sparks = ctx.points(sp, sc, ss, sph, { size: 26, opacity: 0.9, rise: true, height: 4.6 });
    root.add(sparks);

    const dull = new THREE.Color('#8d7c62'), bright = new THREE.Color('#ffcf6b');
    let time = 0, intro = 1, hoverKey = null, ratio = 0, ratioTarget = 0;

    function update(d) {
      if (!d || !d.badges) return;
      d.badges.forEach((b, i) => {
        const m = medals[i];
        if (b.unlocked && !m.unlocked) m.pop = 0;
        m.unlocked = b.unlocked;
        m.disc.material = b.unlocked ? medalMat : lockedMat;
        m.rim.material = b.unlocked ? rimGold : rimLocked;
        if (b.art && m.art !== b.art) {
          m.art = b.art;
          loader.load(b.art, tex => { tex.colorSpace = THREE.SRGBColorSpace; m.faceMat.map = tex; m.faceMat.needsUpdate = true; });
        }
        m.info = {
          img: b.art,
          key: 'badge-' + i,
          kicker: b.unlocked ? 'Conquista desbloqueada' : 'Conquista bloqueada',
          title: b.title,
          meta: b.desc,
          color: b.unlocked ? '#ffc46b' : '#6c7495'
        };
      });
      ratioTarget = d.badges.filter(b => b.unlocked).length / d.badges.length;
    }

    function tick(dt, ptr) {
      time += dt * ctx.motion;
      spin.step(dt, ptr.down, ctx.motion);
      intro = Math.min(1, intro + dt / 1.8);
      ratio = damp(ratio, ratioTarget, 2, dt);
      root.rotation.y = spin.rot * 0.5 + ptr.sx * 0.3;
      root.rotation.x = -ptr.sy * 0.08;
      trophy.rotation.y = spin.rot;
      const rise = ease.outBack(clamp01(intro * 1.3));
      trophy.scale.setScalar(Math.max(0.001, rise));
      gold.color.copy(dull).lerp(bright, 0.25 + ratio * 0.75);
      gold.emissiveIntensity = ratio * 0.18;
      trophyGlow.material.opacity = 0.06 + ratio * 0.25;

      starG.position.y = 3.55 + Math.sin(time * 1.5) * 0.1;
      starG.scale.setScalar(Math.max(0.001, ease.outBack(clamp01(intro * 1.5 - 0.4))) * (0.55 + ratio * 0.5));
      star.rotation.y = Math.sin(time * 1.1) * 0.75;
      starGlow.material.opacity = 0.3 + ratio * 0.5;

      ring.rotation.y = -time * 0.18 - spin.rot * 0.3;
      medals.forEach((m, i) => {
        m.hover = damp(m.hover, hoverKey === 'badge-' + i ? 1 : 0, 10, dt);
        m.pop = Math.min(1, m.pop + dt * 0.8);
        const appear = ease.outBack(clamp01(intro * 2 - 0.5 - i * 0.06));
        const popS = m.pop < 1 ? 1 + Math.sin(m.pop * Math.PI) * 0.8 : 1;
        m.g.scale.setScalar(Math.max(0.001, appear) * (1 + m.hover * 0.35) * popS);
        m.g.position.y = Math.sin(time * 1.4 + i) * 0.08;
        // balança como moeda (sem girar no próprio plano, para o ícone não ficar de cabeça para baixo)
        m.g.quaternion.copy(m.baseQ);
        m.g.rotateY(Math.sin(time * 1.3 + i * 0.7) * (m.unlocked ? 0.45 : 0.2));
        m.faceMat.opacity = damp(m.faceMat.opacity, m.unlocked && m.faceMat.map ? 1 : 0, 4, dt);
        m.gl.material.opacity = m.unlocked ? 0.55 + Math.sin(time * 2 + i) * 0.15 : 0;
      });
      sparks.material.uniforms.uTime.value = time;
      sparks.material.uniforms.uOpacity.value = 0.3 + ratio * 0.7;
    }

    function resize(w, h) {
      camera.aspect = w / h;
      const dist = Math.max(10.4, 11.2 / camera.aspect);
      camera.position.set(0, 2.6 + dist * 0.1, dist);
      camera.lookAt(0, 1.8, 0);
      camera.updateProjectionMatrix();
    }

    return {
      scene, camera, spin, update, tick, resize,
      pickables: medals.map(m => m.hit),
      info: obj => medals[obj.userData.i].info,
      hover: key => { hoverKey = key; },
      enter: () => { intro = reduced ? 1 : 0; }
    };
  }

  /* =======================================================================
     Campo de estrelas de fundo
     ======================================================================= */
  function startBackground(THREE) {
    const canvas = document.getElementById('bg-canvas');
    if (!canvas) return;
    const small = matchMedia('(max-width: 760px)').matches;
    /* No celular o campo de estrelas é desenhado uma vez (estático): animá-lo em tela cheia,
       com barras de vidro por cima, era o principal motivo de travadas. */
    const lite = small || matchMedia('(pointer: coarse)').matches;
    let renderer;
    try {
      renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: false, powerPreference: 'low-power' });
    } catch (e) { return; }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, lite ? 1 : 1.5));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.setClearColor(0x000000, 0);
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(60, 1, 0.1, 300);
    camera.position.z = 30;

    const N = small ? 700 : 1700;
    const p = [], c = [], s = [], ph = [];
    const cols = [new THREE.Color('#ffffff'), new THREE.Color('#bfe9ff'), new THREE.Color('#5ef0ff'), new THREE.Color('#9d7bff'), new THREE.Color('#ff9ed0')];
    for (let i = 0; i < N; i++) {
      p.push((Math.random() - 0.5) * 140, (Math.random() - 0.5) * 90, -70 + Math.random() * 90);
      const r = Math.random();
      const col = cols[r < 0.5 ? 0 : r < 0.75 ? 1 : r < 0.88 ? 2 : r < 0.96 ? 3 : 4];
      c.push(col.r, col.g, col.b);
      s.push(Math.random() < 0.06 ? 2 + Math.random() * 2 : 0.5 + Math.random() * 1.2);
      ph.push(Math.random());
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
    g.setAttribute('aColor', new THREE.Float32BufferAttribute(c, 3));
    g.setAttribute('aSize', new THREE.Float32BufferAttribute(s, 1));
    g.setAttribute('aPhase', new THREE.Float32BufferAttribute(ph, 1));
    const mat = new THREE.ShaderMaterial({
      uniforms: { uTime: { value: 0 }, uSize: { value: 70 }, uPR: { value: renderer.getPixelRatio() }, uOpacity: { value: 0.9 }, uH: { value: 1 } },
      vertexShader: PTS_VS, fragmentShader: PTS_FS, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending
    });
    const stars = new THREE.Points(g, mat);
    scene.add(stars);

    const target = { x: 0, y: 0 };
    let scrollY = window.scrollY;
    addEventListener('pointermove', e => {
      target.x = (e.clientX / innerWidth - 0.5) * 2;
      target.y = (e.clientY / innerHeight - 0.5) * 2;
    }, { passive: true });
    addEventListener('scroll', () => { scrollY = window.scrollY; }, { passive: true });

    function size() {
      renderer.setSize(innerWidth, innerHeight, false);
      camera.aspect = innerWidth / innerHeight;
      camera.updateProjectionMatrix();
      if (reduced || lite) renderer.render(scene, camera);
    }
    size();
    addEventListener('resize', size);

    if (reduced || lite) { renderer.render(scene, camera); return; }

    const clock = new THREE.Clock();
    let t = 0;
    function loop() {
      const dt = Math.min(clock.getDelta(), 0.05);
      t += dt;
      mat.uniforms.uTime.value = t;
      stars.rotation.y = t * 0.006;
      stars.rotation.z = t * 0.002;
      camera.position.x = damp(camera.position.x, target.x * 1.6, 1.5, dt);
      camera.position.y = damp(camera.position.y, -target.y * 1.1 - scrollY * 0.006, 1.5, dt);
      camera.lookAt(0, -scrollY * 0.006, -20);
      renderer.render(scene, camera);
    }
    const run = () => renderer.setAnimationLoop(document.hidden ? null : loop);
    document.addEventListener('visibilitychange', () => { clock.getDelta(); run(); });
    run();
  }
})();
