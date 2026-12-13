/* =====================================================================
   App shell: routing, rendering, progress, quizzes, certificate
   ===================================================================== */
(function () {
  'use strict';
  const C = window.COURSE; const W = window.Widgets;
  const $ = (s, r = document) => r.querySelector(s); const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const app = $('#app');

  /* ---------------- storage (never throws) ---------------- */
  const KEY = 'pa:progress:v1'; let mem = {};
  const store = {
    load() { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { return mem; } },
    save(s) { mem = s; try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) {} },
  };
  let S = Object.assign({ done: {}, quiz: {}, labs: {}, checks: {}, xp: 0, name: '', last: null, theme: null, scale: 1 }, store.load());
  const save = () => store.save(S);
  const FX = window.FX;
  let flights = 0; // XP chips still flying to the header; the counter waits for them
  const addXP = (n, why, from) => {
    S.xp += n; save(); toast('+' + n + ' XP · ' + why);
    flights++; FX.flyXP(from, '+' + n + ' XP', $('#hdr-stats .xp'), () => { flights = Math.max(0, flights - 1); renderHeader(true); });
  };

  /* ---------------- course index ---------------- */
  const lessons = []; C.levels.forEach((lv, li) => lv.lessons.forEach((l, i) => { l.level = li; l.num = li + '.' + (i + 1); l.lv = lv; lessons.push(l); }));
  const byId = Object.fromEntries(lessons.map((l) => [l.id, l]));
  const levelDone = (lv) => lv.lessons.every((l) => S.done[l.id]);
  const pct = () => Math.round(lessons.filter((l) => S.done[l.id]).length / lessons.length * 100);
  const nextLesson = () => lessons.find((l) => !S.done[l.id]);
  const labsTotal = lessons.reduce((a, l) => a + (l.labs ? l.labs.length : 0), 0);
  const quizTotal = lessons.reduce((a, l) => a + (l.quiz ? l.quiz.length : 0), 0);
  const TOOLS = [
    ['sandbox:esp32', '⚡', 'ESP32 workbench', 'Free-play simulator: LEDs, button, potentiometer, logic analyzer.'],
    ['sandbox:pi', '🍓', 'Raspberry Pi workbench', 'Free-play gpiozero simulator.'],
    ['pinoutPi', '📍', 'Pi GPIO header map', 'Every pin of the 40-pin header, explained.'],
    ['pinsEsp32', '🧭', 'ESP32 pin picker', 'Which pins are safe for what.'],
    ['terminal', '⌨️', 'Linux terminal practice', 'A safe pretend Pi to learn the command line.'],
    ['ohm', 'Ω', "Ohm's law", 'Solve voltage, current or resistance.'],
    ['ledcalc', '💡', 'LED resistor', 'Pick the right resistor every time.'],
    ['colorcode', '🎨', 'Resistor colour code', 'Read the stripes.'],
    ['breadboard', '🔌', 'Breadboard explorer', 'See which holes are connected.'],
    ['divider', '➗', 'Voltage divider', 'Safely bring 5 V signals down to 3.3 V.'],
    ['pwm', '〰️', 'PWM visualiser', 'How fast switching fakes analog.'],
    ['binary', '🔢', 'Bits & bytes', 'Binary, decimal, hex.'],
    ['mqtt', '📡', 'MQTT playground', 'Topics, wildcards, retained messages.'],
    ['power', '🔋', 'Battery life', 'Estimate how long a sensor will last.'],
  ];

  /* ---------------- theme & scale ---------------- */
  function applyPrefs() {
    const dark = S.theme ? S.theme === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches;
    document.documentElement.dataset.theme = dark ? 'dark' : 'light';
    document.documentElement.style.fontSize = (S.scale * 100) + '%';
  }
  applyPrefs();

  /* ---------------- toast ---------------- */
  function toast(msg) { const t = $('#toast'); t.textContent = msg; t.classList.remove('show'); void t.offsetWidth; t.classList.add('show'); }

  /* ---------------- markdown-lite ---------------- */
  const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  function inline(s) {
    const codes = []; s = s.replace(/`([^`]+)`/g, (_, c) => { codes.push(c); return '\u0001' + (codes.length - 1) + '\u0001'; });
    s = s.replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/(^|[^*\w])\*(?!\s)(.+?)\*(?!\w)/g, '$1<i>$2</i>');
    s = s.replace(/\[([^\]]+)\]\((#[^)]+)\)/g, '<a href="$2">$1</a>');
    s = s.replace(/\[([^\]]+)\]\((https?:[^)]+)\)/g, '<span class="extlink" title="$2">$1 <small>($2)</small></span>');
    return s.replace(/\u0001(\d+)\u0001/g, (_, n) => '<code>' + esc(codes[+n]) + '</code>');
  }
  let embedCounter = 0;
  function md(src, ctx) {
    const lines = src.replace(/\r/g, '').split('\n'); let out = ''; let i = 0;
    while (i < lines.length) {
      const l = lines[i]; const t = l.trim();
      if (/^```/.test(t)) { const lang = t.slice(3).trim(); let code = []; i++; while (i < lines.length && !/^```/.test(lines[i].trim())) code.push(lines[i++]); i++; out += codeBlock(code.join('\n'), lang); continue; }
      if (/^:::\w+/.test(t)) { const m = t.match(/^:::(\w+)\s*(.*)$/); const inner = []; i++; while (i < lines.length && lines[i].trim() !== ':::') inner.push(lines[i++]); i++; out += callout(m[1], m[2], md(inner.join('\n'), ctx)); continue; }
      let m;
      if ((m = t.match(/^\[\[([\w-]+)(?::([^\]]*))?\]\]$/))) { out += `<div class="embed" data-w="${m[1]}" data-a="${m[2] || ''}" id="e${embedCounter++}"></div>`; i++; continue; }
      if ((m = t.match(/^(#{2,3})\s+(.*)$/))) { out += `<h${m[1].length}>${inline(m[2])}</h${m[1].length}>`; i++; continue; }
      if (/^[-*]\s/.test(t)) { let items = ''; while (i < lines.length && /^[-*]\s/.test(lines[i].trim())) { let it = lines[i].trim().slice(2); if (/^\[ \]\s/.test(it)) { const k = (ctx && ctx.id || 'x') + ':' + (ctx ? ctx.cb++ : 0); it = `<label class="check"><input type="checkbox" data-ck="${k}" ${S.checks[k] ? 'checked' : ''}> <span>${inline(it.slice(4))}</span></label>`; items += `<li class="cb">${it}</li>`; } else items += `<li>${inline(it)}</li>`; i++; } out += `<ul>${items}</ul>`; continue; }
      if (/^\d+\.\s/.test(t)) { let items = ''; while (i < lines.length && /^\d+\.\s/.test(lines[i].trim())) items += `<li>${inline(lines[i++].trim().replace(/^\d+\.\s/, ''))}</li>`; out += `<ol>${items}</ol>`; continue; }
      if (/^\|/.test(t)) { const rows = []; while (i < lines.length && /^\|/.test(lines[i].trim())) rows.push(lines[i++].trim()); const cells = (r) => r.replace(/^\||\|$/g, '').split('|').map((c) => c.trim()); let tb = '<div class="tbl"><table><thead><tr>' + cells(rows[0]).map((c) => `<th>${inline(c)}</th>`).join('') + '</tr></thead><tbody>'; rows.slice(2).forEach((r) => (tb += '<tr>' + cells(r).map((c) => `<td>${inline(c)}</td>`).join('') + '</tr>')); out += tb + '</tbody></table></div>'; continue; }
      if (!t) { i++; continue; }
      const para = []; while (i < lines.length && lines[i].trim() && !/^(```|:::|\[\[|#{2,3}\s|[-*]\s|\d+\.\s|\|)/.test(lines[i].trim())) para.push(lines[i++].trim());
      out += `<p>${inline(para.join(' '))}</p>`;
    }
    return out;
  }
  const CALL = { tip: ['💡', 'Tip'], warn: ['⚠️', 'Careful'], danger: ['⛔', 'Safety'], info: ['ℹ️', 'Good to know'], try: ['🧪', 'Try it'], hw: ['🔧', 'On real hardware'], mistake: ['🐞', 'Common mistakes'], why: ['🧠', 'Why it works'], key: ['🔑', 'Key points'], challenge: ['🏆', 'Challenge'] };
  function callout(type, title, body) { const c = CALL[type] || ['•', type]; return `<aside class="callout ${type}"><div class="ch">${c[0]} ${inline(title || c[1])}</div>${body}</aside>`; }
  function codeBlock(code, lang) {
    const [lng, ...rest] = lang.split(/\s+/); const title = rest.join(' ');
    let hl = lng === 'python' ? window.Sim.highlight(code) : esc(code).replace(/(^|\n)(\s*(?:#|\/\/|;)[^\n]*)/g, '$1<span class="hl-c">$2</span>') + '\n';
    return `<div class="code"><div class="code-h"><span>${esc(title || { python: 'Python', bash: 'Terminal', cpp: 'C++ (Arduino)', ini: 'Config file', yaml: 'YAML', text: 'Text', c: 'C' }[lng] || lng || 'Code')}</span><button class="copy" aria-label="Copy code">Copy</button></div><pre><code>${hl}</code></pre></div>`;
  }
  function hydrate(root, ctx) {
    $$('.copy', root).forEach((b) => b.addEventListener('click', () => {
      const txt = b.closest('.code').querySelector('code').innerText;
      const done = () => { b.textContent = 'Copied ✓'; setTimeout(() => (b.textContent = 'Copy'), 1500); };
      if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(txt).then(done, () => fallbackCopy(txt, done)); else fallbackCopy(txt, done);
    }));
    $$('input[data-ck]', root).forEach((c) => c.addEventListener('change', () => { S.checks[c.dataset.ck] = c.checked; save(); }));
    $$('.embed', root).forEach((e) => {
      const w = e.dataset.w, a = e.dataset.a;
      if (w === 'fig') return W.figure(e, a);
      if (w === 'lab') {
        const lab = ctx.labs[+a || 0]; if (!lab) return;
        lab.id = ctx.id + '-lab' + (+a || 0);
        lab.onPass = () => {
          const from = e.querySelector('.lab-status') || e;
          FX.burstAt(from, { count: 40 }); FX.confetti({ count: 60 });
          if (!S.labs[lab.id]) { S.labs[lab.id] = true; save(); addXP(50, 'lab complete', from); }
        };
        return window.Sim.mount(e, lab);
      }
      if (w === 'sandbox') return window.Sim.mount(e, { board: a || 'esp32', id: 'sandbox-' + (a || 'esp32'), starter: a === 'pi' ? SANDBOX_PI : SANDBOX_ESP });
      if (W[w]) return W[w](e, a);
    });
  }
  function fallbackCopy(txt, done) { const ta = document.createElement('textarea'); ta.value = txt; document.body.appendChild(ta); ta.select(); try { document.execCommand('copy'); done(); } catch (e) {} ta.remove(); }
  const SANDBOX_ESP = '# Free play: an ESP32 with LEDs on GPIO 2, 4, 18, 19,\n# a button on GPIO14 and a potentiometer on GPIO34.\nfrom machine import Pin, PWM, ADC\nimport time\n\nled = Pin(4, Pin.OUT)\nbutton = Pin(14, Pin.IN, Pin.PULL_UP)\n\nwhile True:\n    if button.value() == 0:\n        led.on()\n    else:\n        led.off()\n    time.sleep_ms(10)\n';
  const SANDBOX_PI = '# Free play: a Raspberry Pi with LEDs on GPIO 17, 27, 22,\n# a button on GPIO26 and a potentiometer on an MCP3008 (channel 0).\nfrom gpiozero import LED, PWMLED, Button, MCP3008\nfrom signal import pause\n\nled = LED(17)\nbutton = Button(26)\n\nbutton.when_pressed = led.toggle\npause()\n';

  /* ---------------- header & nav ---------------- */
  let shownXP = S.xp;
  function renderHeader(bump) {
    const p = pct(); const hs = $('#hdr-stats');
    if (!hs.firstChild) hs.innerHTML = `<span class="xp" title="Experience points"><span aria-hidden="true">⚡</span><b class="xpn">${S.xp}</b> XP</span><span class="ring" role="img"><span class="ringn"></span></span>`;
    const ring = $('.ring', hs); ring.style.setProperty('--p', p); ring.title = p + '% complete'; ring.setAttribute('aria-label', p + '% of course complete'); $('.ringn', hs).textContent = p + '%';
    if (flights === 0 && shownXP !== S.xp) {
      FX.countUp($('.xpn', hs), shownXP, S.xp, 700); shownXP = S.xp;
      if (bump) { const x = $('.xp', hs); x.classList.remove('bump'); void x.offsetWidth; x.classList.add('bump'); }
    }
  }
  function setNav(route) { $$('.nav a').forEach((a) => a.classList.toggle('active', a.dataset.r === route)); }

  /* ---------------- pages ---------------- */
  function home() {
    const nxt = nextLesson(); const started = Object.keys(S.done).length > 0;
    let lead;
    if (started && nxt) {
      const lv = nxt.lv; const d = lv.lessons.filter((l) => S.done[l.id]).length;
      lead = `<a class="resume" href="#/lesson/${nxt.id}" style="--lc:${lv.color}"><span class="l-num">${nxt.num}</span><span><small>Pick up where you left off · Level ${nxt.level}</small><strong>${nxt.title}</strong><span class="fs">${d} of ${lv.lessons.length} done in ${lv.title} · ${nxt.mins} min${nxt.labs && nxt.labs.length ? ' · 🧪 lab' : ''}</span><span class="rbar"><i style="width:${Math.round(d / lv.lessons.length * 100)}%"></i></span></span><span class="go" aria-hidden="true">→</span></a>`;
    } else if (!started) {
      lead = `<section class="how">
        <div class="card spot"><span class="how-i" aria-hidden="true">📘</span><b><em>1</em>Learn it</b><p>Short lessons with diagrams and interactive tools.</p></div>
        <div class="card spot"><span class="how-i" aria-hidden="true">🧪</span><b><em>2</em>Try it</b><p>Code runs instantly on a virtual ESP32 or Pi, with real error messages.</p></div>
        <div class="card spot"><span class="how-i" aria-hidden="true">🔧</span><b><em>3</em>Build it</b><p>Step-by-step checklists for real hardware.</p></div>
        <div class="card spot"><span class="how-i" aria-hidden="true">🏅</span><b><em>4</em>Prove it</b><p>Quizzes, labs, XP and a certificate.</p></div>
      </section>`;
    } else lead = '';
    app.innerHTML = `
      <section class="hero">
        <div class="hero-txt">
          <p class="eyebrow">Free · Offline · No account needed</p>
          <h1 tabindex="-1"><span class="nw">Learn Raspberry Pi &amp; ESP32</span><br> <span class="grad">from first <span class="spark-word">spark</span> to real systems</span></h1>
          <p class="lead">${C.lessonsCount} hands-on lessons across ${C.levels.length} levels. Write real code and run it on the built-in virtual workbench before you own any hardware. Then build it for real.</p>
          <div class="hero-cta">${nxt ? `<a class="btn primary lg" href="#/lesson/${nxt.id}">${started ? 'Continue: ' + nxt.num + ' ' + nxt.title : 'Start lesson 0.1 →'}</a>` : `<a class="btn primary lg" href="#/me">🎓 Get your certificate</a>`}<a class="btn ghost lg" href="#/tools">Open the workbench</a></div>
          <div class="hero-stats"><span><b data-count="${C.lessonsCount}">${C.lessonsCount}</b>lessons</span><span><b data-count="${labsTotal}">${labsTotal}</b>coding labs</span><span><b data-count="${TOOLS.length}">${TOOLS.length}</b>tools</span><span><b data-count="${quizTotal}">${quizTotal}</b>quiz questions</span></div>
        </div>
        <div class="hero-art tilt" aria-hidden="true">${heroArt()}</div>
      </section>
      ${lead}
      <h2 class="map-h">Your learning map</h2>
      <div class="map">${C.levels.map((lv, li) => {
        const d = lv.lessons.filter((l) => S.done[l.id]).length; const full = levelDone(lv);
        return `<section class="level spot rv${full ? ' complete' : ''}" style="--lc:${lv.color}">
          <div class="level-h"><span class="lvnum">${li}</span><div><h3>${lv.title}</h3><p>${lv.blurb}</p></div><span class="lvprog">${d}/${lv.lessons.length}</span><span class="lvbadge" title="${full ? 'Badge earned' : 'Badge: complete every lesson in this level'}" aria-label="${full ? 'Badge earned' : 'Badge not earned yet'}">${lv.badge}</span></div>
          <div class="lvbar" aria-hidden="true"><i style="width:${Math.round(d / lv.lessons.length * 100)}%"></i></div>
          <ol class="trace">${lv.lessons.map((l, i) => { const isNext = nxt && nxt.id === l.id; return `<li class="${S.done[l.id] ? 'done' : (isNext ? 'next' : '')}" style="--i:${i}"><a href="#/lesson/${l.id}"><span class="tnode">${S.done[l.id] ? '✓' : l.num}</span><span class="lt">${l.title}</span>${isNext ? '<span class="upnext">Up next</span>' : ''}<span class="lm">${l.mins} min${l.labs && l.labs.length ? ' · 🧪 lab' : ''}</span></a></li>`; }).join('')}</ol>
        </section>`; }).join('')}</div>`;
    FX.reveal(app);
    $$('.hero-stats [data-count]', app).forEach((b, i) => setTimeout(() => FX.countUp(b, 0, +b.dataset.count, 1100), 250 + i * 120));
    const art = $('.hero-art', app);
    art.addEventListener('click', (e) => FX.burst(e.clientX, e.clientY, { count: 30 }));
  }
  function heroArt() {
    const leds = [['#ff4d6d', 0], ['#ffc83d', 0.45], ['#19d3c5', 0.9]];
    const pins = (n, x, y, dx, w, h) => Array.from({ length: n }, (_, i) => `<rect x="${x + i * dx}" y="${y}" width="${w}" height="${h}" rx=".8" fill="#d4af37"/>`).join('');
    return `<svg viewBox="0 0 440 360">
      <defs>
        <radialGradient id="hglow"><stop offset="0" style="stop-color:var(--acc);stop-opacity:.5"/><stop offset="1" style="stop-color:var(--acc);stop-opacity:0"/></radialGradient>
        <linearGradient id="hsheen" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".16"/><stop offset=".5" stop-color="#fff" stop-opacity="0"/></linearGradient>
        <pattern id="hholes" width="10" height="10" patternUnits="userSpaceOnUse"><rect x="3.5" y="3.5" width="3" height="3" rx=".6" fill="#3a3a3a" opacity=".5"/></pattern>
        ${leds.map(([c], i) => `<radialGradient id="hl${i}"><stop offset="0" stop-color="#fff"/><stop offset=".25" stop-color="${c}"/><stop offset="1" stop-color="${c}" stop-opacity="0"/></radialGradient>`).join('')}
      </defs>
      <circle cx="220" cy="178" r="175" fill="url(#hglow)" opacity=".55"/>
      <g class="h-orbit"><circle cx="220" cy="178" r="168" class="h-ring"/><circle cx="388" cy="178" r="5" class="h-electron"/><circle cx="52" cy="178" r="3.5" class="h-electron e2"/></g>
      <g class="h-board" transform="translate(30 58) rotate(-4)">
        <rect width="214" height="142" rx="12" fill="#1f7a4a"/><rect width="214" height="142" rx="12" fill="url(#hsheen)"/>
        <circle cx="10" cy="10" r="4" fill="#e8dfb8"/><circle cx="204" cy="10" r="4" fill="#e8dfb8"/><circle cx="10" cy="132" r="4" fill="#e8dfb8"/><circle cx="204" cy="132" r="4" fill="#e8dfb8"/>
        <rect x="20" y="8" width="174" height="18" rx="2" fill="#14171f"/>${pins(20, 24, 11, 8.5, 4, 4)}${pins(20, 24, 19, 8.5, 4, 4)}
        <rect x="30" y="46" width="56" height="56" rx="5" fill="#20242e"/><text x="58" y="78" text-anchor="middle" font-size="9" font-weight="700" fill="#8a93ad" font-family="system-ui,sans-serif">BCM</text>
        <rect x="102" y="50" width="36" height="24" rx="3" fill="#20242e"/>
        <rect x="178" y="38" width="44" height="26" rx="3" fill="#c9ced8"/><rect x="178" y="72" width="44" height="26" rx="3" fill="#c9ced8"/><rect x="176" y="106" width="46" height="28" rx="3" fill="#b9bfc9"/>
        <circle cx="150" cy="116" r="3.5" fill="#3ddc84" class="h-blink"/><circle cx="160" cy="116" r="3.5" fill="#ff4d4d"/>
        <text x="30" y="128" font-size="11" font-weight="800" fill="#cfe9d9" font-family="system-ui,sans-serif">Raspberry Pi</text>
      </g>
      <g class="h-board" transform="translate(300 36) rotate(5)">
        <rect width="88" height="152" rx="8" fill="#1d2333"/><rect width="88" height="152" rx="8" fill="url(#hsheen)"/>
        <path d="M16 9 h10 v-4 h10 v4 h10 v-4 h10 v4 h10" fill="none" stroke="#8a909c" stroke-width="2"/>
        <rect x="12" y="16" width="64" height="52" rx="3" fill="#c0c6d0"/><text x="44" y="46" text-anchor="middle" font-size="12" font-weight="800" fill="#2a2f3d" font-family="system-ui,sans-serif">ESP32</text>
        ${Array.from({ length: 14 }, (_, i) => `<rect x="-5" y="${22 + i * 9}" width="9" height="4" fill="#d4af37"/><rect x="84" y="${22 + i * 9}" width="9" height="4" fill="#d4af37"/>`).join('')}
        <circle cx="22" cy="118" r="4" fill="#4aa3ff" class="h-blink" style="animation-duration:.9s"/><rect x="31" y="140" width="26" height="14" rx="2" fill="#c9ced8"/>
      </g>
      <g transform="translate(68 236)">
        <rect width="304" height="94" rx="9" fill="#f2efe6" stroke="#d8d2c0"/>
        <path d="M12 8 H292" stroke="#d33" stroke-width="2"/><path d="M12 86 H292" stroke="#36c" stroke-width="2"/>
        <rect x="10" y="14" width="284" height="10" fill="url(#hholes)"/><rect x="10" y="26" width="284" height="20" fill="url(#hholes)"/><rect x="0" y="45" width="304" height="5" fill="#d8d2c0"/><rect x="10" y="52" width="284" height="20" fill="url(#hholes)"/><rect x="10" y="74" width="284" height="10" fill="url(#hholes)"/>
        ${leds.map((_, i) => { const x = 92 + i * 60; return `<g transform="translate(${x - 34} 56)"><path d="M0 4 H8 M22 4 H30" stroke="#9aa0aa" stroke-width="2"/><rect x="7" y="0" width="16" height="8" rx="3" fill="#e6cfa8"/><rect x="11" y="0" width="2" height="8" fill="#a52a2a"/><rect x="15" y="0" width="2" height="8" fill="#a52a2a"/><rect x="18" y="0" width="2" height="8" fill="#8b4513"/></g>`; }).join('')}
      </g>
      ${leds.map(([c, d], i) => { const x = 160 + i * 60; return `<g class="h-led" style="--d:${d}s" transform="translate(${x} 222)">
        <circle class="halo" r="30" fill="url(#hl${i})"/>
        <path d="M-4 16 V44 M4 16 V40" stroke="#9aa0aa" stroke-width="2.2"/>
        <g class="lens"><path d="M-9 14 V0 a9 9 0 0 1 18 0 V14 Z" fill="${c}"/><rect x="-11" y="13" width="22" height="4" rx="1" fill="${c}"/></g>
        <ellipse cx="-3" cy="-1" rx="2.2" ry="4" fill="#fff" opacity=".55"/></g>`; }).join('')}
      <path d="M120 70 C 118 18, 14 26, 18 170 S 96 268, 146 268" class="h-wire" stroke="#ff6b6b"/>
      <path d="M302 132 C 256 146, 270 226, 232 268" class="h-wire" stroke="#ffc83d"/>
      <path d="M392 112 C 438 160, 424 262, 352 280" class="h-wire" stroke="#4aa3ff"/>
      <path d="M120 70 C 118 18, 14 26, 18 170 S 96 268, 146 268" class="h-current"/>
      <path d="M302 132 C 256 146, 270 226, 232 268" class="h-current" style="animation-duration:.9s"/>
      <path d="M392 112 C 438 160, 424 262, 352 280" class="h-current" style="animation-duration:1.3s"/>
      ${[[54, 30, 0, '#ffc83d'], [404, 22, 0.8, 'var(--acc2)'], [26, 318, 1.6, 'var(--acc)'], [418, 318, 0.4, '#ffc83d'], [236, 14, 1.2, 'var(--acc)']].map(([x, y, d, c]) => `<g transform="translate(${x} ${y})"><path class="h-twk" style="animation-delay:${d}s;fill:${c}" d="M0 -9 L2.2 -2.2 L9 0 L2.2 2.2 L0 9 L-2.2 2.2 L-9 0 L-2.2 -2.2 Z"/></g>`).join('')}
    </svg>`;
  }

  function lesson(id) {
    const L = byId[id]; if (!L) return notFound();
    S.last = id; save();
    const idx = lessons.indexOf(L); const prev = lessons[idx - 1], next = lessons[idx + 1];
    const ctx = { id, cb: 0, labs: L.labs || [] };
    const qs = L.quiz || [];
    app.innerHTML = `<article class="lesson" style="--lc:${L.lv.color}">
      <nav class="crumbs"><a href="#/">Map</a> › <span>Level ${L.level}: ${L.lv.title}</span></nav>
      <header class="l-head"><div class="l-num">${L.num}</div><div><h1 tabindex="-1">${L.title}</h1><p class="l-meta">⏱ ${L.mins} min · ${['Beginner', 'Beginner', 'Beginner', 'Beginner', 'Intermediate', 'Intermediate', 'Advanced'][L.level]}${S.done[id] ? ' · <span class="ok-t">✓ Completed</span>' : ''}</p></div></header>
      ${L.goals ? `<div class="goals"><b>By the end you can:</b><ul>${L.goals.map((g) => `<li>${inline(g)}</li>`).join('')}</ul></div>` : ''}
      <div class="l-body">${md(L.body, ctx)}</div>
      ${qs.length ? `<section class="quiz" aria-label="Check your understanding"><h2>✅ Check your understanding</h2>${qs.map((q, qi) => `<div class="qq" data-qi="${qi}"><p class="qtext"><b>Q${qi + 1}.</b> ${inline(q.q)}</p><div class="opts">${q.o.map((o, oi) => `<button class="opt" data-oi="${oi}">${inline(o)}</button>`).join('')}</div><div class="qexp" aria-live="polite"></div></div>`).join('')}</section>` : ''}
      <div class="complete-bar"><button class="btn primary lg complete" ${S.done[id] ? '' : (qs.length ? 'disabled' : '')}>${S.done[id] ? '✓ Completed · Next lesson →' : 'Mark complete'}</button><span class="cmsg fs">${qs.length && !S.done[id] ? 'Answer every question correctly to complete this lesson.' : ''}</span></div>
      <nav class="pnav">${prev ? `<a href="#/lesson/${prev.id}">← ${prev.num} ${prev.title}</a>` : '<span></span>'}${next ? `<a href="#/lesson/${next.id}">${next.num} ${next.title} →</a>` : ''}</nav>
    </article>`;
    hydrate(app, ctx);
    $('#readbar').style.setProperty('--lc', L.lv.color);
    // quiz logic
    const state = S.quiz[id] || (S.quiz[id] = {}); const solved = new Set();
    const okColors = () => [L.lv.color, getComputedStyle(document.documentElement).getPropertyValue('--ok').trim() || '#3ddc84', '#ffc83d'];
    $$('.qq', app).forEach((qEl) => {
      const qi = +qEl.dataset.qi; const q = qs[qi]; let tried = false;
      if (S.done[id]) { solved.add(qi); qEl.classList.add('solved'); qEl.querySelector(`.opt[data-oi="${q.a}"]`).classList.add('right'); qEl.querySelector('.qexp').innerHTML = inline(q.e || ''); }
      $$('.opt', qEl).forEach((b) => b.addEventListener('click', () => {
        if (qEl.classList.contains('solved')) return;
        const oi = +b.dataset.oi; const ok = oi === q.a;
        if (!tried) { tried = true; if (state[qi] === undefined) { state[qi] = ok; save(); if (ok) addXP(10, 'first-try answer', b); } }
        b.classList.add(ok ? 'right' : 'wrong'); b.disabled = !ok;
        if (ok) { b.classList.add('pop'); FX.burstAt(b, { count: 18, colors: okColors() }); }
        qEl.querySelector('.qexp').innerHTML = ok ? '<b class="ok-t">Correct.</b> ' + inline(q.e || '') : '<b class="bad">Not quite.</b> ' + inline((q.x && q.x[oi]) || 'Have another look and try again.');
        if (ok) { qEl.classList.add('solved'); solved.add(qi); if (solved.size === qs.length && !S.done[id]) { const c = $('.complete', app); c.disabled = false; c.classList.add('charged'); c.textContent = '⚡ Complete lesson'; $('.cmsg', app).textContent = 'All correct. The lesson is charged up: complete it!'; } }
      }));
    });
    const cBtn = $('.complete', app);
    if (!S.done[id] && !qs.length) cBtn.classList.add('charged');
    cBtn.addEventListener('click', () => {
      if (!S.done[id]) {
        S.done[id] = Date.now(); save(); addXP(100, 'lesson complete', cBtn);
        FX.burstAt(cBtn, { count: 36, colors: okColors() });
        const lvUp = levelDone(L.lv); const all = lessons.every((l) => S.done[l.id]);
        if (lvUp) {
          setTimeout(() => FX.celebrate({
            icon: L.lv.badge, color: L.lv.color, kicker: 'Level ' + L.level + ' complete',
            title: L.lv.title,
            text: all ? 'That was the last one. Every level is powered up and your certificate is unlocked!' : 'Badge earned! You powered up a whole level. The next one is ready when you are.',
            button: all ? '🎓 See my certificate' : 'Keep going →',
          }).then((go) => { if (all && go) location.hash = '#/me'; }), 650);
        } else FX.confetti({ count: 70, colors: [L.lv.color] });
      }
      location.hash = next ? '#/lesson/' + next.id : '#/me';
    });
  }

  function tools(sub) {
    const T = TOOLS;
    if (sub) {
      const t = T.find((x) => x[0] === sub); if (!t) return notFound();
      app.innerHTML = `<div class="page"><nav class="crumbs"><a href="#/tools">Tools</a> › ${t[2]}</nav><h1 tabindex="-1">${t[1]} ${t[2]}</h1><p class="lead">${t[3]}</p><div class="embed" data-w="${t[0].split(':')[0]}" data-a="${t[0].split(':')[1] || ''}"></div></div>`;
      return hydrate(app, { id: 'tool', cb: 0, labs: [] });
    }
    app.innerHTML = `<div class="page"><h1 tabindex="-1">Workbench & tools</h1><p class="lead">Everything works offline. Bookmark this page for your projects.</p>
      <div class="tool-grid">${T.map((t) => `<a class="tcard spot" href="#/tools/${t[0]}"><span class="ti">${t[1]}</span><b>${t[2]}</b><small>${t[3]}</small></a>`).join('')}</div></div>`;
  }

  function glossary(term) {
    app.innerHTML = `<div class="page"><h1 tabindex="-1">Glossary</h1><input class="search" type="search" placeholder="Search ${C.glossary.length} terms…" aria-label="Search glossary"><dl class="gloss"></dl></div>`;
    const dl = $('.gloss', app);
    const draw = (q) => { q = (q || '').toLowerCase(); dl.innerHTML = C.glossary.filter(([t, d]) => !q || (t + d).toLowerCase().includes(q)).map(([t, d]) => `<div><dt>${t}</dt><dd>${inline(d)}</dd></div>`).join('') || '<p>No matches.</p>'; };
    const box = $('.search', app); box.addEventListener('input', (e) => draw(e.target.value));
    if (term) { try { box.value = decodeURIComponent(term); } catch (e) { box.value = term; } }
    draw(box.value);
  }

  function fixit(treeId, nodeId) {
    if (!treeId) {
      app.innerHTML = `<div class="page"><h1 tabindex="-1">Fix it: troubleshooter</h1><p class="lead">Answer a few questions and get to the cause. These cover the problems beginners hit most.</p>
        <div class="tool-grid">${Object.entries(C.trees).map(([k, t]) => `<a class="tcard spot" href="#/fix/${k}"><span class="ti">${t.icon}</span><b>${t.title}</b></a>`).join('')}</div></div>`;
      return;
    }
    const T = C.trees[treeId]; if (!T) return notFound();
    const n = T.nodes[nodeId || 'start'];
    app.innerHTML = `<div class="page"><nav class="crumbs"><a href="#/fix">Fix it</a> › ${T.title}</nav><h1 tabindex="-1">${T.icon} ${T.title}</h1>
      <div class="fix-card ${n.fix ? 'is-fix' : ''}">${n.fix ? '<div class="fixlabel">Likely fix</div>' : ''}<div class="fix-q">${md(n.q || n.fix)}</div>
      <div class="fix-opts">${(n.o || []).map(([label, to]) => `<a class="btn" href="#/fix/${treeId}/${to}">${label}</a>`).join('')}</div>
      ${n.fix ? `<div class="fix-opts"><a class="btn primary" href="#/fix/${treeId}">↺ Start over</a><a class="btn ghost" href="#/fix">Other problems</a></div>` : ''}</div></div>`;
    hydrate(app, { id: 'fix', cb: 0, labs: [] });
  }

  function me() {
    const doneN = lessons.filter((l) => S.done[l.id]).length; const all = doneN === lessons.length;
    app.innerHTML = `<div class="page"><h1 tabindex="-1">Your progress</h1>
      <div class="stats"><div><b><i class="n" data-count="${doneN}">0</i>/${lessons.length}</b><span>lessons</span></div><div><b><i class="n" data-count="${Object.keys(S.labs).length}">0</i>/${labsTotal}</b><span>labs</span></div><div><b><i class="n" data-count="${S.xp}">0</i></b><span>XP</span></div><div><b><i class="n" data-count="${C.levels.filter(levelDone).length}">0</i>/${C.levels.length}</b><span>badges</span></div></div>
      <h2>Badges</h2><div class="badges">${C.levels.map((lv, i) => `<div class="badge ${levelDone(lv) ? 'got' : ''}" style="--lc:${lv.color}"><span>${lv.badge}</span><b>${lv.title}</b><small>${levelDone(lv) ? 'Earned' : lv.lessons.filter((l) => S.done[l.id]).length + '/' + lv.lessons.length}</small>${levelDone(lv) ? '' : `<span class="mini" aria-hidden="true"><i style="width:${Math.round(lv.lessons.filter((l) => S.done[l.id]).length / lv.lessons.length * 100)}%"></i></span>`}</div>`).join('')}</div>
      <h2>Certificate</h2>
      ${all ? `<label class="namefield">Name for your certificate <input class="nm" value="${esc(S.name || '')}" placeholder="Your name"></label><button class="btn primary print">🖨 Print / save as PDF</button>` : `<p>Complete all ${lessons.length} lessons to unlock your certificate. ${lessons.length - doneN} to go.</p>`}
      <div class="cert ${all ? '' : 'locked'}"><div class="cert-in"><div class="seal" aria-hidden="true">⚡</div><small>Certificate of completion</small><h2 class="cn">${esc(S.name || 'Your Name')}</h2><p>has completed all ${lessons.length} lessons and ${C.levels.length} levels of</p><h3>${C.title}</h3><p class="fs">Electronics fundamentals · ESP32 &amp; MicroPython · Raspberry Pi &amp; Linux · Sensors &amp; protocols · IoT &amp; MQTT · Low power, reliability &amp; security</p><p class="fs">${new Date().toLocaleDateString()}</p></div></div>
      <h2>Settings</h2>
      <div class="settings">
        <div><b>Theme</b> <button class="btn small th" data-t="light">Light</button><button class="btn small th" data-t="dark">Dark</button><button class="btn small th" data-t="">Match device</button></div>
        <div><b>Text size</b> <button class="btn small sc" data-s="0.9">A−</button><button class="btn small sc" data-s="1">A</button><button class="btn small sc" data-s="1.15">A+</button><button class="btn small sc" data-s="1.3">A++</button></div>
        <div><b>Backup</b> <button class="btn small exp">Export progress</button><label class="btn small">Import progress<input type="file" accept=".json,application/json" class="imp" hidden></label></div>
        <div><b>Start over</b> <button class="btn small danger rst">Reset all progress</button></div>
        <p class="fs">Progress is saved only in this browser on this device. Nothing is sent anywhere. Export a backup file to move to another device.</p>
      </div></div>`;
    $$('.stats .n', app).forEach((b, i) => setTimeout(() => FX.countUp(b, 0, +b.dataset.count, 900), 150 + i * 90));
    const nm = $('.nm', app); if (nm) nm.addEventListener('input', () => { S.name = nm.value; save(); $('.cn', app).textContent = nm.value || 'Your Name'; });
    const pr = $('.print', app); if (pr) pr.addEventListener('click', () => window.print());
    $$('.th', app).forEach((b) => b.addEventListener('click', () => { S.theme = b.dataset.t || null; save(); applyPrefs(); }));
    $$('.sc', app).forEach((b) => b.addEventListener('click', () => { S.scale = +b.dataset.s; save(); applyPrefs(); }));
    $('.exp', app).addEventListener('click', () => { const blob = new Blob([JSON.stringify(S, null, 1)], { type: 'application/json' }); const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'maker-academy-progress.json'; document.body.appendChild(a); a.click(); a.remove(); });
    $('.imp', app).addEventListener('change', (e) => { const f = e.target.files[0]; if (!f) return; f.text().then((t) => { try { const d = JSON.parse(t); if (!d.done) throw 0; S = Object.assign(S, d); save(); toast('Progress imported'); route(); } catch (x) { toast('That file is not a progress backup'); } }); });
    const rst = $('.rst', app); rst.addEventListener('click', () => { if (rst.dataset.armed) { S = { done: {}, quiz: {}, labs: {}, checks: {}, xp: 0, name: '', theme: S.theme, scale: S.scale }; save(); toast('Progress reset'); route(); } else { rst.dataset.armed = 1; rst.textContent = 'Tap again to confirm reset'; setTimeout(() => { rst.dataset.armed = ''; rst.textContent = 'Reset all progress'; }, 3000); } });
  }
  function notFound() { app.innerHTML = '<div class="page"><h1 tabindex="-1">Not found</h1><p><a href="#/">Back to the map</a></p></div>'; }

  /* ---------------- router ---------------- */
  function route() {
    window.Sim.stopAll();
    const parts = (location.hash.replace(/^#\/?/, '') || '').split('/');
    const r = parts[0] || '';
    setNav(r === 'lesson' ? '' : r);
    closePalette(true);
    if (r === '') home(); else if (r === 'lesson') lesson(parts[1]); else if (r === 'tools') tools(parts[1]); else if (r === 'glossary') glossary(parts[1]); else if (r === 'fix') fixit(parts[1], parts[2]); else if (r === 'me') me(); else notFound();
    renderHeader(); window.scrollTo(0, 0);
    app.classList.remove('enter'); void app.offsetWidth; app.classList.add('enter');
    readOn = r === 'lesson' && !!byId[parts[1]]; $('#readbar').classList.toggle('on', readOn); onScroll();
    const h1 = $('h1', app); if (h1) h1.focus({ preventScroll: true });
    document.title = (h1 ? h1.textContent.replace(/\s+/g, ' ').trim() + ' · ' : '') + C.title;
  }

  /* ---------------- reading progress ---------------- */
  let readOn = false;
  function onScroll() {
    if (!readOn) return;
    const max = document.documentElement.scrollHeight - innerHeight;
    $('#readbar').style.setProperty('--rp', max > 0 ? Math.min(1, Math.max(0, scrollY / max)).toFixed(4) : 0);
  }
  addEventListener('scroll', onScroll, { passive: true });

  /* ---------------- quick search (Ctrl/⌘ K or /) ---------------- */
  let palEl = null, palPrev = null;
  const plain = (s) => String(s).replace(/`|\*\*/g, '');
  function palIndex() {
    const it = [];
    lessons.forEach((l) => it.push({ k: 'Lesson', ic: l.num, c: l.lv.color, t: l.title, s: 'Level ' + l.level + ' · ' + l.lv.title + (S.done[l.id] ? ' · ✓ done' : ''), href: '#/lesson/' + l.id, hay: [l.title, l.lv.title, ...(l.goals || [])].join(' ') }));
    TOOLS.forEach((t) => it.push({ k: 'Tool', ic: t[1], t: t[2], s: t[3], href: '#/tools/' + t[0] }));
    Object.entries(C.trees).forEach(([k, t]) => it.push({ k: 'Fix it', ic: t.icon, t: t.title, s: 'Step-by-step troubleshooter', href: '#/fix/' + k }));
    it.push({ k: 'Page', ic: '🗺', t: 'Learning map', s: 'All levels and lessons', href: '#/' }, { k: 'Page', ic: '🏅', t: 'Your progress', s: 'Badges, certificate, settings, backup', href: '#/me' });
    it.push({ k: 'Action', ic: '🌗', t: 'Switch light / dark theme', s: 'Saved on this device', act: () => { S.theme = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark'; save(); applyPrefs(); } });
    C.glossary.forEach(([t, d]) => it.push({ k: 'Term', ic: '📖', t, s: plain(d), href: '#/glossary/' + encodeURIComponent(t) }));
    return it;
  }
  function palSearch(idx, q) {
    q = q.trim().toLowerCase();
    if (!q) { const n = nextLesson(); const n0 = n ? idx.filter((x) => x.href === '#/lesson/' + n.id).map((x) => Object.assign({}, x, { k: 'Up next' })) : []; return n0.concat(idx.filter((x) => x.k === 'Page' || x.k === 'Action' || x.k === 'Tool')); }
    const words = q.split(/\s+/); const bonus = { Lesson: 8, Tool: 6, 'Fix it': 5, Page: 4, Action: 4, Term: 0 };
    return idx.map((x) => {
      const t = x.t.toLowerCase(); const hay = t + ' ' + (x.hay || x.s).toLowerCase();
      if (!words.every((w) => hay.includes(w))) return null;
      let sc = bonus[x.k] || 0; if (t === q) sc += 200; else if (t.startsWith(q)) sc += 100; else if (t.includes(q)) sc += 60;
      words.forEach((w) => { if (t.includes(w)) sc += 12; });
      return [sc, x];
    }).filter(Boolean).sort((a, b) => b[0] - a[0]).slice(0, 40).map((x) => x[1]);
  }
  function palMark(text, q) {
    let h = esc(text); const ws = q.trim().split(/\s+/).filter((w) => w.length > 0).map((w) => esc(w).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
    if (ws.length) h = h.replace(new RegExp('(' + ws.join('|') + ')', 'gi'), '<mark>$1</mark>');
    return h;
  }
  function openPalette() {
    if (palEl) return;
    palPrev = document.activeElement; const idx = palIndex();
    palEl = document.createElement('div'); palEl.className = 'pal';
    palEl.innerHTML = `<div class="pal-box" role="dialog" aria-modal="true" aria-label="Search the academy">
      <div class="pal-in"><span aria-hidden="true">🔍</span><input type="text" role="combobox" aria-expanded="true" aria-controls="pal-list" aria-autocomplete="list" aria-label="Search lessons, tools and terms" placeholder="Search lessons, tools, terms…" spellcheck="false" autocomplete="off"><kbd>esc</kbd></div>
      <ul class="pal-list" id="pal-list" role="listbox" aria-label="Results"></ul>
      <div class="pal-foot"><span><kbd>↑</kbd> <kbd>↓</kbd> move</span><span><kbd>↵</kbd> open</span><span><kbd>esc</kbd> close</span><span style="margin-left:auto">${lessons.length} lessons · ${TOOLS.length} tools · ${C.glossary.length} terms</span></div></div>`;
    document.body.appendChild(palEl);
    const inp = $('input', palEl), list = $('.pal-list', palEl); let res = [], sel = 0;
    const mark = () => {
      $$('[role=option]', list).forEach((li, i) => li.setAttribute('aria-selected', i === sel ? 'true' : 'false'));
      const cur = $('#pal-' + sel, list);
      if (cur) { inp.setAttribute('aria-activedescendant', cur.id); cur.scrollIntoView({ block: 'nearest' }); } else inp.removeAttribute('aria-activedescendant');
    };
    const draw = () => {
      res = palSearch(idx, inp.value); sel = 0;
      list.innerHTML = res.length ? res.map((x, i) => `<li role="option" id="pal-${i}" data-i="${i}" aria-selected="false"><span class="pal-ic" style="--c:${x.c || 'var(--acc)'}" aria-hidden="true">${esc(String(x.ic))}</span><span class="pal-m"><span class="pal-t">${palMark(x.t, inp.value)}</span><span class="pal-s">${esc(x.s)}</span></span><span class="pal-k">${x.k}</span></li>`).join('')
        : '<li class="pal-none">No matches. Try “LED”, “I2C” or “resistor”.</li>';
      mark();
    };
    const go = (i) => { const x = res[i]; if (!x) return; closePalette(true); if (x.act) { x.act(); toast('Theme switched'); return; } if (location.hash === x.href) route(); else location.hash = x.href; };
    inp.addEventListener('input', draw);
    inp.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowDown') { e.preventDefault(); sel = Math.min(res.length - 1, sel + 1); mark(); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); sel = Math.max(0, sel - 1); mark(); }
      else if (e.key === 'Enter') { e.preventDefault(); go(sel); }
      else if (e.key === 'Escape') { e.preventDefault(); closePalette(); }
      else if (e.key === 'Tab') e.preventDefault();
    });
    list.addEventListener('click', (e) => { const li = e.target.closest('[data-i]'); if (li) go(+li.dataset.i); });
    list.addEventListener('mousemove', (e) => { const li = e.target.closest('[data-i]'); if (li && +li.dataset.i !== sel) { sel = +li.dataset.i; mark(); } });
    palEl.addEventListener('mousedown', (e) => { if (e.target === palEl) { e.preventDefault(); closePalette(); } });
    draw(); inp.focus();
  }
  function closePalette(navigating) {
    if (!palEl) return; palEl.remove(); palEl = null;
    if (!navigating && palPrev && palPrev.focus && document.contains(palPrev)) palPrev.focus({ preventScroll: true });
  }
  const isMac = /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);
  const kb = $('.kbtn kbd'); if (kb) kb.textContent = isMac ? '⌘K' : 'Ctrl K';
  $('.kbtn').addEventListener('click', openPalette);
  document.addEventListener('keydown', (e) => {
    if ((e.metaKey || e.ctrlKey) && !e.altKey && (e.key === 'k' || e.key === 'K')) { e.preventDefault(); if (palEl) closePalette(); else openPalette(); return; }
    const a = document.activeElement; const typing = a && (/^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName) || a.isContentEditable);
    if (e.key === '/' && !palEl && !typing && !e.metaKey && !e.ctrlKey && !e.altKey && !document.querySelector('.cele')) { e.preventDefault(); openPalette(); }
  });

  window.addEventListener('hashchange', route);
  route();
  window.__app = { S, lessons, md };
})();
