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
  const addXP = (n, why) => { S.xp += n; save(); toast('+' + n + ' XP · ' + why); renderHeader(); };

  /* ---------------- course index ---------------- */
  const lessons = []; C.levels.forEach((lv, li) => lv.lessons.forEach((l, i) => { l.level = li; l.num = li + '.' + (i + 1); l.lv = lv; lessons.push(l); }));
  const byId = Object.fromEntries(lessons.map((l) => [l.id, l]));
  const levelDone = (lv) => lv.lessons.every((l) => S.done[l.id]);
  const pct = () => Math.round(lessons.filter((l) => S.done[l.id]).length / lessons.length * 100);
  const nextLesson = () => lessons.find((l) => !S.done[l.id]);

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
        lab.onPass = () => { if (!S.labs[lab.id]) { S.labs[lab.id] = true; save(); addXP(50, 'lab complete'); } };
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
  function renderHeader() {
    const p = pct();
    $('#hdr-stats').innerHTML = `<span class="xp" title="Experience points">⚡ ${S.xp} XP</span><span class="ring" style="--p:${p}" title="${p}% complete" aria-label="${p}% of course complete"><span>${p}%</span></span>`;
  }
  function setNav(route) { $$('.nav a').forEach((a) => a.classList.toggle('active', a.dataset.r === route)); }

  /* ---------------- pages ---------------- */
  function home() {
    const nxt = nextLesson(); const started = Object.keys(S.done).length > 0;
    app.innerHTML = `
      <section class="hero">
        <div class="hero-txt">
          <p class="eyebrow">Free · Offline · No account needed</p>
          <h1 tabindex="-1">Learn Raspberry Pi &amp; ESP32<br><span class="grad">from first spark to real systems</span></h1>
          <p class="lead">${C.lessonsCount} hands-on lessons across 7 levels. Write real code and run it on the built-in virtual workbench before you own any hardware. Then build it for real.</p>
          <div class="hero-cta">${nxt ? `<a class="btn primary lg" href="#/lesson/${nxt.id}">${started ? 'Continue: ' + nxt.num + ' ' + nxt.title : 'Start lesson 0.1 →'}</a>` : `<a class="btn primary lg" href="#/me">🎓 Get your certificate</a>`}<a class="btn ghost lg" href="#/tools">Open the workbench</a></div>
        </div>
        <div class="hero-art" aria-hidden="true">${heroArt()}</div>
      </section>
      <section class="how">
        <div class="card"><b>1 · Learn it</b><p>Short lessons with diagrams and interactive tools.</p></div>
        <div class="card"><b>2 · Try it</b><p>Code runs instantly on a virtual ESP32 or Pi, with real error messages.</p></div>
        <div class="card"><b>3 · Build it</b><p>Step-by-step checklists for real hardware.</p></div>
        <div class="card"><b>4 · Prove it</b><p>Quizzes, labs, XP and a certificate.</p></div>
      </section>
      <h2 class="map-h">Your learning map</h2>
      <div class="map">${C.levels.map((lv, li) => {
        const d = lv.lessons.filter((l) => S.done[l.id]).length;
        return `<section class="level" style="--lc:${lv.color}">
          <div class="level-h"><span class="lvnum">${li}</span><div><h3>${lv.title}</h3><p>${lv.blurb}</p></div><span class="lvprog">${d}/${lv.lessons.length}${levelDone(lv) ? ' 🏅' : ''}</span></div>
          <ol class="trace">${lv.lessons.map((l) => `<li class="${S.done[l.id] ? 'done' : (nxt && nxt.id === l.id ? 'next' : '')}"><a href="#/lesson/${l.id}"><span class="tnode">${S.done[l.id] ? '✓' : l.num}</span><span class="lt">${l.title}</span><span class="lm">${l.mins} min${l.labs && l.labs.length ? ' · 🧪 lab' : ''}</span></a></li>`).join('')}</ol>
        </section>`; }).join('')}</div>`;
  }
  function heroArt() {
    return `<svg viewBox="0 0 320 260"><defs><linearGradient id="hg" x1="0" x2="1"><stop offset="0" stop-color="var(--acc)"/><stop offset="1" stop-color="var(--acc2)"/></linearGradient></defs>
      <rect x="30" y="40" width="160" height="110" rx="12" class="pcb-green"/><rect x="45" y="50" width="130" height="12" rx="2" class="hdr"/><rect x="60" y="80" width="40" height="40" rx="4" class="chip-dark"/>
      <rect x="200" y="120" width="70" height="110" rx="8" class="pcb-dark"/><rect x="212" y="130" width="46" height="34" rx="3" class="shield"/>
      <path d="M190 95 C 230 95, 210 140, 235 140" class="hero-wire"/><path d="M100 150 C 100 200, 160 210, 200 200" class="hero-wire"/>
      <circle cx="80" cy="200" r="16" class="hero-led"/><path d="M80 216 V240 M88 216 V236" class="leg"/>
      <circle cx="270" cy="60" r="6" fill="url(#hg)"/><circle cx="20" cy="220" r="4" fill="url(#hg)"/></svg>`;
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
    // quiz logic
    const state = S.quiz[id] || (S.quiz[id] = {}); const solved = new Set();
    $$('.qq', app).forEach((qEl) => {
      const qi = +qEl.dataset.qi; const q = qs[qi]; let tried = false;
      if (S.done[id]) { solved.add(qi); qEl.classList.add('solved'); qEl.querySelector(`.opt[data-oi="${q.a}"]`).classList.add('right'); qEl.querySelector('.qexp').innerHTML = inline(q.e || ''); }
      $$('.opt', qEl).forEach((b) => b.addEventListener('click', () => {
        if (qEl.classList.contains('solved')) return;
        const oi = +b.dataset.oi; const ok = oi === q.a;
        if (!tried) { tried = true; if (state[qi] === undefined) { state[qi] = ok; save(); if (ok) addXP(10, 'first-try answer'); } }
        b.classList.add(ok ? 'right' : 'wrong'); b.disabled = !ok;
        qEl.querySelector('.qexp').innerHTML = ok ? '<b class="ok-t">Correct.</b> ' + inline(q.e || '') : '<b class="bad">Not quite.</b> ' + inline((q.x && q.x[oi]) || 'Have another look and try again.');
        if (ok) { qEl.classList.add('solved'); solved.add(qi); if (solved.size === qs.length && !S.done[id]) { const c = $('.complete', app); c.disabled = false; $('.cmsg', app).textContent = 'Nice work. You can complete the lesson.'; } }
      }));
    });
    $('.complete', app).addEventListener('click', () => {
      if (!S.done[id]) { S.done[id] = Date.now(); save(); addXP(100, 'lesson complete'); if (levelDone(L.lv)) setTimeout(() => toast('🏅 Level ' + L.level + ' badge earned: ' + L.lv.title), 1600); }
      location.hash = next ? '#/lesson/' + next.id : '#/me';
    });
  }

  function tools(sub) {
    const T = [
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
    if (sub) {
      const t = T.find((x) => x[0] === sub); if (!t) return notFound();
      app.innerHTML = `<div class="page"><nav class="crumbs"><a href="#/tools">Tools</a> › ${t[2]}</nav><h1 tabindex="-1">${t[1]} ${t[2]}</h1><p class="lead">${t[3]}</p><div class="embed" data-w="${t[0].split(':')[0]}" data-a="${t[0].split(':')[1] || ''}"></div></div>`;
      return hydrate(app, { id: 'tool', cb: 0, labs: [] });
    }
    app.innerHTML = `<div class="page"><h1 tabindex="-1">Workbench & tools</h1><p class="lead">Everything works offline. Bookmark this page for your projects.</p>
      <div class="tool-grid">${T.map((t) => `<a class="tcard" href="#/tools/${t[0]}"><span class="ti">${t[1]}</span><b>${t[2]}</b><small>${t[3]}</small></a>`).join('')}</div></div>`;
  }

  function glossary() {
    app.innerHTML = `<div class="page"><h1 tabindex="-1">Glossary</h1><input class="search" type="search" placeholder="Search ${C.glossary.length} terms…" aria-label="Search glossary"><dl class="gloss"></dl></div>`;
    const dl = $('.gloss', app);
    const draw = (q) => { q = (q || '').toLowerCase(); dl.innerHTML = C.glossary.filter(([t, d]) => !q || (t + d).toLowerCase().includes(q)).map(([t, d]) => `<div><dt>${t}</dt><dd>${inline(d)}</dd></div>`).join('') || '<p>No matches.</p>'; };
    $('.search', app).addEventListener('input', (e) => draw(e.target.value)); draw();
  }

  function fixit(treeId, nodeId) {
    if (!treeId) {
      app.innerHTML = `<div class="page"><h1 tabindex="-1">Fix it: troubleshooter</h1><p class="lead">Answer a few questions and get to the cause. These cover the problems beginners hit most.</p>
        <div class="tool-grid">${Object.entries(C.trees).map(([k, t]) => `<a class="tcard" href="#/fix/${k}"><span class="ti">${t.icon}</span><b>${t.title}</b></a>`).join('')}</div></div>`;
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
    const labsTotal = lessons.reduce((a, l) => a + (l.labs ? l.labs.length : 0), 0);
    app.innerHTML = `<div class="page"><h1 tabindex="-1">Your progress</h1>
      <div class="stats"><div><b>${doneN}/${lessons.length}</b><span>lessons</span></div><div><b>${Object.keys(S.labs).length}/${labsTotal}</b><span>labs</span></div><div><b>${S.xp}</b><span>XP</span></div><div><b>${C.levels.filter(levelDone).length}/${C.levels.length}</b><span>badges</span></div></div>
      <h2>Badges</h2><div class="badges">${C.levels.map((lv, i) => `<div class="badge ${levelDone(lv) ? 'got' : ''}" style="--lc:${lv.color}"><span>${lv.badge}</span><b>${lv.title}</b><small>${levelDone(lv) ? 'Earned' : lv.lessons.filter((l) => S.done[l.id]).length + '/' + lv.lessons.length}</small></div>`).join('')}</div>
      <h2>Certificate</h2>
      ${all ? `<label class="namefield">Name for your certificate <input class="nm" value="${esc(S.name || '')}" placeholder="Your name"></label><button class="btn primary print">🖨 Print / save as PDF</button>` : `<p>Complete all ${lessons.length} lessons to unlock your certificate. ${lessons.length - doneN} to go.</p>`}
      <div class="cert ${all ? '' : 'locked'}"><div class="cert-in"><small>Certificate of completion</small><h2 class="cn">${esc(S.name || 'Your Name')}</h2><p>has completed all ${lessons.length} lessons and ${C.levels.length} levels of</p><h3>${C.title}</h3><p class="fs">Electronics fundamentals · ESP32 &amp; MicroPython · Raspberry Pi &amp; Linux · Sensors &amp; protocols · IoT &amp; MQTT · Low power, reliability &amp; security</p><p class="fs">${new Date().toLocaleDateString()}</p></div></div>
      <h2>Settings</h2>
      <div class="settings">
        <div><b>Theme</b> <button class="btn small th" data-t="light">Light</button><button class="btn small th" data-t="dark">Dark</button><button class="btn small th" data-t="">Match device</button></div>
        <div><b>Text size</b> <button class="btn small sc" data-s="0.9">A−</button><button class="btn small sc" data-s="1">A</button><button class="btn small sc" data-s="1.15">A+</button><button class="btn small sc" data-s="1.3">A++</button></div>
        <div><b>Backup</b> <button class="btn small exp">Export progress</button><label class="btn small">Import progress<input type="file" accept=".json,application/json" class="imp" hidden></label></div>
        <div><b>Start over</b> <button class="btn small danger rst">Reset all progress</button></div>
        <p class="fs">Progress is saved only in this browser on this device. Nothing is sent anywhere. Export a backup file to move to another device.</p>
      </div></div>`;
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
    if (r === '') home(); else if (r === 'lesson') lesson(parts[1]); else if (r === 'tools') tools(parts[1]); else if (r === 'glossary') glossary(); else if (r === 'fix') fixit(parts[1], parts[2]); else if (r === 'me') me(); else notFound();
    renderHeader(); window.scrollTo(0, 0);
    const h1 = $('h1', app); if (h1) h1.focus({ preventScroll: true });
    document.title = (h1 ? h1.textContent.replace(/\s+/g, ' ').trim() + ' · ' : '') + C.title;
  }
  window.addEventListener('hashchange', route);
  route();
  window.__app = { S, lessons, md };
})();
