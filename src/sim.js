/* =====================================================================
   Virtual Bench: a Python-subset interpreter + simulated ESP32 / Raspberry Pi
   - Translates a teaching subset of Python into async JavaScript
   - MicroPython: machine.Pin, PWM, ADC, time   |  Pi: gpiozero LED, PWMLED, Button, MCP3008
   - Realistic "teaching moment" errors (flash pins, input-only pins, floating inputs, pin in use)
   ===================================================================== */
(function () {
  'use strict';
  const AsyncFunction = Object.getPrototypeOf(async function () {}).constructor;
  const STOP = { __stop: true };
  const isStop = (e) => e === STOP;

  class PyError extends Error {
    constructor(type, msg, line, hint) { super(msg); this.pyType = type; this.line = line; this.hint = hint; }
  }

  /* ---------------------------------------------------------------
     1. Lexing helpers
     --------------------------------------------------------------- */
  // Split a line into code and string parts, drop comments.
  function lexLine(src, lineNo) {
    const parts = []; let code = ''; let i = 0;
    while (i < src.length) {
      const c = src[i];
      if (c === '#') break;
      if (c === '"' || c === "'") {
        if (src.substr(i, 3) === c + c + c) {
          throw new PyError('SyntaxError', 'Triple-quoted strings are not supported in the simulator.', lineNo, 'Use # comments for notes, and normal "quotes" for text.');
        }
        // detect prefix letter(s) directly before the quote
        let prefix = '';
        const m = code.match(/(^|[^\w])([fFrRbB]{1,2})$/);
        if (m) { prefix = m[2].toLowerCase(); code = code.slice(0, code.length - m[2].length); }
        let j = i + 1, s = '';
        while (j < src.length && src[j] !== c) { if (src[j] === '\\') { s += src[j] + (src[j + 1] || ''); j += 2; continue; } s += src[j]; j++; }
        if (j >= src.length) throw new PyError('SyntaxError', 'This line has a string that is never closed.', lineNo, 'Every opening quote needs a matching closing quote on the same line.');
        if (code) { parts.push({ t: 'code', v: code }); code = ''; }
        parts.push({ t: 'str', v: s, q: c, prefix });
        i = j + 1; continue;
      }
      code += c; i++;
    }
    if (code) parts.push({ t: 'code', v: code });
    return parts;
  }

  // Bracket depth of a raw line (ignoring strings and comments); used to join continuation lines.
  function bracketDelta(src) {
    let d = 0, q = null;
    for (let i = 0; i < src.length; i++) {
      const c = src[i];
      if (q) { if (c === '\\') { i++; continue; } if (c === q) q = null; continue; }
      if (c === '#') break;
      if (c === '"' || c === "'") { q = c; continue; }
      if ('([{'.includes(c)) d++; else if (')]}'.includes(c)) d--;
    }
    return d;
  }

  /* ---------------------------------------------------------------
     2. Expression translation
     --------------------------------------------------------------- */
  function translateExpr(src, ctx, lineNo) {
    const parts = lexLine(src, lineNo);
    const strs = [];
    let combined = '';
    for (const p of parts) {
      if (p.t === 'code') combined += p.v;
      else { combined += '⟦' + strs.length + '⟧'; strs.push(p); }
    }
    let s = combined;
    if (/\blambda\b/.test(s)) throw new PyError('SyntaxError', 'lambda is not supported in the simulator.', lineNo, 'Define a small function with def instead.');
    if (/\bnot\s+in\b|(?<![\w.])in\b/.test(s)) throw new PyError('SyntaxError', 'The "in" operator is only supported in for-loops here.', lineNo, 'Compare values directly, for example: if x == 1 or x == 2:');
    s = s.replace(/\bTrue\b/g, 'true').replace(/\bFalse\b/g, 'false').replace(/\bNone\b/g, 'null');
    s = s.replace(/\bis\s+not\b/g, '!==').replace(/\bis\b/g, '===');
    s = s.replace(/\band\b/g, '&&').replace(/\bor\b/g, '||').replace(/\bnot\b\s*/g, '!');
    s = floorDiv(s);
    s = s.replace(/\.append\(/g, '.push(');
    s = kwargs(s);
    // awaits
    s = s.replace(/(^|[^\w.])((?:time|utime)\.(?:sleep|sleep_ms|sleep_us))\s*\(/g, '$1await $2(');
    s = s.replace(/(^|[^\w.])(sleep|sleep_ms|sleep_us|pause)\s*\(/g, '$1await $2(');
    s = s.replace(/(^|[^\w.])([\w.]+)\.(wait_for_press|wait_for_release)\s*\(/g, '$1await $2.$3(');
    for (const fn of ctx.userFuncs) {
      s = s.replace(new RegExp('(^|[^\\w.])(' + fn + ')\\s*\\(', 'g'), '$1await $2(');
    }
    s = s.replace(/await\s+await/g, 'await');
    // restore strings
    s = s.replace(/⟦(\d+)⟧/g, (_, n) => {
      const p = strs[+n];
      if (p.prefix.includes('f')) return fstring(p.v, ctx, lineNo);
      return p.q + p.v + p.q;
    });
    return s;
  }

  function fstring(body, ctx, lineNo) {
    let out = '`', i = 0;
    while (i < body.length) {
      const c = body[i];
      if (c === '{' && body[i + 1] === '{') { out += '{'; i += 2; continue; }
      if (c === '}' && body[i + 1] === '}') { out += '}'; i += 2; continue; }
      if (c === '{') {
        let j = i + 1, depth = 1, expr = '';
        while (j < body.length && depth) { if (body[j] === '{') depth++; if (body[j] === '}') depth--; if (depth) expr += body[j]; j++; }
        let spec = null; const m = expr.match(/^(.*?):([^:\]\)]*)$/);
        if (m && !/[\[\(]/.test(m[2])) { expr = m[1]; spec = m[2]; }
        const js = translateExpr(expr.replace(/'/g, '"'), ctx, lineNo);
        out += spec ? '${__fmt(' + js + ',"' + spec + '")}' : '${__str(' + js + ')}';
        i = j; continue;
      }
      if (c === '`') { out += '\\`'; i++; continue; }
      if (c === '$') { out += '\\$'; i++; continue; }
      out += c; i++;
    }
    return out + '`';
  }


  // Python floor division with correct precedence: a * b // c  ->  Math.floor((a * b)/(c))
  function floorDiv(s) {
    let guard = 0;
    while (s.includes('//') && guard++ < 50) {
      const i = s.indexOf('//');
      // left operand: walk back across a multiplicative chain
      let j = i - 1, depth = 0;
      while (j >= 0) {
        const c = s[j];
        if (c === ')' || c === ']') depth++;
        else if (c === '(' || c === '[') { if (depth === 0) break; depth--; }
        else if (depth === 0 && /[+\-,=<>!&|?:]/.test(c)) break;
        j--;
      }
      const left = s.slice(j + 1, i).trim();
      // right operand: one term (optional sign, name/number/dots, calls and indexing)
      let k = i + 2; while (s[k] === ' ') k++;
      const start = k; if (s[k] === '-' || s[k] === '+') k++;
      let d = 0;
      while (k < s.length) {
        const c = s[k];
        if (c === '(' || c === '[') d++;
        else if (c === ')' || c === ']') { if (d === 0) break; d--; }
        else if (d === 0 && !/[\w.\u27E6\u27E7]/.test(c)) break;
        k++;
      }
      const right = s.slice(start, k).trim();
      const pre = s.slice(0, j + 1), lead = s.slice(j + 1, i).match(/^\s*/)[0];
      s = pre + lead + 'Math.floor((' + left + ')/(' + right + '))' + s.slice(k);
    }
    return s;
  }

  // Convert Python keyword arguments  f(a, b=1)  ->  f(a, __kw("b",1))
  function kwargs(s) {
    let out = ''; const stack = []; // {ch, kwOpen, argStart}
    for (let i = 0; i < s.length; i++) {
      const c = s[i];
      const top = stack[stack.length - 1];
      if (top && top.ch === '(' && top.argStart) {
        if (/\s/.test(c)) { out += c; continue; }
        const m = s.slice(i).match(/^([A-Za-z_]\w*)\s*=(?!=)/);
        if (m) { out += '__kw("' + m[1] + '",'; top.kwOpen = true; i += m[0].length - 1; top.argStart = false; continue; }
        top.argStart = false;
      }
      if ('([{'.includes(c)) { stack.push({ ch: c, kwOpen: false, argStart: c === '(' }); out += c; continue; }
      if (')]}'.includes(c)) { const t = stack.pop(); if (t && t.kwOpen) out += ')'; out += c; continue; }
      if (c === ',' && top && top.ch === '(') { if (top.kwOpen) { out += ')'; top.kwOpen = false; } out += c; top.argStart = true; continue; }
      out += c;
    }
    return out;
  }

  /* ---------------------------------------------------------------
     3. Program translation (indentation -> blocks)
     --------------------------------------------------------------- */
  const KNOWN_MODULES = {
    esp32: ['machine', 'time', 'utime', 'random', 'math'],
    pi: ['gpiozero', 'time', 'signal', 'random', 'math'],
  };
  const HARDWARE_ONLY = {
    network: 'Wi-Fi is not simulated. This code runs on a real ESP32: follow the "On real hardware" steps in the lesson.',
    socket: 'Networking is not simulated. Run this one on real hardware.',
    urequests: 'Networking is not simulated. Run this one on real hardware.',
    requests: 'Networking is not simulated. Run this one on real hardware.',
    umqtt: 'MQTT is not simulated here. Use the MQTT Playground in Level 5, then run this on real hardware.',
    dht: 'Sensors beyond the button and potentiometer run on real hardware. Follow the lesson steps.',
    ssd1306: 'Displays are not simulated. Run this on real hardware.',
    neopixel: 'NeoPixels are not simulated yet. Run this on real hardware.',
    bluetooth: 'Bluetooth is not simulated. Run this on real hardware.',
    esp32: 'The esp32 module is hardware-specific. Run this on real hardware.',
    flask: 'Flask runs on the Raspberry Pi itself. Follow the lesson steps on real hardware.',
    smbus2: 'I2C is not simulated. Run this on real hardware.',
    'RPi.GPIO': 'RPi.GPIO does not work on Raspberry Pi 5. This course uses gpiozero, which works on every model: from gpiozero import LED',
  };

  function translateProgram(code, board) {
    const raw = code.replace(/\t/g, '    ').split('\n');
    // Join continuation lines
    const lines = []; // {no, indent, text}
    for (let i = 0; i < raw.length; i++) {
      let text = raw[i]; const no = i + 1;
      let depth = bracketDelta(text);
      while (depth > 0 && i + 1 < raw.length) { i++; text += ' ' + raw[i].trim(); depth += bracketDelta(raw[i]); }
      const stripped = text.replace(/\s+$/, '');
      const body = stripped.trim();
      if (!body || body.startsWith('#')) continue;
      lines.push({ no, indent: stripped.length - stripped.trimStart().length, text: body });
    }
    // Pre-pass: user functions, assigned names, imports
    const userFuncs = new Set(); const assigned = new Set(); const imported = new Set();
    for (const l of lines) {
      let m;
      if ((m = l.text.match(/^def\s+([A-Za-z_]\w*)/))) userFuncs.add(m[1]);
      if ((m = l.text.match(/^for\s+([A-Za-z_]\w*)\s+in\b/))) assigned.add(m[1]);
      if ((m = l.text.match(/^([A-Za-z_]\w*)\s*(?:\+|-|\*|\/|%|\/\/|\*\*)?=(?!=)/))) assigned.add(m[1]);
      if ((m = l.text.match(/^import\s+(.+)$/))) m[1].split(',').forEach((x) => { const p = x.trim().split(/\s+as\s+/); imported.add((p[1] || p[0]).split('.')[0]); });
      if ((m = l.text.match(/^from\s+\S+\s+import\s+(.+)$/))) m[1].split(',').forEach((x) => { const p = x.trim().split(/\s+as\s+/); imported.add(p[1] || p[0]); });
      if ((m = l.text.match(/^global\s+(.+)$/))) m[1].split(',').forEach((x) => assigned.add(x.trim()));
    }
    const ctx = { userFuncs, board };
    const lets = [...assigned].filter((n) => !imported.has(n) && !userFuncs.has(n));
    const out = [];
    if (lets.length) out.push('let ' + lets.join(', ') + ';');
    const stack = [0]; let expectIndent = false; let openerLine = 0; const declared = new Set();

    for (const l of lines) {
      const { no, indent, text } = l;
      if (expectIndent) {
        if (indent <= stack[stack.length - 1]) throw new PyError('IndentationError', 'Expected an indented block after line ' + openerLine + '.', no, 'Lines inside an if, while, for or def must be indented (4 spaces).');
        stack.push(indent); expectIndent = false;
      } else if (indent > stack[stack.length - 1]) {
        throw new PyError('IndentationError', 'Unexpected indent.', no, 'Only indent lines that belong to a block ending in a colon (:).');
      }
      while (indent < stack[stack.length - 1]) { stack.pop(); out.push('}'); }
      if (indent !== stack[stack.length - 1]) throw new PyError('IndentationError', 'This line\'s indentation does not line up with any block above it.', no, 'Use exactly 4 spaces per level, and line up with the block you mean.');

      // statement types
      let m; let js = null; let opener = false; let noLine = false;
      const t = text;
      const needsColon = /^(if|elif|else|while|for|def|try|except|finally)\b/.test(t);
      const tNoComment = (() => { try { return lexLine(t, no).map((p) => p.t === 'code' ? p.v : (p.prefix || '') + p.q + p.v + p.q).join('').trim(); } catch (e) { throw e; } })();
      if (needsColon && !tNoComment.endsWith(':')) throw new PyError('SyntaxError', 'Expected a colon (:) at the end of this line.', no, 'Lines that start a block (if, while, for, def, else...) always end with a colon.');
      const T = tNoComment;

      if ((m = T.match(/^if\s+(.+):$/))) { js = 'if (' + translateExpr(m[1], ctx, no) + ') {'; opener = true; }
      else if ((m = T.match(/^elif\s+(.+):$/))) { js = 'else if (' + translateExpr(m[1], ctx, no) + ') {'; opener = true; noLine = true; }
      else if (/^else\s*:$/.test(T)) { js = 'else {'; opener = true; noLine = true; }
      else if ((m = T.match(/^while\s+(.+):$/))) { js = 'while (' + translateExpr(m[1], ctx, no) + ') { await __tick();'; opener = true; }
      else if ((m = T.match(/^for\s+([A-Za-z_]\w*)\s+in\s+(.+):$/))) { js = 'for (' + m[1] + ' of __iter(' + translateExpr(m[2], ctx, no) + ')) { await __tick();'; opener = true; }
      else if ((m = T.match(/^def\s+([A-Za-z_]\w*)\s*\((.*)\)\s*:$/))) { js = 'async function ' + m[1] + '(' + m[2].replace(/\bNone\b/g, 'null').replace(/\bTrue\b/g, 'true').replace(/\bFalse\b/g, 'false') + ') {'; opener = true; }
      else if (/^try\s*:$/.test(T)) { js = 'try {'; opener = true; }
      else if ((m = T.match(/^except\b(.*):$/))) {
        const spec = m[1].trim(); let name = '__e';
        const asm = spec.match(/\bas\s+([A-Za-z_]\w*)$/); if (asm) name = asm[1];
        if (/KeyboardInterrupt/.test(spec)) js = 'catch (' + name + ') { if (!__isStop(' + name + ')) throw ' + name + '; __stopped=false; __cleanup=true;';
        else js = 'catch (' + name + ') { if (__isStop(' + name + ')) throw ' + name + ';';
        opener = true; noLine = true;
      }
      else if (/^finally\s*:$/.test(T)) { js = 'finally { __stopped=false; __cleanup=true;'; opener = true; noLine = true; }
      else if (/^pass$/.test(T)) js = ';';
      else if (/^break$/.test(T)) js = 'break;';
      else if (/^continue$/.test(T)) js = 'continue;';
      else if ((m = T.match(/^return\b\s*(.*)$/))) js = 'return ' + (m[1] ? translateExpr(m[1], ctx, no) : '') + ';';
      else if (/^global\s+/.test(T)) js = ';';
      else if ((m = T.match(/^import\s+(.+)$/))) {
        js = m[1].split(',').map((x) => {
          const p = x.trim().split(/\s+as\s+/); const mod = p[0]; const alias = (p[1] || mod).split('.')[0];
          if (declared.has(alias)) return ''; declared.add(alias);
          return 'var ' + alias + ' = __mod(' + JSON.stringify(mod) + ',' + no + ');';
        }).join(' ');
      }
      else if ((m = T.match(/^from\s+(\S+)\s+import\s+(.+)$/))) {
        const mod = m[1];
        if (m[2].trim() === '*') js = '__mod(' + JSON.stringify(mod) + ',' + no + '); ' + (MODULE_NAMES[mod] || []).filter((n) => !declared.has(n) && declared.add(n)).map((n) => 'var ' + n + ' = __from(' + JSON.stringify(mod) + ',' + JSON.stringify(n) + ',' + no + ');').join(' ');
        else js = m[2].replace(/[()]/g, '').split(',').map((x) => {
          const p = x.trim().split(/\s+as\s+/); const name = p[0]; const alias = p[1] || name;
          if (declared.has(alias)) return ''; declared.add(alias);
          return 'var ' + alias + ' = __from(' + JSON.stringify(mod) + ',' + JSON.stringify(name) + ',' + no + ');';
        }).join(' ');
      }
      else if ((m = T.match(/^(class|with|async|yield|assert|del|raise|nonlocal)\b/))) {
        throw new PyError('SyntaxError', '"' + m[1] + '" is not supported in the simulator.', no, 'The simulator covers the core Python you need for GPIO. Real hardware supports full Python.');
      }
      else if (/^[A-Za-z_]\w*\s*,\s*[A-Za-z_][\w\s,]*=(?!=)/.test(T)) {
        throw new PyError('SyntaxError', 'Assigning several variables at once (a, b = ...) is not supported in the simulator.', no, 'Assign one variable per line.');
      }
      else {
        // expression or assignment. Python augmented //= etc.
        let e = T;
        const am = e.match(/^([A-Za-z_][\w.\[\]"']*)\s*\/\/=\s*(.+)$/);
        if (am) e = am[1] + ' = ' + am[1] + ' // (' + am[2] + ')';
        js = translateExpr(e, ctx, no) + ';';
      }
      out.push((noLine ? '' : '__L=' + no + '; ') + js);
      if (opener) { expectIndent = true; openerLine = no; }
    }
    if (expectIndent) throw new PyError('SyntaxError', 'The program ends right after a line ending in ":"; that block needs at least one indented line.', openerLine, 'Add an indented line, or the word pass.');
    while (stack.length > 1) { stack.pop(); out.push('}'); }
    return out.join('\n');
  }

  const MODULE_NAMES = {
    machine: ['Pin', 'PWM', 'ADC', 'freq', 'reset', 'deepsleep', 'lightsleep'],
    time: ['sleep', 'sleep_ms', 'sleep_us', 'ticks_ms', 'ticks_us', 'ticks_diff', 'time', 'monotonic'],
    utime: ['sleep', 'sleep_ms', 'sleep_us', 'ticks_ms', 'ticks_us', 'ticks_diff', 'time'],
    gpiozero: ['LED', 'PWMLED', 'Button', 'MCP3008'],
    signal: ['pause'],
    random: ['randint', 'random', 'choice', 'uniform'],
    math: ['sin', 'cos', 'sqrt', 'pi', 'floor', 'ceil'],
  };

  /* ---------------------------------------------------------------
     4. Python value helpers
     --------------------------------------------------------------- */
  function pyRepr(v, inner) {
    if (v === true) return 'True'; if (v === false) return 'False';
    if (v === null || v === undefined) return 'None';
    if (typeof v === 'number') { if (!isFinite(v)) return v > 0 ? 'inf' : '-inf'; return String(Math.round(v * 1e10) / 1e10); }
    if (typeof v === 'string') return inner ? "'" + v + "'" : v;
    if (Array.isArray(v)) return '[' + v.map((x) => pyRepr(x, true)).join(', ') + ']';
    if (v && v.__repr) return v.__repr();
    if (typeof v === 'function') return '<function ' + (v.name || '') + '>';
    if (typeof v === 'object') return '{' + Object.keys(v).map((k) => "'" + k + "': " + pyRepr(v[k], true)).join(', ') + '}';
    return String(v);
  }
  function fmt(v, spec) {
    const m = spec.match(/^([<>^]?)(\d*)(?:\.(\d+))?([fdx%]?)$/);
    if (!m) return pyRepr(v);
    let s;
    if (m[4] === 'f') s = Number(v).toFixed(m[3] ? +m[3] : 6);
    else if (m[4] === '%') s = (Number(v) * 100).toFixed(m[3] ? +m[3] : 6) + '%';
    else if (m[4] === 'd') s = String(Math.trunc(v));
    else if (m[4] === 'x') s = Math.trunc(v).toString(16);
    else s = pyRepr(v);
    const w = m[2] ? +m[2] : 0;
    if (s.length < w) s = m[1] === '<' ? s.padEnd(w) : (m[1] === '^' ? s.padStart(Math.floor((w + s.length) / 2)).padEnd(w) : s.padStart(w));
    return s;
  }
  class KW { constructor(k, v) { this.k = k; this.v = v; } }
  function splitArgs(args) { const pos = [], kw = {}; for (const a of args) { if (a instanceof KW) kw[a.k] = a.v; else pos.push(a); } return { pos, kw }; }
  function range(a, b, c) {
    if (b === undefined) { b = a; a = 0; } if (c === undefined) c = 1;
    if (c === 0) throw new PyError('ValueError', 'range() step must not be zero');
    const r = []; if (c > 0) for (let i = a; i < b; i += c) r.push(i); else for (let i = a; i > b; i += c) r.push(i);
    if (r.length > 1e6) throw new PyError('MemoryError', 'That range is too large for the simulator.');
    return r;
  }

  /* ---------------------------------------------------------------
     5. Benches (virtual hardware)
     --------------------------------------------------------------- */
  const BENCHES = {
    esp32: {
      name: 'ESP32 DevKit (MicroPython)',
      leds: [ { pin: 2, color: '#4aa3ff', label: 'On-board LED', wiring: 'GPIO2 (built in)' },
              { pin: 4, color: '#ff4d4d', label: 'Red LED', wiring: 'GPIO4 → 220Ω → LED → GND' },
              { pin: 18, color: '#3ddc84', label: 'Green LED', wiring: 'GPIO18 → 220Ω → LED → GND' },
              { pin: 19, color: '#ffc83d', label: 'Yellow LED', wiring: 'GPIO19 → 220Ω → LED → GND' } ],
      button: { pin: 14, wiring: 'GPIO14 → button → GND' },
      pot: { pin: 34, wiring: '3.3V ─ pot ─ GND, wiper → GPIO34' },
      validPins: [0,1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18,19,21,22,23,25,26,27,32,33,34,35,36,37,38,39],
    },
    pi: {
      name: 'Raspberry Pi (Python + gpiozero)',
      leds: [ { pin: 17, color: '#ff4d4d', label: 'Red LED', wiring: 'GPIO17 (pin 11) → 330Ω → LED → GND' },
              { pin: 27, color: '#3ddc84', label: 'Green LED', wiring: 'GPIO27 (pin 13) → 330Ω → LED → GND' },
              { pin: 22, color: '#ffc83d', label: 'Yellow LED', wiring: 'GPIO22 (pin 15) → 330Ω → LED → GND' } ],
      button: { pin: 26, wiring: 'GPIO26 (pin 37) → button → GND' },
      pot: { pin: 'CH0', wiring: 'Pot → MCP3008 channel 0 (SPI). The Pi has no analog inputs of its own.' },
      validPins: Array.from({ length: 28 }, (_, i) => i),
    },
  };

  /* ---------------------------------------------------------------
     6. Runtime
     --------------------------------------------------------------- */
  class Runtime {
    constructor(board, hooks) {
      this.board = board; this.bench = BENCHES[board]; this.hooks = hooks;
      this.reset();
    }
    reset() {
      this.pins = {}; this.log = { out: [], prints: [], inp: [] }; this.t0 = performance.now();
      this.stopped = false; this.running = false; this.timers = []; this.bg = new Set(); this.claimed = {}; this.warned = {};
      this.buttonDown = false; this.physDown = false; this.potFrac = this.potFrac == null ? 0.5 : this.potFrac;
    }
    now() { return performance.now() - this.t0; }
    print(s, cls) { this.log.prints.push(s); this.hooks.print(s, cls); }
    warnOnce(key, msg) { if (this.warned[key]) return; this.warned[key] = true; this.print('⚠ ' + msg, 'warn'); }
    setLevel(pin, v) {
      const p = this.pins[pin] || (this.pins[pin] = {});
      if (p.level === v) return; p.level = v;
      this.log.out.push({ t: this.now(), pin, v });
      this.hooks.pinChanged(pin, v);
    }
    level(pin) { const p = this.pins[pin]; return p && p.level ? p.level : 0; }
    readInput(pin, pull) {
      if (this.bench.button.pin === pin) {
        if (this.buttonDown) return 0;
        if (pull === 'up') return 1; if (pull === 'down') return 0;
        this.warnOnce('float' + pin, 'GPIO' + pin + ' is floating: when the button is not pressed, nothing pulls the pin high or low, so it reads random values. Turn on the internal pull-up resistor.');
        return Math.random() < 0.5 ? 0 : 1;
      }
      if (pull === 'up') return 1; if (pull === 'down') return 0;
      return Math.random() < 0.5 ? 0 : 1;
    }
    physicalButton(down) {
      if (this.physDown === down) return; this.physDown = down;
      this.log.inp.push({ t: this.now(), down });
      // Real switches "bounce": the contacts chatter for a few milliseconds.
      const seq = [[0, down], [1, !down], [2.5, down], [4, !down], [6, down]];
      seq.forEach(([ms, v]) => { const id = setTimeout(() => this.setButton(v), ms); });
    }
    setButton(down) {
      if (this.buttonDown === down) return; this.buttonDown = down;
      const bp = this.bench.button.pin; const p = this.pins[bp];
      if (p && p.irqs) for (const irq of p.irqs) {
        if ((down && irq.trigger & 2) || (!down && irq.trigger & 1)) this.callHandler(irq.handler, irq.pinObj);
      }
      if (p && p.gz) { const b = p.gz; const tnow = performance.now(); if (b._bt) { if (tnow - (b._last || -1e9) < b._bt * 1000) return; b._last = tnow; } if (down && b.when_pressed) this.callHandler(b.when_pressed, b); if (!down && b.when_released) this.callHandler(b.when_released, b); b._waiters.forEach((w) => w(down)); }
    }
    callHandler(fn, arg) {
      if (!this.running || typeof fn !== 'function') return;
      Promise.resolve().then(() => (fn.length ? fn(arg) : fn())).catch((e) => { if (!isStop(e)) this.fail(e); });
    }
    addTimer(id) { this.timers.push(id); return id; }
    clearTimers() { this.timers.forEach((t) => { clearInterval(t); clearTimeout(t); }); this.timers = []; }

    validatePin(n, ctxName) {
      if (typeof n === 'string') { const m = n.match(/^(?:GPIO|BCM)?(\d+)$/i); if (m) n = +m[1]; }
      if (typeof n !== 'number' || !Number.isInteger(n)) throw new PyError('TypeError', ctxName + ' needs a pin number, like 4');
      if (!this.bench.validPins.includes(n)) throw new PyError('ValueError', 'invalid pin: GPIO' + n + ' does not exist on this board');
      return n;
    }

    /* ---------- MicroPython machine module ---------- */
    machine() {
      const rt = this;
      function Pin(...args) {
        const { pos, kw } = splitArgs(args);
        const id = rt.validatePin(pos[0], 'Pin()');
        const mode = pos[1] !== undefined ? pos[1] : kw.mode;
        const pull = pos[2] !== undefined ? pos[2] : kw.pull;
        if (id >= 6 && id <= 11) throw new PyError('HardwareError', 'GPIO' + id + ' is wired to the ESP32\'s internal flash memory chip. Using it would crash the board.', null, 'Never use GPIO6 to GPIO11. Pick a safe pin such as 4, 13, 18, 19, 21, 22, 23, 25, 26, 27, 32 or 33.');
        if (mode === 'OUT' && id >= 34) throw new PyError('ValueError', 'GPIO' + id + ' is input-only and cannot be an output', null, 'GPIO34 to GPIO39 can only read signals. Choose another pin for LEDs.');
        if (pull && id >= 34) rt.warnOnce('pull' + id, 'GPIO34 to GPIO39 have no internal pull-up or pull-down resistors, so that setting is ignored. Use an external resistor.');
        if ([0, 2, 5, 12, 15].includes(id) && id !== 2) rt.warnOnce('strap' + id, 'GPIO' + id + ' is a "strapping" pin that affects how the ESP32 boots. It works, but avoid it for beginner projects.');
        const st = rt.pins[id] || (rt.pins[id] = {});
        if (mode) st.mode = mode; st.pull = pull === 'PULL_UP' ? 'up' : pull === 'PULL_DOWN' ? 'down' : (pull === undefined ? st.pull : null);
        if (kw.value !== undefined && st.mode === 'OUT') rt.setLevel(id, kw.value ? 1 : 0);
        const obj = {
          __repr: () => 'Pin(' + id + ')', _id: id,
          value(v) {
            if (v === undefined) { if (st.mode === 'OUT') return rt.level(id) ? 1 : 0; return rt.readInput(id, st.pull); }
            if (st.mode !== 'OUT') { rt.warnOnce('notout' + id, 'GPIO' + id + ' is not set as an output (use Pin(' + id + ', Pin.OUT)), so writing to it does nothing.'); return; }
            rt.setLevel(id, v ? 1 : 0);
          },
          on() { obj.value(1); }, off() { obj.value(0); },
          toggle() { obj.value(rt.level(id) ? 0 : 1); },
          init(...a) { const r = Pin(id, ...a); return r; },
          irq(...a) {
            const { pos: p, kw: k } = splitArgs(a);
            const handler = p[0] !== undefined ? p[0] : k.handler; const trig = p[1] !== undefined ? p[1] : (k.trigger !== undefined ? k.trigger : 3);
            st.irqs = st.irqs || []; st.irqs.push({ handler, trigger: trig, pinObj: obj });
          },
        };
        return obj;
      }
      Object.assign(Pin, { OUT: 'OUT', IN: 'IN', OPEN_DRAIN: 'OPEN_DRAIN', PULL_UP: 'PULL_UP', PULL_DOWN: 'PULL_DOWN', IRQ_RISING: 1, IRQ_FALLING: 2 });
      function PWM(...args) {
        const { pos, kw } = splitArgs(args);
        const pin = pos[0]; if (!pin || pin._id === undefined) throw new PyError('TypeError', 'PWM() needs a Pin, for example PWM(Pin(4))');
        const id = pin._id; if (id >= 34) throw new PyError('ValueError', 'GPIO' + id + ' is input-only, so it cannot output PWM');
        const st = rt.pins[id] || (rt.pins[id] = {}); st.mode = 'PWM';
        let f = kw.freq || 5000; let duty = 0;
        const apply = () => rt.setLevel(id, duty);
        if (kw.duty_u16 !== undefined) duty = kw.duty_u16 / 65535; else if (kw.duty !== undefined) duty = kw.duty / 1023;
        apply();
        const o = {
          __repr: () => 'PWM(Pin(' + id + '), freq=' + f + ', duty_u16=' + Math.round(duty * 65535) + ')',
          freq(v) { if (v === undefined) return f; if (v < 1 || v > 40000000) throw new PyError('ValueError', 'frequency out of range'); f = v; },
          duty_u16(v) { if (v === undefined) return Math.round(duty * 65535); if (v < 0 || v > 65535) throw new PyError('ValueError', 'duty_u16 must be between 0 and 65535'); duty = v / 65535; apply(); },
          duty(v) { if (v === undefined) return Math.round(duty * 1023); if (v < 0 || v > 1023) throw new PyError('ValueError', 'duty must be between 0 and 1023'); duty = v / 1023; apply(); },
          deinit() { duty = 0; apply(); st.mode = null; },
        };
        return o;
      }
      function ADC(...args) {
        const { pos, kw } = splitArgs(args);
        const pin = pos[0]; if (!pin || pin._id === undefined) throw new PyError('TypeError', 'ADC() needs a Pin, for example ADC(Pin(34))');
        const id = pin._id;
        const adc1 = [32, 33, 34, 35, 36, 37, 38, 39]; const adc2 = [0, 2, 4, 12, 13, 14, 15, 25, 26, 27];
        if (!adc1.includes(id) && !adc2.includes(id)) throw new PyError('ValueError', 'GPIO' + id + ' has no ADC (analog input)');
        if (adc2.includes(id)) rt.warnOnce('adc2', 'GPIO' + id + ' is on ADC2, which stops working while Wi-Fi is on. Prefer ADC1 pins (GPIO32 to GPIO39).');
        const read = () => (id === rt.bench.pot.pin ? rt.potFrac : 0) * (0.995 + Math.random() * 0.01);
        return {
          __repr: () => 'ADC(Pin(' + id + '))',
          read() { return Math.max(0, Math.min(4095, Math.round(read() * 4095))); },
          read_u16() { return Math.max(0, Math.min(65535, Math.round(read() * 65535))); },
          read_uv() { return Math.round(read() * 3300000); },
          atten() {}, width() {},
        };
      }
      ADC.ATTN_0DB = 0; ADC.ATTN_2_5DB = 1; ADC.ATTN_6DB = 2; ADC.ATTN_11DB = 3; ADC.WIDTH_12BIT = 3;
      return {
        Pin, PWM, ADC,
        freq: () => 160000000,
        reset: () => { rt.print('[machine.reset() - the board would reboot now]', 'info'); throw STOP; },
        deepsleep: (ms) => { rt.print('[deep sleep for ' + (ms || 'ever') + ' ms - the board would draw a few microamps, then reboot and run main.py from the top]', 'info'); throw STOP; },
        lightsleep: (ms) => rt.sleep((ms || 0) / 1000),
      };
    }

    /* ---------- gpiozero ---------- */
    gpiozero() {
      const rt = this;
      function claim(n, who) {
        n = rt.validatePin(n, who + '()');
        if (rt.claimed[n]) throw new PyError('GPIOPinInUse', 'pin GPIO' + n + ' is already in use by ' + rt.claimed[n], null, 'Each pin can belong to only one device. Create it once, near the top of your program.');
        if (n === 0 || n === 1) rt.warnOnce('id' + n, 'GPIO0 and GPIO1 are reserved for HAT identification. Use another pin.');
        rt.claimed[n] = who + '(' + n + ')'; return n;
      }
      function outputDevice(cls, args) {
        const { pos, kw } = splitArgs(args);
        const n = claim(pos[0], cls); const st = rt.pins[n] || (rt.pins[n] = {}); st.mode = 'OUT';
        let blinkTimer = null; const pwm = cls === 'PWMLED';
        const activeHigh = kw.active_high !== false;
        const set = (v) => rt.setLevel(n, activeHigh ? v : 1 - v);
        const stopBlink = () => { if (blinkTimer) { clearTimeout(blinkTimer); blinkTimer = null; } rt.bg.delete(n); };
        const dev = {
          __repr: () => '<gpiozero.' + cls + ' object on pin GPIO' + n + ', active_high=' + (activeHigh ? 'True' : 'False') + ', is_active=' + (rt.level(n) ? 'True' : 'False') + '>',
          on: () => { stopBlink(); set(1); },
          off: () => { stopBlink(); set(0); },
          toggle: () => { stopBlink(); set(rt.level(n) > 0 ? 0 : 1); },
          close: () => { stopBlink(); set(0); delete rt.claimed[n]; },
          blink: (...a) => {
            const { pos: p, kw: k } = splitArgs(a);
            const on = p[0] !== undefined ? p[0] : (k.on_time !== undefined ? k.on_time : 1);
            const off = p[1] !== undefined ? p[1] : (k.off_time !== undefined ? k.off_time : 1);
            let count = p[2] !== undefined ? p[2] : (k.n !== undefined ? k.n : null);
            stopBlink();
            const step = (state) => {
              if (!rt.running) return; set(state ? 1 : 0);
              if (!state && count !== null && --count <= 0) { blinkTimer = null; rt.bg.delete(n); return; }
              blinkTimer = rt.addTimer(setTimeout(() => step(!state), (state ? on : off) * 1000));
            };
            rt.bg.add(n); step(true);
          },
          pulse: (...a) => {
            const { pos: p, kw: k } = splitArgs(a);
            const fin = p[0] !== undefined ? p[0] : (k.fade_in_time !== undefined ? k.fade_in_time : 1);
            const fout = p[1] !== undefined ? p[1] : (k.fade_out_time !== undefined ? k.fade_out_time : 1);
            stopBlink(); const t0 = performance.now();
            const step = () => { if (!rt.running) return; const t = ((performance.now() - t0) / 1000) % (fin + fout); set(t < fin ? t / fin : 1 - (t - fin) / fout); blinkTimer = rt.addTimer(setTimeout(step, 30)); };
            rt.bg.add(n); step();
          },
          get is_lit() { return rt.level(n) > 0; }, get is_active() { return rt.level(n) > 0; },
          get value() { return pwm ? rt.level(n) : (rt.level(n) > 0 ? 1 : 0); },
          set value(v) { stopBlink(); if (v < 0 || v > 1) throw new PyError('OutputDeviceBadValue', 'PWM value must be between 0 and 1'); if (!pwm && v !== 0 && v !== 1 && v !== true && v !== false) throw new PyError('OutputDeviceBadValue', 'LED value must be 0 or 1. Use PWMLED for brightness.'); set(+v); },
          get pin() { return { __repr: () => 'GPIO' + n }; },
        };
        if (kw.initial_value) set(1);
        return dev;
      }
      function LED(...a) { return outputDevice('LED', a); }
      function PWMLED(...a) { return outputDevice('PWMLED', a); }
      function Button(...args) {
        const { pos, kw } = splitArgs(args);
        const n = claim(pos[0], 'Button'); const st = rt.pins[n] || (rt.pins[n] = {}); st.mode = 'IN';
        const pullUp = kw.pull_up === undefined ? true : kw.pull_up;
        const pull = pullUp === true ? 'up' : (pullUp === false ? 'down' : null);
        const b = {
          __repr: () => '<gpiozero.Button object on pin GPIO' + n + ', pull_up=' + (pullUp ? 'True' : 'False') + ', is_active=' + (b.is_pressed ? 'True' : 'False') + '>',
          _waiters: new Set(), when_pressed: null, when_released: null,
          get is_pressed() { if (!pullUp) { const v = rt.readInput(n, pull); return v === 1; } return rt.readInput(n, pull) === 0; },
          get value() { return b.is_pressed ? 1 : 0; },
          wait_for_press: (timeout) => new Promise((res, rej) => { if (rt.buttonDown) return res(true); const w = (down) => { if (down) { b._waiters.delete(w); res(true); } }; b._waiters.add(w); rt._pending.add({ rej, w, set: b._waiters }); }),
          wait_for_release: () => new Promise((res, rej) => { if (!rt.buttonDown) return res(true); const w = (down) => { if (!down) { b._waiters.delete(w); res(true); } }; b._waiters.add(w); rt._pending.add({ rej, w, set: b._waiters }); }),
          close: () => { delete rt.claimed[n]; },
        };
        if (!pullUp) rt.warnOnce('pd' + n, 'This button is wired to GND but pull_up=False was set. With the pin pulled down, pressing the button changes nothing. Leave pull_up at its default (True).');
        b._bt = kw.bounce_time || null; st.gz = b; return b;
      }
      function MCP3008(...args) {
        const { pos, kw } = splitArgs(args);
        const ch = pos[0] !== undefined ? pos[0] : (kw.channel || 0);
        return { __repr: () => '<gpiozero.MCP3008 channel=' + ch + '>', get value() { return ch === 0 ? Math.round(rt.potFrac * 1023) / 1023 : 0; }, get voltage() { return ch === 0 ? rt.potFrac * 3.3 : 0; }, close() {} };
      }
      return { LED, PWMLED, Button, MCP3008 };
    }

    async sleep(s) {
      if (typeof s !== 'number' || s < 0) throw new PyError('ValueError', 'sleep length must be a non-negative number');
      if (this.stopped) throw STOP;
      await new Promise((r) => { const id = setTimeout(() => { this.timers = this.timers.filter((x) => x !== id); r(); }, s * 1000); this.timers.push(id); this._wake = r; });
      if (this.stopped) throw STOP;
    }

    async run(code) {
      this.reset(); this.running = true; this._pending = new Set();
      this.hooks.state('running');
      let js;
      try { js = translateProgram(code, this.board); }
      catch (e) { this.fail(e); return; }
      const rt = this; let ticks = 0; let lastYield = performance.now();
      const mods = {
        time: {
          sleep: (s) => rt.sleep(s), sleep_ms: (ms) => rt.sleep(ms / 1000), sleep_us: (us) => rt.sleep(us / 1e6),
          ticks_ms: () => Math.floor(rt.now()), ticks_us: () => Math.floor(rt.now() * 1000), ticks_diff: (a, b) => a - b,
          time: () => Date.now() / 1000, monotonic: () => rt.now() / 1000,
        },
        random: { randint: (a, b) => a + Math.floor(Math.random() * (b - a + 1)), random: Math.random, choice: (l) => l[Math.floor(Math.random() * l.length)], uniform: (a, b) => a + Math.random() * (b - a) },
        math: { sin: Math.sin, cos: Math.cos, sqrt: Math.sqrt, pi: Math.PI, floor: Math.floor, ceil: Math.ceil },
        signal: { pause: () => new Promise((res, rej) => { rt._pending.add({ rej }); }) },
      };
      mods.utime = mods.time;
      const env = {
        __L: 0,
        __mod: (name, line) => {
          const base = name.split('.')[0];
          if (!KNOWN_MODULES[rt.board].includes(base)) {
            if (base === 'machine' && rt.board === 'pi') throw new PyError('ImportError', 'no module named machine', line, '"machine" is MicroPython for microcontrollers like the ESP32. On a Raspberry Pi, use gpiozero.');
            if (base === 'gpiozero' && rt.board === 'esp32') throw new PyError('ImportError', 'no module named gpiozero', line, 'gpiozero is a Raspberry Pi library. On the ESP32, use: from machine import Pin');
            const hw = HARDWARE_ONLY[name] || HARDWARE_ONLY[base];
            throw new PyError('ImportError', 'no module named ' + name + ' in the simulator', line, hw || 'The simulator includes: ' + KNOWN_MODULES[rt.board].join(', '));
          }
          if (base === 'machine') return rt._machine || (rt._machine = rt.machine());
          if (base === 'gpiozero') return rt._gz || (rt._gz = rt.gpiozero());
          return mods[base];
        },
      };
      env.__from = (mod, name, line) => { const m = env.__mod(mod, line); if (!(name in m)) throw new PyError('ImportError', "cannot import name '" + name + "' from '" + mod + "'", line); return m[name]; };
      const builtins = {
        print: (...args) => { const { pos, kw } = splitArgs(args); rt.print(pos.map((x) => pyRepr(x)).join(kw.sep !== undefined ? kw.sep : ' ') + (kw.end !== undefined && kw.end !== '\n' ? '' : '')); },
        range, __kw: (k, v) => new KW(k, v),
        __iter: (x) => { if (typeof x === 'string' || Array.isArray(x)) return x; if (x && typeof x === 'object') return Object.keys(x); throw new PyError('TypeError', 'that value is not iterable'); },
        len: (x) => (x && x.length !== undefined ? x.length : Object.keys(x || {}).length),
        str: (x) => pyRepr(x), int: (x) => { const n = typeof x === 'string' ? parseInt(x, 10) : Math.trunc(x); if (Number.isNaN(n)) throw new PyError('ValueError', "invalid literal for int(): '" + x + "'"); return n; },
        float: (x) => { const n = parseFloat(x); if (Number.isNaN(n)) throw new PyError('ValueError', "could not convert to float: '" + x + "'"); return n; },
        bool: (x) => !!x && !(Array.isArray(x) && !x.length), abs: Math.abs,
        round: (x, n) => (n ? Math.round(x * 10 ** n) / 10 ** n : Math.round(x)),
        min: (...a) => Math.min(...(a.length === 1 && Array.isArray(a[0]) ? a[0] : a)), max: (...a) => Math.max(...(a.length === 1 && Array.isArray(a[0]) ? a[0] : a)),
        sum: (l) => l.reduce((x, y) => x + y, 0), list: (x) => Array.from(x || []),
        input: () => { throw new PyError('NotSupported', 'input() needs a keyboard attached to the board.', null, 'Use the button or potentiometer as your input instead.'); },
        __str: pyRepr, __fmt: fmt, __isStop: isStop,
        __tick: async () => {
          if (rt.stopped) throw STOP;
          if (++ticks > 20000000) throw new PyError('Timeout', 'The program ran too long without pausing.');
          if (performance.now() - lastYield > 25) { await new Promise((r) => setTimeout(r, 0)); lastYield = performance.now(); if (rt.stopped) throw STOP; }
        },
      };
      const names = Object.keys(builtins);
      const body = 'let __stopped=false, __cleanup=false;\n' + js;
      let fn;
      try { fn = new AsyncFunction('__env', ...names, 'with (__env) {\n' + body + '\n}'); }
      catch (e) {
        try { fn = new AsyncFunction('__env', ...names, body.replace(/__L=/g, '__env.__L=')); }
        catch (e2) { this.fail(new PyError('SyntaxError', 'Python could not understand part of this program.', null, 'Check for missing brackets, quotes or colons. The simulator supports a teaching subset of Python.')); return; }
      }
      this.envRef = env;
      try {
        await fn(env, ...names.map((n) => builtins[n]));
        // program finished; keep running if background work (blink, handlers) exists
        const hasHandlers = Object.values(this.pins).some((p) => (p.irqs && p.irqs.length) || (p.gz && (p.gz.when_pressed || p.gz.when_released)));
        if (this.bg.size && !hasHandlers) {
          // allow background blink to continue for a while
          this.print('[program reached the end; background tasks keep running until you press Stop]', 'info');
          return;
        }
        if (hasHandlers) { this.print('[main code finished; button handlers stay active until you press Stop]', 'info'); return; }
        this.finish('done');
      } catch (e) {
        if (isStop(e)) { this.finish('stopped'); return; }
        this.fail(e);
      }
    }
    fail(e) {
      let line = e.line || (this.envRef && this.envRef.__L) || null;
      let type = e.pyType, msg = e.message, hint = e.hint;
      if (!type) {
        const m = String(e.message || e);
        const ref = m.match(/^(\w+) is not defined/);
        if (ref) { type = 'NameError'; msg = "name '" + ref[1] + "' isn't defined"; hint = /^(Pin|PWM|ADC)$/.test(ref[1]) ? 'Did you forget: from machine import ' + ref[1] + ' ?' : /^(LED|Button|PWMLED|sleep)$/.test(ref[1]) ? (ref[1] === 'sleep' ? 'Did you forget: from time import sleep ?' : 'Did you forget: from gpiozero import ' + ref[1] + ' ?') : 'Check the spelling. Python is case-sensitive: Led and LED are different names.'; }
        else if (/is not a function/.test(m)) { type = 'TypeError'; const n = (m.match(/([\w.]+) is not a function/) || [])[1] || 'that'; msg = n + ' is not something you can call'; hint = /\.(\w+)$/.test(n) ? "That object has no method called '" + n.split('.').pop() + "'. Check the spelling and the lesson's examples." : 'Check spelling and brackets.'; }
        else if (/Cannot read prop|undefined/.test(m)) { type = 'AttributeError'; msg = 'tried to use something that does not exist yet'; hint = 'Check spelling of variable and method names.'; }
        else { type = 'Error'; msg = m; }
      }
      this.print((type || 'Error') + (line ? ' (line ' + line + ')' : '') + ': ' + msg, 'err');
      if (hint) this.print('💡 ' + hint, 'hint');
      this.hooks.errorLine(line);
      this.finish('error');
    }
    finish(state) {
      this.running = false; this.stopped = true; this.clearTimers();
      if (this._pending) this._pending.forEach((p) => { if (p.set) p.set.delete(p.w); try { p.rej(STOP); } catch (e) {} });
      this.hooks.state(state);
    }
    stop() {
      if (!this.running) return;
      this.stopped = true; this.clearTimers();
      if (this._pending) this._pending.forEach((p) => { if (p.set) p.set.delete(p.w); p.rej(STOP); });
      if (this._wake) this._wake();
      setTimeout(() => { if (this.running) this.finish('stopped'); }, 60);
    }
  }

  /* ---------------------------------------------------------------
     7. Syntax highlighting
     --------------------------------------------------------------- */
  const KW_RE = /\b(def|if|elif|else|while|for|in|return|import|from|as|try|except|finally|break|continue|pass|and|or|not|is|True|False|None|global|class|with|lambda)\b/;
  function esc(s) { return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }
  function highlight(code) {
    const re = /(#[^\n]*)|([fFrRbB]?"(?:[^"\\\n]|\\.)*"?|[fFrRbB]?'(?:[^'\\\n]|\\.)*'?)|(\b\d+(?:\.\d+)?\b)|(\b(?:def|if|elif|else|while|for|in|return|import|from|as|try|except|finally|break|continue|pass|and|or|not|is|global|class|with|lambda)\b)|(\b(?:True|False|None)\b)|(\b(?:print|range|len|int|str|float|round|abs|min|max|sleep|sleep_ms)\b(?=\())|([A-Za-z_]\w*(?=\())/g;
    let out = '', last = 0, m;
    while ((m = re.exec(code))) {
      out += esc(code.slice(last, m.index));
      const cls = m[1] ? 'c' : m[2] ? 's' : m[3] ? 'n' : m[4] ? 'k' : m[5] ? 'b' : m[6] ? 'f' : 'fn';
      out += '<span class="hl-' + cls + '">' + esc(m[0]) + '</span>';
      last = re.lastIndex;
    }
    return out + esc(code.slice(last)) + '\n';
  }

  /* ---------------------------------------------------------------
     8. UI widget
     --------------------------------------------------------------- */
  const active = new Set();
  function ledSVG(color) {
    return '<svg viewBox="0 0 40 56" class="led-svg" aria-hidden="true"><defs><radialGradient id="g' + color.slice(1) + '"><stop offset="0" stop-color="#fff"/><stop offset=".35" stop-color="' + color + '"/><stop offset="1" stop-color="' + color + '" stop-opacity="0"/></radialGradient></defs>' +
      '<circle class="glow" cx="20" cy="18" r="19" fill="url(#g' + color.slice(1) + ')"/>' +
      '<path d="M8 30 V16 a12 12 0 0 1 24 0 V30 Z" fill="' + color + '" class="lens"/><rect x="6" y="29" width="28" height="4" rx="1" fill="' + color + '" class="lens"/>' +
      '<line x1="14" y1="33" x2="14" y2="56" stroke="#999" stroke-width="2"/><line x1="26" y1="33" x2="26" y2="50" stroke="#999" stroke-width="2"/></svg>';
  }

  function mount(el, lab) {
    const board = lab.board || 'esp32'; const bench = BENCHES[board];
    el.classList.add('sim');
    el.innerHTML = `
      <div class="sim-head">
        <span class="chip">${board === 'esp32' ? '⚡ ESP32 · MicroPython' : '🍓 Raspberry Pi · Python'}</span>
        <div class="sim-btns">
          <button class="btn primary run" aria-label="Run program">▶ Run</button>
          <button class="btn stop" aria-label="Stop program" disabled>■ Stop</button>
          <button class="btn ghost resetc" aria-label="Reset code to starter">↺ Reset</button>
          ${lab.solution ? '<button class="btn ghost sol" aria-label="Show a working solution">💡 Solution</button>' : ''}
        </div>
      </div>
      ${lab.goal ? `<div class="lab-goal"><span class="lab-status" aria-live="polite">🎯</span> <span>${lab.goal}</span></div>` : ''}
      <div class="sim-grid">
        <div class="editor-wrap">
          <div class="gutter" aria-hidden="true"></div>
          <div class="editor"><pre class="hl" aria-hidden="true"></pre><textarea spellcheck="false" autocapitalize="off" autocomplete="off" autocorrect="off" aria-label="Code editor"></textarea></div>
        </div>
        <div class="bench">
          <div class="bench-title">${bench.name}</div>
          <div class="parts">
            ${bench.leds.map((l) => `<div class="part led" data-pin="${l.pin}" title="${l.wiring}">${ledSVG(l.color)}<div><b>${l.label}</b><small>${l.wiring}</small></div></div>`).join('')}
            <div class="part"><button class="pushbtn" aria-label="Push button on GPIO ${bench.button.pin}. Press and hold."><span></span></button><div><b>Button</b><small>${bench.button.wiring}</small></div></div>
            <div class="part pot"><input type="range" min="0" max="1000" value="500" aria-label="Potentiometer"><div><b>Potentiometer <output>50%</output></b><small>${bench.pot.wiring}</small></div></div>
          </div>
          <div class="scope-title">Logic analyzer <small>(last 6 s)</small></div>
          <canvas class="scope" height="120"></canvas>
        </div>
      </div>
      <div class="console" role="log" aria-live="polite"><div class="con-empty">Output appears here. Press ▶ Run.</div></div>`;
    const ta = el.querySelector('textarea'), pre = el.querySelector('.hl'), gutter = el.querySelector('.gutter');
    const con = el.querySelector('.console'), runB = el.querySelector('.run'), stopB = el.querySelector('.stop');
    const status = el.querySelector('.lab-status'); const canvas = el.querySelector('.scope');
    const key = 'code:' + (lab.id || '');
    let saved = null; try { saved = localStorage.getItem('pa:' + key); } catch (e) {}
    ta.value = saved || lab.starter || '';
    let errLine = null, passed = false;
    const render = () => {
      pre.innerHTML = highlight(ta.value);
      const n = ta.value.split('\n').length; let g = '';
      for (let i = 1; i <= n; i++) g += '<div' + (i === errLine ? ' class="errl"' : '') + '>' + i + '</div>';
      gutter.innerHTML = g;
    };
    const sync = () => { pre.scrollTop = ta.scrollTop; pre.scrollLeft = ta.scrollLeft; gutter.scrollTop = ta.scrollTop; };
    ta.addEventListener('input', () => { errLine = null; render(); try { localStorage.setItem('pa:' + key, ta.value); } catch (e) {} });
    ta.addEventListener('scroll', sync);
    ta.addEventListener('keydown', (e) => {
      if (e.key === 'Tab' && !e.shiftKey) { e.preventDefault(); document.execCommand('insertText', false, '    '); }
      else if (e.key === 'Enter') {
        const s = ta.selectionStart; const before = ta.value.slice(0, s); const line = before.split('\n').pop();
        let ind = line.match(/^\s*/)[0]; if (/:\s*(#.*)?$/.test(line)) ind += '    ';
        e.preventDefault(); document.execCommand('insertText', false, '\n' + ind);
      } else if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') { e.preventDefault(); runB.click(); }
    });
    render();

    const conPrint = (s, cls) => { const e0 = con.querySelector('.con-empty'); if (e0) e0.remove(); const d = document.createElement('div'); d.className = 'con-line ' + (cls || ''); d.textContent = s; con.appendChild(d); if (con.children.length > 400) con.firstChild.remove(); con.scrollTop = con.scrollHeight; };
    const leds = {}; el.querySelectorAll('.part.led').forEach((p) => (leds[p.dataset.pin] = p));
    const traces = {}; // pin -> [{t,v}]
    const rt = new Runtime(board, {
      print: (s, c) => { conPrint(s, c); if (c !== 'ok' && c !== 'hint') checkLab(); },
      pinChanged: (pin, v) => {
        const p = leds[pin]; if (p) { p.style.setProperty('--b', Math.pow(v, 0.5).toFixed(3)); p.classList.toggle('on', v > 0.01); }
        (traces[pin] = traces[pin] || []).push({ t: rt.now(), v });
        checkLab();
      },
      errorLine: (l) => { errLine = l; render(); },
      state: (s) => {
        runB.disabled = s === 'running'; stopB.disabled = s !== 'running';
        el.classList.toggle('running', s === 'running');
        if (s !== 'running') checkLab(true);
      },
    });
    function checkLab(final) {
      if (!lab.check || passed) return;
      let r; try { r = lab.check(api(rt)); } catch (e) { r = false; }
      if (r === true || (r && r.ok)) {
        passed = true; if (status) status.textContent = '✅';
        el.classList.add('passed');
        conPrint('✅ Lab goal achieved! ' + (lab.success || ''), 'ok');
        if (lab.onPass) lab.onPass();
      } else if (final && rt.log.out.length + rt.log.prints.length > 0 && lab.checkHint && !passed) {
        conPrint('🎯 Not quite yet: ' + lab.checkHint, 'hint');
      }
    }
    function api(rt) {
      const out = rt.log.out;
      const series = (pin) => out.filter((e) => e.pin === pin);
      return {
        changes: (pin) => series(pin).length,
        onCount: (pin) => { let c = 0, prev = 0; for (const e of series(pin)) { if (e.v > 0.5 && prev <= 0.5) c++; prev = e.v; } return c; },
        intervals: (pin) => { const s = series(pin); const r = []; for (let i = 1; i < s.length; i++) r.push(s[i].t - s[i - 1].t); return r; },
        levels: (pin) => [...new Set(series(pin).map((e) => Math.round(e.v * 20) / 20))],
        maxLevel: (pin) => Math.max(0, ...series(pin).map((e) => e.v)),
        printed: (re) => rt.log.prints.some((p) => re.test(p)),
        prints: () => rt.log.prints.slice(),
        lit: (pin) => rt.level(pin) > 0.5,
        presses: () => rt.log.inp.filter((e) => e.down).length,
        values: (pin) => series(pin).map((e) => e.v),
        risingSeq: () => { const st = {}; const seq = []; for (const e of out) { const on = e.v > 0.5; if (on && !st[e.pin]) seq.push(e.pin); st[e.pin] = on; } return seq; },
        followsButton: (pin) => { let ok = 0; for (const e of rt.log.inp) { const want = e.down ? 1 : 0; const hit = out.find((o) => o.pin === pin && o.t >= e.t && o.t - e.t < 350 && (o.v > 0.5 ? 1 : 0) === want); if (hit) ok++; else return false; } return ok >= 4; },
        lastNumberPrinted: () => { for (let i = rt.log.prints.length - 1; i >= 0; i--) { const m = rt.log.prints[i].match(/(-?\d+)\s*$/); if (m) return +m[1]; } return null; },
        ...lab.extraApi,
      };
    }
    runB.addEventListener('click', () => {
      if (rt.running) return; con.innerHTML = ''; errLine = null; render();
      Object.keys(traces).forEach((k) => delete traces[k]);
      Object.values(leds).forEach((p) => { p.classList.remove('on'); p.style.setProperty('--b', 0); });
      if (lab.onRun) lab.onRun();
      rt.run(ta.value);
    });
    stopB.addEventListener('click', () => rt.stop());
    el.querySelector('.resetc').addEventListener('click', () => { if (ta.value !== lab.starter && !confirmReset()) return; ta.value = lab.starter || ''; errLine = null; render(); try { localStorage.removeItem('pa:' + key); } catch (e) {} });
    function confirmReset() { return window.__confirmReset ? window.__confirmReset() : true; }
    const solB = el.querySelector('.sol');
    if (solB) solB.addEventListener('click', () => {
      if (solB.dataset.armed !== '1') { solB.dataset.armed = '1'; solB.textContent = '💡 Tap again to replace your code'; setTimeout(() => { solB.dataset.armed = ''; solB.textContent = '💡 Solution'; }, 3000); return; }
      ta.value = lab.solution; render(); solB.dataset.armed = ''; solB.textContent = '💡 Solution';
    });
    // inputs
    const pb = el.querySelector('.pushbtn');
    const down = (e) => { e.preventDefault(); pb.classList.add('down'); rt.physicalButton(true); };
    const up = () => { pb.classList.remove('down'); rt.physicalButton(false); };
    pb.addEventListener('pointerdown', down); pb.addEventListener('pointerup', up); pb.addEventListener('pointerleave', up); pb.addEventListener('pointercancel', up);
    pb.addEventListener('keydown', (e) => { if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) down(e); });
    pb.addEventListener('keyup', (e) => { if (e.key === ' ' || e.key === 'Enter') up(); });
    const pot = el.querySelector('.pot input'), potOut = el.querySelector('.pot output');
    pot.addEventListener('input', () => { rt.potFrac = pot.value / 1000; potOut.textContent = Math.round(pot.value / 10) + '%'; });
    rt.potFrac = 0.5;
    // scope
    const ctx2 = canvas.getContext('2d'); let raf;
    const pinsShown = bench.leds.map((l) => l.pin);
    function draw() {
      const w = canvas.clientWidth; if (canvas.width !== w * 2) { canvas.width = w * 2; canvas.height = 240; }
      const H = canvas.height, W = canvas.width; ctx2.clearRect(0, 0, W, H);
      const now = rt.running || rt.log.out.length ? rt.now() : 0; const span = 6000; const rowH = H / pinsShown.length;
      const cs = getComputedStyle(el);
      pinsShown.forEach((pin, i) => {
        const y0 = i * rowH; const l = bench.leds[i];
        ctx2.fillStyle = cs.getPropertyValue('--muted') || '#888'; ctx2.font = '20px ui-monospace, monospace'; ctx2.fillText('GPIO' + pin, 6, y0 + rowH / 2 + 6);
        ctx2.strokeStyle = l.color; ctx2.lineWidth = 3; ctx2.beginPath();
        const tr = traces[pin] || []; let v = 0; let started = false; const x0 = 100;
        const toX = (t) => x0 + (W - x0 - 6) * (1 - (now - t) / span);
        const yv = (v) => y0 + rowH - 8 - v * (rowH - 18);
        let lastX = x0;
        for (const e of tr) { if (now - e.t > span) { v = e.v; continue; } const x = toX(e.t); if (!started) { ctx2.moveTo(x0, yv(v)); started = true; } ctx2.lineTo(x, yv(v)); ctx2.lineTo(x, yv(e.v)); v = e.v; lastX = x; }
        if (!started) ctx2.moveTo(x0, yv(v)); ctx2.lineTo(W - 6, yv(v)); ctx2.stroke();
      });
      raf = requestAnimationFrame(draw);
    }
    const io = new IntersectionObserver((ents) => { ents.forEach((en) => { if (en.isIntersecting) { if (!raf) draw(); } else { cancelAnimationFrame(raf); raf = null; } }); });
    io.observe(canvas);
    const handle = { stop: () => rt.stop(), destroy: () => { rt.stop(); cancelAnimationFrame(raf); io.disconnect(); active.delete(handle); } };
    active.add(handle);
    return handle;
  }

  window.Sim = {
    mount, translateProgram, Runtime, highlight,
    stopAll: () => { active.forEach((h) => h.destroy()); active.clear(); },
  };
})();
