/* Career OS — micro-interações: confete, XP flutuante, contadores, spotlight, tilt, botões magnéticos. */
(function () {
  'use strict';

  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const finePointer = matchMedia('(pointer: fine)').matches;
  const COLORS = ['#5ef0ff', '#9d7bff', '#6dffb0', '#ffc46b', '#ff6fb5', '#ffffff'];

  /* ---------------- Confete ---------------- */
  const cv = document.getElementById('confetti');
  const ctx = cv ? cv.getContext('2d') : null;
  let parts = [];
  let running = false;
  let dpr = 1;

  function sizeCanvas() {
    if (!cv) return;
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    cv.width = Math.round(innerWidth * dpr);
    cv.height = Math.round(innerHeight * dpr);
  }
  sizeCanvas();
  addEventListener('resize', sizeCanvas);

  function burst(x, y, o = {}) {
    if (reduced || !ctx) return;
    const n = o.count || 22;
    const power = o.power || 7;
    const spread = o.spread == null ? Math.PI * 2 : o.spread;
    const angle = o.angle == null ? -Math.PI / 2 : o.angle;
    for (let i = 0; i < n; i++) {
      const a = angle + (Math.random() - 0.5) * spread;
      const v = power * (0.45 + Math.random() * 0.8);
      parts.push({
        x, y,
        vx: Math.cos(a) * v,
        vy: Math.sin(a) * v,
        life: 0,
        ttl: 55 + Math.random() * 55,
        r: Math.random() * Math.PI,
        vr: (Math.random() - 0.5) * 0.35,
        w: 4 + Math.random() * 5,
        h: 6 + Math.random() * 9,
        c: o.colors ? o.colors[(Math.random() * o.colors.length) | 0] : COLORS[(Math.random() * COLORS.length) | 0],
        round: Math.random() < 0.3
      });
    }
    if (!running) { running = true; requestAnimationFrame(tick); }
  }

  function tick() {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, innerWidth, innerHeight);
    parts = parts.filter(p => p.life < p.ttl);
    for (const p of parts) {
      p.life++;
      p.vy += 0.2;
      p.vx *= 0.985;
      p.vy *= 0.985;
      p.x += p.vx;
      p.y += p.vy;
      p.r += p.vr;
      ctx.globalAlpha = Math.min(1, (1 - p.life / p.ttl) * 1.8);
      ctx.fillStyle = p.c;
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.r);
      if (p.round) {
        ctx.beginPath();
        ctx.arc(0, 0, p.w / 2, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.scale(1, Math.cos(p.life * 0.18));
        ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
      }
      ctx.restore();
    }
    ctx.globalAlpha = 1;
    if (parts.length) requestAnimationFrame(tick);
    else { running = false; ctx.clearRect(0, 0, innerWidth, innerHeight); }
  }

  function celebrate(level = 1) {
    const h = innerHeight;
    const n = Math.round(60 * level);
    burst(innerWidth * 0.12, h * 0.85, { count: n, power: 15, angle: -Math.PI / 2 + 0.55, spread: 0.9 });
    burst(innerWidth * 0.88, h * 0.85, { count: n, power: 15, angle: -Math.PI / 2 - 0.55, spread: 0.9 });
    if (level > 1) setTimeout(() => burst(innerWidth / 2, h * 0.35, { count: 70, power: 9 }), 250);
  }

  function burstFrom(el, o) {
    if (!el) return;
    const r = el.getBoundingClientRect();
    burst(r.left + r.width / 2, r.top + r.height / 2, Object.assign({ count: 16, power: 5.5 }, o));
  }

  /* ---------------- XP flutuante ---------------- */
  function floatText(el, text, color) {
    if (!el || reduced) return;
    const r = el.getBoundingClientRect();
    const f = document.createElement('div');
    f.className = 'float-xp';
    f.textContent = text;
    if (color) { f.style.color = color; f.style.textShadow = `0 0 12px ${color}`; }
    f.style.left = (r.left + r.width / 2) + 'px';
    f.style.top = r.top + 'px';
    document.body.appendChild(f);
    f.addEventListener('animationend', () => f.remove());
  }

  /* ---------------- Contadores ---------------- */
  const nf = new Intl.NumberFormat('pt-BR');
  function countUp(el, to, o = {}) {
    if (!el) return;
    const suffix = o.suffix != null ? o.suffix : (el.dataset.suffix || '');
    el._target = to;
    const from = o.from != null ? o.from : (el._v != null ? el._v : to);
    cancelAnimationFrame(el._raf);
    if (reduced || !el.offsetParent || from === to) {
      el._v = to;
      el.textContent = nf.format(to) + suffix;
      return;
    }
    const t0 = performance.now();
    const dur = o.duration || 1100;
    const step = now => {
      const k = Math.min(1, (now - t0) / dur);
      const e = 1 - Math.pow(1 - k, 4);
      const v = from + (to - from) * e;
      el._v = v;
      el.textContent = nf.format(Math.round(v)) + suffix;
      if (k < 1) el._raf = requestAnimationFrame(step);
      else el._v = to;
    };
    el._raf = requestAnimationFrame(step);
  }

  /* ---------------- Som (Web Audio) ---------------- */
  let audio = null;
  function chime() {
    try {
      audio = audio || new (window.AudioContext || window.webkitAudioContext)();
      const now = audio.currentTime;
      [659.25, 783.99, 1046.5].forEach((f, i) => {
        const o = audio.createOscillator();
        const g = audio.createGain();
        o.type = 'sine';
        o.frequency.value = f;
        g.gain.setValueAtTime(0, now + i * 0.14);
        g.gain.linearRampToValueAtTime(0.16, now + i * 0.14 + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.14 + 0.9);
        o.connect(g).connect(audio.destination);
        o.start(now + i * 0.14);
        o.stop(now + i * 0.14 + 1);
      });
    } catch (e) { /* áudio indisponível */ }
  }

  /* ---------------- Ponteiro: spotlight, tilt, magnético, glow ---------------- */
  if (finePointer && !reduced) {
    const glow = document.getElementById('cursorGlow');
    let gx = innerWidth / 2, gy = innerHeight / 2, tx = gx, ty = gy, glowRaf = 0;
    let tiltEl = null, magEl = null;

    const glowLoop = () => {
      gx += (tx - gx) * 0.14;
      gy += (ty - gy) * 0.14;
      if (glow) glow.style.transform = `translate3d(${gx}px, ${gy}px, 0)`;
      glowRaf = Math.abs(tx - gx) + Math.abs(ty - gy) > 0.5 ? requestAnimationFrame(glowLoop) : 0;
    };

    document.addEventListener('pointermove', e => {
      if (e.pointerType !== 'mouse') return;
      document.documentElement.classList.add('has-pointer');
      tx = e.clientX; ty = e.clientY;
      if (!glowRaf) glowRaf = requestAnimationFrame(glowLoop);

      const t = e.target instanceof Element ? e.target : null;
      const spot = t && t.closest('.spot');
      if (spot) {
        const r = spot.getBoundingClientRect();
        spot.style.setProperty('--mx', (e.clientX - r.left) + 'px');
        spot.style.setProperty('--my', (e.clientY - r.top) + 'px');
      }

      const tilt = t && t.closest('.tilt');
      if (tiltEl && tiltEl !== tilt) resetTilt(tiltEl);
      tiltEl = tilt;
      if (tilt) {
        const r = tilt.getBoundingClientRect();
        const x = (e.clientX - r.left) / r.width - 0.5;
        const y = (e.clientY - r.top) / r.height - 0.5;
        tilt.style.setProperty('--ry', (x * 16).toFixed(2) + 'deg');
        tilt.style.setProperty('--rx', (-y * 14).toFixed(2) + 'deg');
        tilt.style.setProperty('--px', (50 + x * 90).toFixed(1) + '%');
        tilt.style.setProperty('--py', (50 + y * 90).toFixed(1) + '%');
      }

      const mag = t && t.closest('.magnetic');
      if (magEl && magEl !== mag) magEl.style.transform = '';
      magEl = mag;
      if (mag) {
        const r = mag.getBoundingClientRect();
        const dx = e.clientX - (r.left + r.width / 2);
        const dy = e.clientY - (r.top + r.height / 2);
        mag.style.transform = `translate(${dx * 0.18}px, ${dy * 0.28}px)`;
      }
    }, { passive: true });

    document.addEventListener('pointerleave', () => {
      document.documentElement.classList.remove('has-pointer');
      if (tiltEl) resetTilt(tiltEl);
      if (magEl) magEl.style.transform = '';
      tiltEl = magEl = null;
    });

    function resetTilt(el) {
      el.style.setProperty('--rx', '0deg');
      el.style.setProperty('--ry', '0deg');
    }
  }

  window.FX = { burst, burstFrom, celebrate, floatText, countUp, chime, reduced };
})();
