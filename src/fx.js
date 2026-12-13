/* =====================================================================
   Delight layer: sparks, confetti, XP flights, celebrations, spotlight,
   scroll reveal. Purely decorative: the course works without it, and it
   turns its motion off for people who ask for reduced motion.
   ===================================================================== */
(function () {
  'use strict';
  const mq = window.matchMedia ? matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };
  const calm = () => mq.matches;
  const cssVar = (n) => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
  const palette = () => [cssVar('--acc') || '#19d3c5', cssVar('--acc2') || '#8f80ff', '#ffc83d', '#ff6b9d', '#7ee2a8'];
  const pick = (a) => a[(Math.random() * a.length) | 0];
  const rnd = (a, b) => a + Math.random() * (b - a);

  /* ---------- particle canvas: created on first use, sleeps when empty ---------- */
  let cv = null, cx = null, parts = [], raf = 0, last = 0, dpr = 1;
  function ensure() {
    if (cv) return !!cx;
    cv = document.createElement('canvas'); cv.className = 'fx-canvas'; cv.setAttribute('aria-hidden', 'true');
    document.body.appendChild(cv); cx = cv.getContext('2d');
    size(); addEventListener('resize', size);
    return !!cx;
  }
  function size() { dpr = Math.min(2, window.devicePixelRatio || 1); cv.width = Math.round(innerWidth * dpr); cv.height = Math.round(innerHeight * dpr); }
  function kick() { if (!raf) { last = performance.now(); raf = requestAnimationFrame(tick); } }
  function star(c, r) { c.beginPath(); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, rr = i % 2 ? r * 0.28 : r; c.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); } c.closePath(); c.fill(); }
  function tick(now) {
    const dt = Math.max(0, Math.min(0.05, (now - last) / 1000)); last = now;
    const W = innerWidth, H = innerHeight; const dark = document.documentElement.dataset.theme === 'dark';
    cx.setTransform(dpr, 0, 0, dpr, 0, 0); cx.clearRect(0, 0, W, H);
    for (const p of parts) {
      p.age += dt; const drag = Math.pow(p.drag, dt * 60);
      p.vx *= drag; p.vy = p.vy * drag + p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt;
      const k = 1 - p.age / p.life; if (k <= 0) continue;
      if (p.kind === 'spark') {
        cx.globalCompositeOperation = dark ? 'lighter' : 'source-over';
        cx.globalAlpha = k; cx.strokeStyle = p.c; cx.lineWidth = p.w * k + 0.6; cx.lineCap = 'round';
        cx.beginPath(); cx.moveTo(p.x - p.vx * 0.035, p.y - p.vy * 0.035); cx.lineTo(p.x, p.y); cx.stroke();
      } else if (p.kind === 'star') {
        cx.globalCompositeOperation = dark ? 'lighter' : 'source-over';
        cx.globalAlpha = k * (0.6 + 0.4 * Math.sin(p.age * 18)); cx.fillStyle = p.c;
        cx.save(); cx.translate(p.x, p.y); cx.rotate(p.age * 3); star(cx, p.w * (0.6 + k * 0.6)); cx.restore();
      } else {
        p.rot += p.vr * dt; p.flip += p.vf * dt;
        cx.globalCompositeOperation = 'source-over'; cx.globalAlpha = Math.min(1, k * 3); cx.fillStyle = p.c;
        cx.save(); cx.translate(p.x, p.y); cx.rotate(p.rot); cx.scale(1, Math.cos(p.flip));
        if (p.round) { cx.beginPath(); cx.arc(0, 0, p.w / 2, 0, 7); cx.fill(); } else cx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
        cx.restore();
      }
    }
    cx.globalAlpha = 1; cx.globalCompositeOperation = 'source-over';
    parts = parts.filter((p) => p.age < p.life && p.y < H + 60);
    if (parts.length) raf = requestAnimationFrame(tick); else { raf = 0; cx.clearRect(0, 0, W, H); }
  }

  /** A burst of electric sparks and tiny stars from a point on screen. */
  function burst(x, y, o = {}) {
    if (calm() || !ensure()) return;
    const colors = o.colors || palette(); const n = o.count || 22; const pow = o.power || 1;
    for (let i = 0; i < n; i++) {
      const a = rnd(0, Math.PI * 2), s = rnd(160, 460) * pow;
      parts.push({ kind: 'spark', x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 60, g: 700, drag: 0.92, life: rnd(0.45, 0.85), age: 0, c: pick(colors), w: rnd(1.6, 3.2) });
    }
    for (let i = 0; i < Math.ceil(n / 4); i++) {
      const a = rnd(0, Math.PI * 2), s = rnd(60, 220) * pow;
      parts.push({ kind: 'star', x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 40, g: 120, drag: 0.94, life: rnd(0.7, 1.2), age: 0, c: pick(colors), w: rnd(4, 8) });
    }
    kick();
  }
  function burstAt(el, o) { if (!el || !el.getBoundingClientRect) return; const r = el.getBoundingClientRect(); burst(r.left + r.width / 2, r.top + r.height / 2, o); }

  /** Confetti fired from both bottom corners. */
  function confetti(o = {}) {
    if (calm() || !ensure()) return;
    const colors = (o.colors || []).concat(palette()); const n = o.count || 140; const W = innerWidth, H = innerHeight;
    for (let i = 0; i < n; i++) {
      const left = i % 2 === 0; const sp = rnd(0.75, 1.25) * Math.min(1.25, H / 700);
      parts.push({ kind: 'confetti', x: left ? -10 : W + 10, y: H * rnd(0.72, 0.95), vx: (left ? 1 : -1) * rnd(260, 720) * Math.min(1.4, W / 900), vy: -rnd(700, 1150) * sp,
        g: 980, drag: 0.975, life: rnd(2.6, 4), age: 0, c: pick(colors), w: rnd(6, 10), h: rnd(10, 16), rot: rnd(0, 6), vr: rnd(-8, 8), flip: rnd(0, 6), vf: rnd(4, 12), round: Math.random() < 0.2 });
    }
    kick();
  }

  /** A glowing "+10 XP" chip that flies from an element to the header counter. Always calls done(). */
  function flyXP(fromEl, label, toEl, done) {
    const finish = () => { if (done) done(); };
    if (calm() || !fromEl || !toEl || !document.body.animate || !fromEl.getBoundingClientRect) return finish();
    const a = fromEl.getBoundingClientRect(), b = toEl.getBoundingClientRect();
    if (!a.width && !a.height) return finish();
    const x0 = a.left + a.width / 2, y0 = a.top + a.height / 2, x1 = b.left + b.width / 2, y1 = b.top + b.height / 2;
    const chip = document.createElement('div'); chip.className = 'xp-fly'; chip.setAttribute('aria-hidden', 'true'); chip.textContent = label;
    document.body.appendChild(chip);
    const T = (x, y, s) => `translate(${x}px,${y}px) translate(-50%,-50%) scale(${s})`;
    const midX = x0 + (x1 - x0) * 0.35, midY = Math.min(y0, y1) - 60;
    const anim = chip.animate([
      { transform: T(x0, y0, 0.4), opacity: 0 },
      { transform: T(x0, y0 - 34, 1.15), opacity: 1, offset: 0.22 },
      { transform: T(midX, midY, 1), opacity: 1, offset: 0.55 },
      { transform: T(x1, y1, 0.45), opacity: 0.85 },
    ], { duration: 1050, easing: 'cubic-bezier(.45,0,.25,1)' });
    let fired = false;
    const end = () => { if (fired) return; fired = true; chip.remove(); burst(x1, y1, { count: 12, power: 0.5, colors: ['#ffc83d', '#ffe28a', cssVar('--acc')] }); finish(); };
    anim.onfinish = end; anim.oncancel = end; setTimeout(end, 1400);
  }

  /** Counts a number up (or down) inside an element. */
  function countUp(el, from, to, ms = 800, fmt = (v) => String(v)) {
    if (!el) return;
    if (calm() || from === to) { el.textContent = fmt(to); return; }
    const t0 = performance.now(); const id = (el.__cu = (el.__cu || 0) + 1);
    const step = (now) => {
      if (el.__cu !== id) return;
      const k = Math.min(1, (now - t0) / ms); const e = 1 - Math.pow(1 - k, 3);
      el.textContent = fmt(Math.round(from + (to - from) * e));
      if (k < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }

  /** A celebration dialog (level up, certificate). Resolves when closed. */
  function celebrate(o) {
    return new Promise((resolve) => {
      const prev = document.activeElement;
      const wrap = document.createElement('div'); wrap.className = 'cele';
      wrap.innerHTML = `<div class="cele-card" role="dialog" aria-modal="true" aria-labelledby="cele-t" aria-describedby="cele-d" style="--lc:${o.color || 'var(--acc)'}">
        <div class="cele-badge" aria-hidden="true"><span>${o.icon || '🏅'}</span></div>
        <p class="cele-k">${o.kicker || ''}</p><h2 id="cele-t">${o.title || ''}</h2><p id="cele-d">${o.text || ''}</p>
        <button class="btn primary lg cele-go" type="button">${o.button || 'Continue'}</button></div>`;
      document.body.appendChild(wrap);
      const btn = wrap.querySelector('.cele-go');
      const close = (go) => { document.removeEventListener('keydown', key, true); wrap.classList.add('out'); setTimeout(() => wrap.remove(), calm() ? 0 : 220); if (prev && prev.focus && document.contains(prev)) prev.focus({ preventScroll: true }); resolve(go); };
      const key = (e) => { if (e.key === 'Escape') { e.preventDefault(); close(false); } else if (e.key === 'Tab') { e.preventDefault(); btn.focus(); } };
      document.addEventListener('keydown', key, true);
      btn.addEventListener('click', () => close(true));
      wrap.addEventListener('mousedown', (e) => { if (e.target === wrap) close(false); });
      btn.focus();
      setTimeout(() => { confetti({ count: 200, colors: [o.color].filter(Boolean) }); burstAt(wrap.querySelector('.cele-badge'), { count: 34, colors: [o.color || cssVar('--acc'), '#ffc83d', '#fff'] }); }, 120);
    });
  }

  /** Fade elements with class .rv into view as they scroll in. */
  function reveal(root) {
    const els = [...(root || document).querySelectorAll('.rv:not(.in)')];
    if (calm() || !('IntersectionObserver' in window)) { els.forEach((e) => e.classList.add('in')); return; }
    const io = new IntersectionObserver((ents) => ents.forEach((en) => { if (en.isIntersecting) { en.target.classList.add('in'); io.unobserve(en.target); } }), { rootMargin: '0px 0px -6% 0px', threshold: 0.06 });
    els.forEach((e) => io.observe(e));
  }

  /* ---------- cursor spotlight on cards (mouse only) ---------- */
  let spotRaf = 0, spotEv = null;
  document.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse') return; spotEv = e;
    if (spotRaf) return;
    spotRaf = requestAnimationFrame(() => {
      spotRaf = 0; const ev = spotEv; const t = ev.target && ev.target.closest ? ev.target.closest('.spot') : null;
      if (t) { const r = t.getBoundingClientRect(); t.style.setProperty('--mx', (ev.clientX - r.left) + 'px'); t.style.setProperty('--my', (ev.clientY - r.top) + 'px'); }
      const tl = ev.target && ev.target.closest ? ev.target.closest('.tilt') : null;
      if (tl && !calm()) { const r = tl.getBoundingClientRect(); tl.style.setProperty('--ry', (((ev.clientX - r.left) / r.width - 0.5) * 10).toFixed(2) + 'deg'); tl.style.setProperty('--rx', (((ev.clientY - r.top) / r.height - 0.5) * -8).toFixed(2) + 'deg'); }
    });
  }, { passive: true });
  document.addEventListener('pointerout', (e) => { const tl = e.target && e.target.closest ? e.target.closest('.tilt') : null; if (tl && !tl.contains(e.relatedTarget)) { tl.style.setProperty('--rx', '0deg'); tl.style.setProperty('--ry', '0deg'); } });

  window.FX = { burst, burstAt, confetti, flyXP, countUp, celebrate, reveal, calm };
})();
