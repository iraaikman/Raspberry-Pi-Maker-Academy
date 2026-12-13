/* =====================================================================
   Interactive tools and figures
   ===================================================================== */
(function () {
  'use strict';
  const W = {}; const F = {};
  const h = (html) => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild; };
  const fmtNum = (v, d = 2) => (Math.abs(v) >= 1000 ? (v / 1000).toFixed(d) + 'k' : (+v.toFixed(d)).toString());
  const E12 = [1.0, 1.2, 1.5, 1.8, 2.2, 2.7, 3.3, 3.9, 4.7, 5.6, 6.8, 8.2];
  function nextE12(r) { if (r <= 0) return 0; const dec = Math.pow(10, Math.floor(Math.log10(r))); for (const m of E12) if (m * dec >= r - 1e-9) return +(m * dec).toPrecision(2); return 10 * dec; }
  const ohms = (r) => (r >= 1e6 ? +(r / 1e6).toPrecision(3) + ' MΩ' : r >= 1000 ? +(r / 1000).toPrecision(3) + ' kΩ' : +r.toPrecision(3) + ' Ω');

  /* ------------------------------ FIGURES ------------------------------ */
  F.boards = () => `
  <svg viewBox="0 0 640 285" class="fig" role="img" aria-label="A Raspberry Pi is a full computer that runs Linux. An ESP32 is a microcontroller that runs one program.">
    <g transform="translate(20,20)">
      <rect width="280" height="190" rx="12" class="pcb-green"/>
      <rect x="20" y="10" width="240" height="18" rx="3" class="hdr"/><text x="140" y="23" class="fl dk" text-anchor="middle">40-pin GPIO header</text>
      <rect x="40" y="60" width="70" height="70" rx="6" class="chip-dark"/><text x="75" y="99" class="fl light" text-anchor="middle">CPU</text>
      <rect x="130" y="60" width="50" height="40" rx="4" class="chip-dark"/><text x="155" y="84" class="fl light" text-anchor="middle">RAM</text>
      <rect x="220" y="50" width="60" height="40" rx="3" class="port"/><text x="250" y="74" class="fl dk" text-anchor="middle">USB</text>
      <rect x="220" y="110" width="60" height="40" rx="3" class="port"/><text x="250" y="134" class="fl dk" text-anchor="middle">Ethernet</text>
      <rect x="20" y="160" width="40" height="22" rx="3" class="port"/><text x="40" y="175" class="fl dk" text-anchor="middle">Power</text>
      <rect x="80" y="160" width="70" height="22" rx="3" class="port"/><text x="115" y="175" class="fl dk" text-anchor="middle">HDMI ×2</text>
      <text x="140" y="225" class="ft" text-anchor="middle">Raspberry Pi: a full computer</text>
      <text x="140" y="245" class="fs" text-anchor="middle">Runs Linux, desktop, many programs at once</text>
    </g>
    <g transform="translate(390,40)">
      <rect width="120" height="170" rx="8" class="pcb-dark"/>
      <rect x="20" y="10" width="80" height="60" rx="4" class="shield"/><text x="60" y="44" class="fl dk" text-anchor="middle">ESP32</text>
      <path d="M30 18 h60 M30 26 h60" class="ant"/>
      ${Array.from({ length: 13 }, (_, i) => `<rect x="-6" y="${30 + i * 10}" width="10" height="5" class="pinhd"/><rect x="116" y="${30 + i * 10}" width="10" height="5" class="pinhd"/>`).join('')}
      <rect x="45" y="150" width="30" height="20" rx="3" class="port"/><text x="60" y="164" class="fl dk" text-anchor="middle">USB</text>
      <circle cx="35" cy="125" r="5" class="ledblue"/><text x="60" y="129" class="fl light">LED</text>
      <text x="60" y="205" class="ft" text-anchor="middle">ESP32: a microcontroller</text>
      <text x="60" y="225" class="fs" text-anchor="middle">One program, instant on, tiny power, Wi-Fi</text>
    </g>
  </svg>`;

  F.water = () => `
  <svg viewBox="0 0 640 230" class="fig" role="img" aria-label="Water analogy: tank height is voltage, flow is current, a narrow pipe is resistance.">
    <rect x="30" y="30" width="110" height="140" rx="6" class="tank"/>
    <rect x="30" y="60" width="110" height="110" rx="4" class="water"/>
    <text x="85" y="200" class="ft" text-anchor="middle">Voltage (V)</text><text x="85" y="218" class="fs" text-anchor="middle">"pressure" · height of water</text>
    <path d="M140 150 H300" class="pipe"/><path d="M300 150 H380" class="pipe thin"/><path d="M380 150 H560" class="pipe"/>
    <path d="M140 150 H560" class="flow"/>
    <text x="340" y="125" class="ft" text-anchor="middle">Resistance (Ω)</text><text x="340" y="190" class="fs" text-anchor="middle">narrow pipe = less flow</text>
    <text x="500" y="125" class="ft" text-anchor="middle">Current (A)</text><text x="500" y="190" class="fs" text-anchor="middle">flow per second</text>
  </svg>`;

  F.circuit = () => `
  <svg viewBox="0 0 520 240" class="fig" role="img" aria-label="A closed loop: from 3.3 volts through a resistor and LED back to ground.">
    <path d="M90 60 H300 M380 60 H440 V180 H90 V60" class="wire"/>
    <path d="M90 60 H440 V180 H90 Z" class="flow" />
    <rect x="300" y="48" width="80" height="24" rx="4" class="res"/><text x="340" y="40" class="fl" text-anchor="middle">220 Ω</text>
    <g transform="translate(440,120) rotate(90)"><path d="M-14 -14 L14 0 L-14 14 Z" class="diode"/><path d="M14 -14 V14" class="wire"/></g>
    <text x="465" y="124" class="fl">LED</text>
    <rect x="62" y="85" width="56" height="70" rx="6" class="batt"/><text x="90" y="116" class="fl" text-anchor="middle">3.3V</text><text x="90" y="134" class="fl" text-anchor="middle">GPIO</text>
    <text x="90" y="210" class="fs" text-anchor="middle">GND (0 V)</text>
    <text x="270" y="225" class="ft" text-anchor="middle">Current flows only around a complete loop</text>
  </svg>`;

  F.ledpolarity = () => `
  <svg viewBox="0 0 520 220" class="fig" style="max-width:520px" role="img" aria-label="LED polarity: the long leg is the anode (plus), the short leg and flat edge are the cathode (minus).">
    <path d="M220 110 V60 a40 40 0 0 1 80 0 V110 Z" class="lensred"/><rect x="212" y="106" width="96" height="10" rx="2" class="lensred"/>
    <path d="M296 108 V116" class="flatmark"/>
    <line x1="240" y1="116" x2="240" y2="205" class="leg"/><line x1="280" y1="116" x2="280" y2="180" class="leg"/>
    <text x="228" y="180" class="ft" text-anchor="end">Anode (+)</text><text x="228" y="198" class="fs" text-anchor="end">long leg → GPIO / resistor</text>
    <text x="292" y="160" class="ft">Cathode (−)</text><text x="292" y="178" class="fs">short leg, flat edge → GND</text>
  </svg>`;

  F.pullup = () => `
  <svg viewBox="0 0 640 240" class="fig" role="img" aria-label="Pull-up resistor: the pin reads 1 through the resistor, and 0 when the button connects it to ground.">
    ${[0, 1].map((k) => `<g transform="translate(${k * 320},0)">
      <text x="150" y="24" class="ft" text-anchor="middle">${k ? 'Button pressed → reads 0' : 'Button released → reads 1'}</text>
      <text x="40" y="60" class="fl">3.3V</text><path d="M60 66 V90" class="wire"/>
      <rect x="48" y="90" width="24" height="50" rx="3" class="res"/><text x="80" y="120" class="fs">pull-up (internal)</text>
      <path d="M60 140 V160 H160" class="wire ${k ? '' : 'hot'}"/><circle cx="160" cy="160" r="6" class="dot"/><text x="172" y="156" class="fl">GPIO</text>
      <path d="M60 160 V180" class="wire"/>
      <path d="M60 180 L${k ? '60 200' : '80 192'}" class="wire sw"/><circle cx="60" cy="180" r="3" class="dot"/><circle cx="60" cy="200" r="3" class="dot"/>
      <path d="M60 200 V218 M45 218 H75 M50 224 H70 M56 230 H64" class="wire ${k ? 'hot' : ''}"/><text x="85" y="226" class="fs">GND</text>
    </g>`).join('')}
  </svg>`;

  F.i2c = () => `
  <svg viewBox="0 0 640 230" class="fig" role="img" aria-label="I2C bus: one controller and several devices share two wires, SDA and SCL. Each device has an address.">
    <rect x="20" y="70" width="120" height="80" rx="8" class="node"/><text x="80" y="106" class="ft" text-anchor="middle">ESP32 / Pi</text><text x="80" y="126" class="fs" text-anchor="middle">controller</text>
    <path d="M140 95 H610" class="bus sda"/><path d="M140 125 H610" class="bus scl"/>
    <text x="150" y="88" class="fl">SDA (data)</text><text x="150" y="142" class="fl">SCL (clock)</text>
    ${[['OLED', '0x3C'], ['BME280', '0x76'], ['RTC', '0x68']].map(([n, a], i) => `
      <path d="M${260 + i * 130} 95 V170 M${275 + i * 130} 125 V170" class="wire"/>
      <rect x="${225 + i * 130}" y="170" width="90" height="50" rx="6" class="node"/><text x="${270 + i * 130}" y="192" class="fl" text-anchor="middle">${n}</text><text x="${270 + i * 130}" y="210" class="fs" text-anchor="middle">address ${a}</text>`).join('')}
    <text x="320" y="40" class="ft" text-anchor="middle">Two wires, many devices, each with its own address</text>
  </svg>`;

  F.spiuart = () => `
  <svg viewBox="0 0 640 230" class="fig" role="img" aria-label="SPI uses clock, two data lines and a chip select per device. UART uses two wires crossed: TX to RX.">
    <text x="150" y="24" class="ft" text-anchor="middle">SPI: fast, 4 wires</text>
    <rect x="20" y="40" width="90" height="150" rx="8" class="node"/><text x="65" y="120" class="fl" text-anchor="middle">Controller</text>
    <rect x="200" y="40" width="90" height="150" rx="8" class="node"/><text x="245" y="120" class="fl" text-anchor="middle">Device</text>
    ${['SCK', 'MOSI', 'MISO', 'CS'].map((n, i) => `<path d="M110 ${65 + i * 35} H200" class="wire"/><text x="155" y="${60 + i * 35}" class="fs" text-anchor="middle">${n}</text>`).join('')}
    <text x="490" y="24" class="ft" text-anchor="middle">UART: 2 wires, crossed</text>
    <rect x="360" y="70" width="90" height="90" rx="8" class="node"/><text x="405" y="120" class="fl" text-anchor="middle">Board A</text>
    <rect x="540" y="70" width="90" height="90" rx="8" class="node"/><text x="585" y="120" class="fl" text-anchor="middle">Board B</text>
    <path d="M450 95 L540 135 M450 135 L540 95" class="wire"/>
    <text x="440" y="90" class="fs" text-anchor="end">TX</text><text x="440" y="140" class="fs" text-anchor="end">RX</text>
    <text x="550" y="90" class="fs">TX</text><text x="550" y="140" class="fs">RX</text>
    <text x="495" y="200" class="fs" text-anchor="middle">+ always share GND</text>
  </svg>`;

  F.motor = () => `
  <svg viewBox="0 0 640 260" class="fig" role="img" aria-label="Motor driver: a transistor switches the motor's separate supply. A flyback diode sits across the motor. Grounds are shared.">
    <text x="70" y="40" class="fl">+5V motor supply</text><path d="M130 50 V80" class="wire"/>
    <rect x="105" y="80" width="50" height="50" rx="25" class="motor"/><text x="130" y="110" class="fl" text-anchor="middle">M</text>
    <path d="M155 90 H200 V120 H155" class="wire"/><g transform="translate(200,105) rotate(-90)"><path d="M-9 -9 L9 0 L-9 9 Z" class="diode"/><path d="M9 -9 V9" class="wire"/></g>
    <text x="214" y="109" class="fs">flyback diode</text>
    <path d="M130 130 V152" class="wire"/>
    <circle cx="130" cy="180" r="28" class="node"/><text x="130" y="184" class="fs" text-anchor="middle">MOSFET</text>
    <path d="M130 208 V232 M110 232 H150" class="wire"/><text x="160" y="236" class="fs">GND (shared)</text>
    <path d="M102 180 H40" class="wire hot"/><text x="36" y="170" class="fl">GPIO</text>
    <text x="330" y="80" class="ft">Rules for anything that moves</text>
    <text x="330" y="108" class="fs">1. Never power a motor from a GPIO pin</text>
    <text x="330" y="132" class="fs">2. Switch it with a transistor or driver board</text>
    <text x="330" y="156" class="fs">3. Diode across the coil (kills voltage spikes)</text>
    <text x="330" y="180" class="fs">4. Separate supply, shared ground</text>
  </svg>`;

  F.system = () => `
  <svg viewBox="0 0 680 260" class="fig" role="img" aria-label="Capstone system: ESP32 sensor nodes publish over Wi-Fi to an MQTT broker on a Raspberry Pi, which stores data and serves a dashboard.">
    ${['Kitchen', 'Garage', 'Outdoor 🔋'].map((n, i) => `<rect x="20" y="${30 + i * 70}" width="130" height="50" rx="8" class="node"/><text x="85" y="${52 + i * 70}" class="fl" text-anchor="middle">ESP32 · ${n}</text><text x="85" y="${70 + i * 70}" class="fs" text-anchor="middle">sensor node</text><path d="M150 ${55 + i * 70} L290 130" class="flow"/>`).join('')}
    <rect x="290" y="70" width="190" height="130" rx="10" class="node pi"/><text x="385" y="95" class="ft" text-anchor="middle">Raspberry Pi</text>
    <text x="385" y="122" class="fs" text-anchor="middle">Mosquitto (MQTT broker)</text><text x="385" y="144" class="fs" text-anchor="middle">Logger → SQLite</text><text x="385" y="166" class="fs" text-anchor="middle">Flask dashboard</text>
    <path d="M480 135 H560" class="flow"/><rect x="560" y="105" width="100" height="60" rx="8" class="node"/><text x="610" y="132" class="fl" text-anchor="middle">Phone /</text><text x="610" y="150" class="fl" text-anchor="middle">laptop</text>
    <text x="340" y="240" class="fs" text-anchor="middle">MQTT topics like home/kitchen/temperature</text>
  </svg>`;

  F.sleep = () => `
  <svg viewBox="0 0 640 170" class="fig" role="img" aria-label="Deep sleep timeline: short bursts of high current while awake, long stretches of tiny current while asleep.">
    <path d="M30 140 H620" class="wire"/><path d="M30 20 V140" class="wire"/>
    <text x="36" y="14" class="fs">current</text><text x="600" y="160" class="fs">time</text>
    ${[0, 1, 2].map((i) => `<rect x="${60 + i * 190}" y="40" width="22" height="100" class="awake"/><rect x="${82 + i * 190}" y="134" width="168" height="6" class="asleep"/>`).join('')}
    <text x="88" y="56" class="fs">← awake ~2 s</text><text x="170" y="126" class="fs" text-anchor="middle">deep sleep: microamps</text>
  </svg>`;

  W.figure = (el, name) => { el.innerHTML = F[name] ? '<div class="figwrap">' + F[name]() + '</div>' : ''; };

  /* ------------------------------ OHM'S LAW ------------------------------ */
  W.ohm = (el) => {
    el.innerHTML = `<div class="tool"><div class="tool-h">Ohm's law calculator <small>V = I × R</small></div>
      <div class="seg" role="radiogroup" aria-label="Solve for">${['V', 'I', 'R'].map((k) => `<button role="radio" data-k="${k}" aria-checked="${k === 'I'}">Solve ${k}</button>`).join('')}</div>
      <div class="row3">
        <label>Voltage V <input type="number" step="any" data-f="V" value="3.3"> <span>volts</span></label>
        <label>Current I <input type="number" step="any" data-f="I" value="15"> <span>mA</span></label>
        <label>Resistance R <input type="number" step="any" data-f="R" value="220"> <span>Ω</span></label>
      </div>
      <div class="ohm-vis"><svg viewBox="0 0 200 120"><path d="M100 8 L192 112 H8 Z" class="tri"/><path d="M50 70 H150" class="tri"/><text x="100" y="56" text-anchor="middle" class="big V">V</text><text x="70" y="100" text-anchor="middle" class="big I">I</text><text x="130" y="100" text-anchor="middle" class="big R">R</text><text x="100" y="101" text-anchor="middle" class="fs">×</text></svg>
      <div class="out" aria-live="polite"></div></div></div>`;
    let solve = 'I';
    const q = (s) => el.querySelector(s), inp = (k) => q(`[data-f="${k}"]`);
    function calc() {
      el.querySelectorAll('[data-f]').forEach((i) => { i.disabled = i.dataset.f === solve; });
      el.querySelectorAll('.big').forEach((t) => t.classList.toggle('solve', t.classList.contains(solve)));
      const V = +inp('V').value, I = +inp('I').value / 1000, R = +inp('R').value;
      let txt = '';
      if (solve === 'V') { const v = I * R; inp('V').value = +v.toFixed(3); txt = `V = I × R = ${(I * 1000).toFixed(1)} mA × ${R} Ω = <b>${v.toFixed(2)} V</b>`; }
      if (solve === 'I') { const i = R ? V / R : 0; inp('I').value = +(i * 1000).toFixed(2); txt = `I = V ÷ R = ${V} V ÷ ${R} Ω = <b>${(i * 1000).toFixed(1)} mA</b>`; }
      if (solve === 'R') { const r = I ? V / I : 0; inp('R').value = +r.toFixed(1); txt = `R = V ÷ I = ${V} V ÷ ${(I * 1000).toFixed(1)} mA = <b>${ohms(r)}</b>`; }
      const Vn = +inp('V').value, In = +inp('I').value / 1000; const P = Vn * In;
      txt += `<br>Power turned into heat: P = V × I = <b>${(P * 1000).toFixed(1)} mW</b>${P > 0.25 ? ' <span class="bad">⚠ more than a standard ¼ W resistor can handle</span>' : ''}`;
      q('.out').innerHTML = txt;
    }
    el.querySelectorAll('.seg button').forEach((b) => b.addEventListener('click', () => { solve = b.dataset.k; el.querySelectorAll('.seg button').forEach((x) => x.setAttribute('aria-checked', x === b)); calc(); }));
    el.querySelectorAll('input').forEach((i) => i.addEventListener('input', calc));
    calc();
  };

  /* ------------------------------ BREADBOARD ------------------------------ */
  W.breadboard = (el) => {
    const cols = 20, rows = 'abcdefghij';
    const X = (c) => 40 + c * 22, Y = (r) => 70 + r * 20 + (r >= 5 ? 26 : 0);
    let holes = '';
    for (let c = 0; c < cols; c++) for (let r = 0; r < 10; r++) holes += `<rect class="hole" data-g="${'c' + c + (r < 5 ? 't' : 'b')}" data-id="${rows[r]}${c + 1}" x="${X(c) - 5}" y="${Y(r) - 5}" width="10" height="10" rx="2" tabindex="0" role="button" aria-label="Hole ${rows[r]}${c + 1}"/>`;
    const rail = (y, name, lbl) => { let s = ''; for (let c = 0; c < cols; c++) if (c % 5 !== 4) s += `<rect class="hole" data-g="${name}" data-id="${lbl} rail" x="${X(c) - 5}" y="${y - 5}" width="10" height="10" rx="2" tabindex="0" role="button" aria-label="${lbl} rail"/>`; return s; };
    el.innerHTML = `<div class="tool"><div class="tool-h">Breadboard explorer <small>tap any hole</small></div>
      <svg viewBox="0 0 500 370" class="bb">
        <rect x="10" y="5" width="480" height="360" rx="10" class="bb-body"/>
        <path d="M24 22 H476" class="rail-red"/><path d="M24 48 H476" class="rail-blue"/><text x="16" y="38" class="fl">+</text>
        ${rail(28, 'topP', 'Top +')}${rail(42, 'topN', 'Top −')}
        <rect x="24" y="${Y(4) + 12}" width="452" height="12" rx="3" class="trench"/>
        ${holes}
        ${rail(Y(9) + 28, 'botP', 'Bottom +')}${rail(Y(9) + 42, 'botN', 'Bottom −')}
        ${Array.from({ length: cols }, (_, c) => `<text x="${X(c)}" y="62" class="fs" text-anchor="middle">${c + 1}</text>`).join('')}
        ${[...rows].map((r, i) => `<text x="22" y="${Y(i) + 4}" class="fs" text-anchor="middle">${r}</text>`).join('')}
      </svg>
      <div class="out" aria-live="polite">Tap a hole to light up every hole connected to it.</div>
      <div class="bb-quiz"><b>Practice:</b> <span class="bbq"></span> <button class="btn small" data-a="1">Connected</button> <button class="btn small" data-a="0">Not connected</button> <span class="bbr" aria-live="polite"></span></div></div>`;
    const out = el.querySelector('.out');
    const groupOf = (id) => el.querySelector(`[data-id="${id}"]`).dataset.g;
    const pick = (hEl) => {
      const g = hEl.dataset.g; el.querySelectorAll('.hole').forEach((x) => x.classList.toggle('lit', x.dataset.g === g));
      const n = el.querySelectorAll(`.hole[data-g="${g}"]`).length;
      out.innerHTML = g.startsWith('c') ? `<b>${hEl.dataset.id}</b> is joined to the 4 other holes in its column on the same side of the center gap (${n} holes). Components on the other side of the gap are <i>not</i> connected.` : `<b>${hEl.dataset.id}</b>: power rails run along the length of the board (${n} holes). Note: on some long boards the rail is split in the middle; check with a multimeter.`;
    };
    el.querySelectorAll('.hole').forEach((x) => { x.addEventListener('click', () => pick(x)); x.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick(x); } }); });
    let qa;
    const newQ = () => {
      const c = 1 + Math.floor(Math.random() * cols); const r1 = rows[Math.floor(Math.random() * 10)];
      const type = Math.random();
      let a = r1 + c, b;
      if (type < 0.35) b = rows[(rows.indexOf(r1) < 5 ? 0 : 5) + Math.floor(Math.random() * 5)] + c;
      else if (type < 0.7) b = rows[(rows.indexOf(r1) < 5 ? 5 : 0) + Math.floor(Math.random() * 5)] + c;
      else b = r1 + (c % cols + 1);
      if (a === b) b = rows[(rows.indexOf(r1) + 5) % 10] + c;
      qa = { a, b, ans: groupOf(a) === groupOf(b) };
      el.querySelector('.bbq').innerHTML = `Are <b>${a}</b> and <b>${b}</b> connected?`;
    };
    let streak = 0;
    el.querySelectorAll('.bb-quiz button').forEach((b) => b.addEventListener('click', () => {
      const ok = (b.dataset.a === '1') === qa.ans; streak = ok ? streak + 1 : 0;
      el.querySelector('.bbr').innerHTML = ok ? `✅ Right! Streak: ${streak}` : `❌ ${qa.ans ? 'They are in the same 5-hole group.' : 'Different groups: different column or across the gap.'}`;
      el.querySelectorAll('.hole').forEach((x) => x.classList.toggle('lit', x.dataset.id === qa.a || x.dataset.id === qa.b));
      setTimeout(newQ, 900);
    }));
    newQ();
  };

  /* ------------------------------ LED RESISTOR ------------------------------ */
  W.ledcalc = (el) => {
    const leds = { Red: 2.0, Yellow: 2.1, Green: 2.2, Blue: 3.0, White: 3.0 };
    el.innerHTML = `<div class="tool"><div class="tool-h">LED resistor calculator</div>
      <div class="row3">
        <label>Supply <select data-f="vs"><option value="3.3">3.3 V (GPIO pin)</option><option value="5">5 V</option></select></label>
        <label>LED colour <select data-f="led">${Object.keys(leds).map((k) => `<option>${k}</option>`).join('')}</select></label>
        <label>Target current <input type="range" min="2" max="20" value="8" data-f="ma"> <output></output></label>
      </div>
      <div class="led-row"><div class="bigled"></div><div class="out" aria-live="polite"></div></div></div>`;
    const q = (s) => el.querySelector(s);
    const colors = { Red: '#ff3b3b', Yellow: '#ffd23b', Green: '#2fe07a', Blue: '#3b8bff', White: '#f4f7ff' };
    function calc() {
      const vs = +q('[data-f=vs]').value, name = q('[data-f=led]').value, vf = leds[name], ma = +q('[data-f=ma]').value;
      q('output').textContent = ma + ' mA';
      const big = q('.bigled'); big.style.setProperty('--c', colors[name]); big.style.setProperty('--b', Math.min(1, ma / 12));
      const head = vs - vf;
      if (head <= 0.25) { q('.out').innerHTML = `<span class="bad">⚠ A ${name.toLowerCase()} LED needs about ${vf} V. A ${vs} V supply leaves almost nothing for the resistor, so it will be dim or not light. Use 5 V with a transistor, or pick a red LED.</span>`; return; }
      const r = head / (ma / 1000); const std = nextE12(r); const realI = head / std * 1000;
      q('.out').innerHTML = `Resistor = (${vs} − ${vf}) V ÷ ${ma} mA = ${ohms(r)}<br>Nearest standard value (round <i>up</i>): <b>${ohms(std)}</b> → about <b>${realI.toFixed(1)} mA</b>
        ${vs === 3.3 && realI > 12 ? '<br><span class="warn-t">⚠ Keep GPIO pins at about 10 mA or less. Pins are tiny; they are not power supplies.</span>' : '<br><span class="ok-t">✓ Safe for a GPIO pin.</span>'}
        <br><small>LED forward voltages vary by part: check your LED's datasheet. Typical values are used here.</small>`;
    }
    el.querySelectorAll('select,input').forEach((i) => i.addEventListener('input', calc)); calc();
  };

  /* ------------------------------ COLOUR CODE ------------------------------ */
  W.colorcode = (el) => {
    const C = [['Black', '#111'], ['Brown', '#7a4a1e'], ['Red', '#d32'], ['Orange', '#f80'], ['Yellow', '#fd2'], ['Green', '#2a5'], ['Blue', '#26e'], ['Violet', '#93c'], ['Grey', '#999'], ['White', '#fff']];
    const tol = [['Gold', '#c9a227', '±5%'], ['Silver', '#bbb', '±10%'], ['Brown', '#7a4a1e', '±1%']];
    let bands = [2, 2, 1, 0];
    el.innerHTML = `<div class="tool"><div class="tool-h">Resistor colour code</div>
      <svg viewBox="0 0 400 90" class="rsvg"><path d="M0 45 H70 M330 45 H400" class="leg"/><rect x="70" y="20" width="260" height="50" rx="22" class="rbody"/>${[0, 1, 2, 3].map((i) => `<rect class="band b${i}" x="${[110, 145, 180, 280][i]}" y="20" width="18" height="50"/>`).join('')}</svg>
      <div class="bandpick">${['1st digit', '2nd digit', 'Multiplier', 'Tolerance'].map((n, i) => `<label>${n}<select data-b="${i}">${(i === 3 ? tol : C).map((c, j) => `<option value="${j}">${c[0]}${i === 2 ? ' ×' + fmtNum(Math.pow(10, j), 0) : ''}</option>`).join('')}</select></label>`).join('')}</div>
      <div class="out big-out" aria-live="polite"></div>
      <div class="quick">Common values: ${[[1, 0, 1, '100 Ω'], [2, 2, 1, '220 Ω'], [3, 3, 1, '330 Ω'], [1, 0, 2, '1 kΩ'], [1, 0, 3, '10 kΩ']].map((v) => `<button class="btn small" data-v="${v.slice(0, 3)}">${v[3]}</button>`).join('')}</div></div>`;
    const draw = () => {
      el.querySelectorAll('select').forEach((s) => (s.value = bands[s.dataset.b]));
      for (let i = 0; i < 3; i++) el.querySelector('.b' + i).setAttribute('fill', C[bands[i]][1]);
      el.querySelector('.b3').setAttribute('fill', tol[bands[3]][1]);
      const v = (bands[0] * 10 + bands[1]) * Math.pow(10, bands[2]);
      el.querySelector('.out').innerHTML = `<b>${ohms(v)}</b> ${tol[bands[3]][2]}`;
    };
    el.querySelectorAll('select').forEach((s) => s.addEventListener('change', () => { bands[s.dataset.b] = +s.value; draw(); }));
    el.querySelectorAll('.quick button').forEach((b) => b.addEventListener('click', () => { const v = b.dataset.v.split(',').map(Number); bands = [...v, 0]; draw(); }));
    draw();
  };

  /* ------------------------------ BINARY ------------------------------ */
  W.binary = (el) => {
    let bits = [0, 0, 0, 0, 0, 1, 0, 1];
    el.innerHTML = `<div class="tool"><div class="tool-h">Bits & bytes <small>tap a switch</small></div>
      <div class="bits">${bits.map((_, i) => `<button class="bit" data-i="${i}" aria-label="bit worth ${Math.pow(2, 7 - i)}"><span class="lamp"></span><b></b><small>${Math.pow(2, 7 - i)}</small></button>`).join('')}</div>
      <div class="out big-out" aria-live="polite"></div>
      <p class="fs">8 bits = 1 byte = 0 to 255. The ESP32's analog reader uses 12 bits (0 to 4095). MicroPython's read_u16() scales to 16 bits (0 to 65535).</p></div>`;
    const draw = () => {
      el.querySelectorAll('.bit').forEach((b, i) => { b.classList.toggle('on', !!bits[i]); b.querySelector('b').textContent = bits[i]; b.setAttribute('aria-pressed', !!bits[i]); });
      const v = bits.reduce((a, b) => a * 2 + b, 0);
      el.querySelector('.out').innerHTML = `Binary <code>0b${bits.join('')}</code> = decimal <b>${v}</b> = hex <code>0x${v.toString(16).toUpperCase().padStart(2, '0')}</code>`;
    };
    el.querySelectorAll('.bit').forEach((b) => b.addEventListener('click', () => { bits[b.dataset.i] ^= 1; draw(); }));
    draw();
  };

  /* ------------------------------ PWM ------------------------------ */
  W.pwm = (el) => {
    el.innerHTML = `<div class="tool"><div class="tool-h">PWM visualiser <small>fake analog with fast switching</small></div>
      <div class="row3"><label>Duty cycle <input type="range" min="0" max="100" value="25" data-f="d"> <output class="o1"></output></label>
      <label>Frequency <input type="range" min="0" max="3" value="1" step="1" data-f="f"> <output class="o2"></output></label></div>
      <svg viewBox="0 0 600 130" class="pwm-svg"><path class="wave"/><path class="avg"/><text x="596" y="16" class="fs avgt" text-anchor="end"></text><text x="4" y="16" class="fs">3.3 V</text><text x="4" y="124" class="fs">0 V</text></svg>
      <div class="led-row"><div class="bigled" style="--c:#ff3b3b"></div><div class="out" aria-live="polite"></div></div></div>`;
    const freqs = [2, 50, 1000, 5000];
    const q = (s) => el.querySelector(s);
    const draw = () => {
      const d = +q('[data-f=d]').value / 100, fi = +q('[data-f=f]').value; const f = freqs[fi];
      q('.o1').textContent = Math.round(d * 100) + '%'; q('.o2').textContent = f + ' Hz';
      const periods = [2, 5, 10, 14][fi]; const pw = 560 / periods; let p = 'M30 110';
      for (let i = 0; i < periods; i++) { const x = 30 + i * pw; if (d > 0) p += ` L${x} 20 L${x + pw * d} 20`; p += ` L${x + pw * d} 110 L${x + pw} 110`; }
      q('.wave').setAttribute('d', p); const y = 110 - 90 * d;
      q('.avg').setAttribute('d', `M30 ${y} H590`); q('.avgt').textContent = 'average ≈ ' + (3.3 * d).toFixed(2) + ' V'; q('.avgt').setAttribute('y', Math.max(14, y - 4));
      const big = q('.bigled'); big.style.setProperty('--b', fi === 0 ? 0 : Math.sqrt(d)); big.classList.toggle('flicker', fi === 0 && d > 0 && d < 1);
      q('.out').innerHTML = fi === 0 ? 'At 2 Hz your eye sees blinking, not dimming.' : `Switching ${f} times a second is too fast to see, so the LED looks <b>${Math.round(d * 100)}%</b> on. ${fi === 1 ? '50 Hz is also what hobby servos expect.' : ''}<br><small>Code: <code>pwm.duty_u16(${Math.round(d * 65535)})</code> on ESP32, or <code>led.value = ${d.toFixed(2)}</code> with gpiozero.</small>`;
    };
    el.querySelectorAll('input').forEach((i) => i.addEventListener('input', draw)); draw();
  };

  /* ------------------------------ VOLTAGE DIVIDER ------------------------------ */
  W.divider = (el) => {
    el.innerHTML = `<div class="tool"><div class="tool-h">Voltage divider <small>Vout = Vin × R2 ÷ (R1 + R2)</small></div>
      <div class="row3"><label>Vin <input type="number" step="any" value="5" data-f="vin"> V</label><label>R1 (top) <input type="number" value="10000" data-f="r1"> Ω</label><label>R2 (bottom) <input type="number" value="20000" data-f="r2"> Ω</label></div>
      <div class="div-row"><svg viewBox="0 0 160 220" class="divsvg"><text x="80" y="16" class="fl" text-anchor="middle">Vin</text><path d="M80 22 V40" class="wire"/><rect x="66" y="40" width="28" height="56" rx="3" class="res"/><text x="102" y="72" class="fs">R1</text><path d="M80 96 V124 H140" class="wire hot"/><circle cx="140" cy="124" r="5" class="dot"/><text x="136" y="114" class="fs" text-anchor="end">Vout</text><rect x="66" y="124" width="28" height="56" rx="3" class="res"/><text x="102" y="156" class="fs">R2</text><path d="M80 180 V200 M64 200 H96" class="wire"/><text x="80" y="216" class="fs" text-anchor="middle">GND</text></svg>
      <div class="out" aria-live="polite"></div></div></div>`;
    const q = (s) => el.querySelector(s);
    const calc = () => {
      const vin = +q('[data-f=vin]').value, r1 = +q('[data-f=r1]').value, r2 = +q('[data-f=r2]').value;
      const v = r1 + r2 ? vin * r2 / (r1 + r2) : 0; const i = r1 + r2 ? vin / (r1 + r2) * 1000 : 0;
      q('.out').innerHTML = `Vout = <b>${v.toFixed(2)} V</b> (divider draws ${i.toFixed(2)} mA)<br>` + (v > 3.3 ? '<span class="bad">⚠ Too high for a 3.3 V GPIO pin. This can damage the board.</span>' : v > 3.0 ? '<span class="ok-t">✓ Safe, and reads as a logic HIGH.</span>' : v > 2.5 ? '<span class="ok-t">✓ Safe. Reads HIGH on most boards, but has little margin.</span>' : '<span class="warn-t">Safe, but may be too low to read as HIGH (aim for about 3.0–3.3 V).</span>') + '<br><small>Dividers are fine for slow one-way signals (5 V sensor → 3.3 V pin). For fast or two-way buses like I2C, use a level-shifter board.</small>';
    };
    el.querySelectorAll('input').forEach((i) => i.addEventListener('input', calc)); calc();
  };

  /* ------------------------------ PI PINOUT ------------------------------ */
  const PI = [
    [1, '3V3', 'power'], [2, '5V', 'power5'], [3, 'GPIO2', 'i2c', 'I2C SDA (has a fixed 1.8 kΩ pull-up)'], [4, '5V', 'power5'], [5, 'GPIO3', 'i2c', 'I2C SCL (has a fixed 1.8 kΩ pull-up)'], [6, 'GND', 'gnd'],
    [7, 'GPIO4', 'gpio', 'General purpose; default 1-Wire pin'], [8, 'GPIO14', 'uart', 'UART TX'], [9, 'GND', 'gnd'], [10, 'GPIO15', 'uart', 'UART RX'], [11, 'GPIO17', 'gpio', 'General purpose'], [12, 'GPIO18', 'pwm', 'PWM0 / PCM clock'],
    [13, 'GPIO27', 'gpio', 'General purpose'], [14, 'GND', 'gnd'], [15, 'GPIO22', 'gpio', 'General purpose'], [16, 'GPIO23', 'gpio', 'General purpose'], [17, '3V3', 'power'], [18, 'GPIO24', 'gpio', 'General purpose'],
    [19, 'GPIO10', 'spi', 'SPI0 MOSI'], [20, 'GND', 'gnd'], [21, 'GPIO9', 'spi', 'SPI0 MISO'], [22, 'GPIO25', 'gpio', 'General purpose'], [23, 'GPIO11', 'spi', 'SPI0 SCLK'], [24, 'GPIO8', 'spi', 'SPI0 CE0 (chip select)'],
    [25, 'GND', 'gnd'], [26, 'GPIO7', 'spi', 'SPI0 CE1 (chip select)'], [27, 'GPIO0', 'id', 'ID_SD: reserved for HAT EEPROM. Avoid.'], [28, 'GPIO1', 'id', 'ID_SC: reserved for HAT EEPROM. Avoid.'], [29, 'GPIO5', 'gpio', 'General purpose'], [30, 'GND', 'gnd'],
    [31, 'GPIO6', 'gpio', 'General purpose'], [32, 'GPIO12', 'pwm', 'PWM0'], [33, 'GPIO13', 'pwm', 'PWM1'], [34, 'GND', 'gnd'], [35, 'GPIO19', 'pwm', 'PWM1 / PCM / SPI1 MISO'], [36, 'GPIO16', 'gpio', 'General purpose'],
    [37, 'GPIO26', 'gpio', 'General purpose'], [38, 'GPIO20', 'gpio', 'PCM / SPI1 MOSI'], [39, 'GND', 'gnd'], [40, 'GPIO21', 'gpio', 'PCM / SPI1 SCLK'],
  ];
  const PI_DESC = { power: '3.3 V supply out. Small loads only (sensors, not motors).', power5: '5 V straight from the power supply. ⚠ Never connect 5 V to a GPIO pin.', gnd: 'Ground (0 V). Every circuit needs a path back to ground.' };
  W.pinoutPi = (el) => {
    const filters = [['all', 'All'], ['gpio', 'GPIO'], ['power', 'Power'], ['gnd', 'Ground'], ['i2c', 'I2C'], ['spi', 'SPI'], ['uart', 'UART'], ['pwm', 'PWM']];
    el.innerHTML = `<div class="tool"><div class="tool-h">Raspberry Pi 40-pin header <small>same on Pi 2 to Pi 5, Zero and 400/500</small></div>
      <div class="chips-row">${filters.map(([k, n]) => `<button class="chipbtn" data-f="${k}" aria-pressed="${k === 'all'}">${n}</button>`).join('')}</div>
      <div class="pi-wrap"><div class="pi-hdr" role="list">${PI.map((p) => `<button role="listitem" class="pin ${p[2]}" data-n="${p[0]}" aria-label="Pin ${p[0]}, ${p[1]}"><span class="pn">${p[0]}</span><span class="pl">${p[1]}</span></button>`).join('')}</div>
      <div class="pin-info" aria-live="polite"><b>Tap a pin.</b><br>Pin 1 has a square solder pad and sits nearest the board corner. Odd pins are on the inside row, even pins on the outside edge.<br><br><span class="legend"><i class="power"></i>3.3V <i class="power5"></i>5V <i class="gnd"></i>GND <i class="gpio"></i>GPIO <i class="i2c"></i>I2C <i class="spi"></i>SPI <i class="uart"></i>UART <i class="pwm"></i>PWM</span></div></div>
      <p class="fs">Code uses <b>GPIO numbers</b> (BCM), not physical pin numbers: <code>LED(17)</code> means GPIO17, which is physical pin 11. On a Pi, type <code>pinout</code> in a terminal to print this map.</p></div>`;
    const info = el.querySelector('.pin-info');
    el.querySelectorAll('.pin').forEach((b) => b.addEventListener('click', () => {
      el.querySelectorAll('.pin').forEach((x) => x.classList.remove('sel')); b.classList.add('sel');
      const p = PI[+b.dataset.n - 1]; const d = p[3] || PI_DESC[p[2]];
      info.innerHTML = `<div class="pin-big ${p[2]}">${p[1]}</div><b>Physical pin ${p[0]}</b><br>${d}${p[1].startsWith('GPIO') ? `<br><br>In code: <code>LED(${p[1].slice(4)})</code><br>Logic level: 3.3 V. Not 5 V tolerant.` : ''}`;
    }));
    el.querySelectorAll('.chipbtn').forEach((b) => b.addEventListener('click', () => {
      const f = b.dataset.f; el.querySelectorAll('.chipbtn').forEach((x) => x.setAttribute('aria-pressed', x === b));
      el.querySelectorAll('.pin').forEach((p) => { const cls = PI[+p.dataset.n - 1][2]; p.classList.toggle('dim', f !== 'all' && !(cls === f || (f === 'power' && cls === 'power5') || (f === 'gpio' && cls !== 'power' && cls !== 'power5' && cls !== 'gnd' && cls !== 'id'))); });
    }));
  };

  /* ------------------------------ ESP32 PINS ------------------------------ */
  const ESP = {
    0: ['caution', 'Strapping pin (BOOT button). Must be HIGH at boot to run your program.', 'ADC2, Touch'], 1: ['avoid', 'UART0 TX: used by USB serial / REPL.', ''], 2: ['caution', 'Strapping pin. On-board LED on many DevKits. Fine as an output.', 'ADC2, Touch'],
    3: ['avoid', 'UART0 RX: used by USB serial / REPL.', ''], 4: ['safe', 'Good general-purpose pin.', 'ADC2, Touch'], 5: ['caution', 'Strapping pin. Default SPI CS (VSPI).', ''],
    6: ['never', 'Connected to internal flash. Do not use.', ''], 7: ['never', 'Connected to internal flash. Do not use.', ''], 8: ['never', 'Connected to internal flash. Do not use.', ''], 9: ['never', 'Connected to internal flash. Do not use.', ''], 10: ['never', 'Connected to internal flash. Do not use.', ''], 11: ['never', 'Connected to internal flash. Do not use.', ''],
    12: ['caution', 'Strapping pin: if HIGH at boot it can set the wrong flash voltage and stop the board booting. Avoid for inputs with pull-ups.', 'ADC2, Touch, HSPI MISO'], 13: ['safe', 'Good general-purpose pin.', 'ADC2, Touch, HSPI MOSI'], 14: ['safe', 'Good general-purpose pin (outputs a short signal at boot).', 'ADC2, Touch, HSPI SCK'],
    15: ['caution', 'Strapping pin (controls boot messages). Outputs a signal at boot.', 'ADC2, Touch, HSPI CS'], 16: ['safe', 'Good general-purpose pin. ⚠ Used for PSRAM on WROVER modules.', 'UART2 RX'], 17: ['safe', 'Good general-purpose pin. ⚠ Used for PSRAM on WROVER modules.', 'UART2 TX'],
    18: ['safe', 'Good general-purpose pin.', 'VSPI SCK'], 19: ['safe', 'Good general-purpose pin.', 'VSPI MISO'], 21: ['safe', 'Good general-purpose pin. Common I2C SDA.', 'I2C SDA (common)'], 22: ['safe', 'Good general-purpose pin. Common I2C SCL.', 'I2C SCL (common)'],
    23: ['safe', 'Good general-purpose pin.', 'VSPI MOSI'], 25: ['safe', 'Good general-purpose pin. True analog output (DAC).', 'DAC1, ADC2'], 26: ['safe', 'Good general-purpose pin. True analog output (DAC).', 'DAC2, ADC2'], 27: ['safe', 'Good general-purpose pin.', 'ADC2, Touch'],
    32: ['safe', 'Good general-purpose pin. Analog input works with Wi-Fi on.', 'ADC1, Touch'], 33: ['safe', 'Good general-purpose pin. Analog input works with Wi-Fi on.', 'ADC1, Touch'],
    34: ['input', 'Input only. No internal pull-up/pull-down.', 'ADC1'], 35: ['input', 'Input only. No internal pull-up/pull-down.', 'ADC1'], 36: ['input', 'Input only (often labelled VP). No pull resistors.', 'ADC1'], 39: ['input', 'Input only (often labelled VN). No pull resistors.', 'ADC1'],
  };
  W.pinsEsp32 = (el) => {
    const needs = { led: (n, p) => p[0] === 'safe', button: (n, p) => p[0] === 'safe' && n !== 12, analog: (n, p) => p[2].includes('ADC1'), i2c: (n) => n === 21 || n === 22, pwm: (n, p) => p[0] === 'safe', touch: (n, p) => p[2].includes('Touch') && p[0] !== 'never' };
    el.innerHTML = `<div class="tool"><div class="tool-h">ESP32 pin picker <small>classic ESP32 (WROOM-32) DevKit</small></div>
      <div class="chips-row"><span class="fs">I need a pin for:</span> ${[['led', 'LED / output'], ['button', 'Button'], ['analog', 'Analog read (with Wi-Fi)'], ['pwm', 'PWM'], ['i2c', 'I2C'], ['touch', 'Touch']].map(([k, n]) => `<button class="chipbtn" data-n="${k}" aria-pressed="false">${n}</button>`).join('')}</div>
      <div class="esp-grid">${Object.keys(ESP).map((n) => `<button class="epin ${ESP[n][0]}" data-n="${n}" aria-label="GPIO ${n}, ${ESP[n][0]}">${n}</button>`).join('')}</div>
      <div class="legend"><i class="safe"></i>Safe <i class="caution"></i>Caution (boot) <i class="input"></i>Input-only <i class="avoid"></i>USB serial <i class="never"></i>Never use</div>
      <div class="pin-info" aria-live="polite">Tap a GPIO number for details.</div>
      <p class="fs">Board labels differ between makers (e.g. "D4", "G4", "IO4" all mean GPIO4). ESP32-S3, C3 and C6 chips have different pin maps: check your board's pinout diagram.</p></div>`;
    const info = el.querySelector('.pin-info');
    el.querySelectorAll('.epin').forEach((b) => b.addEventListener('click', () => {
      el.querySelectorAll('.epin').forEach((x) => x.classList.remove('sel')); b.classList.add('sel');
      const n = +b.dataset.n, p = ESP[n];
      info.innerHTML = `<b>GPIO${n}</b> · <span class="tag ${p[0]}">${{ safe: 'Safe', caution: 'Caution', input: 'Input only', avoid: 'Avoid', never: 'Never use' }[p[0]]}</span><br>${p[1]}${p[2] ? '<br><small>Also: ' + p[2] + '</small>' : ''}`;
    }));
    el.querySelectorAll('.chipbtn').forEach((b) => b.addEventListener('click', () => {
      const on = b.getAttribute('aria-pressed') !== 'true'; el.querySelectorAll('.chipbtn').forEach((x) => x.setAttribute('aria-pressed', 'false')); b.setAttribute('aria-pressed', on);
      el.querySelectorAll('.epin').forEach((p) => { const n = +p.dataset.n; p.classList.toggle('dim', on && !needs[b.dataset.n](n, ESP[n])); });
      if (on) info.innerHTML = { led: 'Bright pins are good choices. Use a 220–330 Ω resistor.', button: 'Bright pins are good choices. Wire button to GND and use Pin.PULL_UP.', analog: 'Use ADC1 pins (GPIO32–39). ADC2 pins stop working when Wi-Fi is on.', pwm: 'Any safe output pin can do PWM on the ESP32.', i2c: 'The ESP32 can put I2C on almost any pins. GPIO21 (SDA) and GPIO22 (SCL) are the common convention.', touch: 'These pins can sense a finger touch with no button at all.' }[b.dataset.n];
    }));
  };

  /* ------------------------------ LINUX TERMINAL ------------------------------ */
  W.terminal = (el) => {
    const HOME = '/home/maker';
    const fs = { '/': { d: 1 }, '/home': { d: 1 }, [HOME]: { d: 1 }, [HOME + '/Desktop']: { d: 1 }, [HOME + '/Documents']: { d: 1 }, [HOME + '/Documents/notes.txt']: { c: 'Remember: GPIO pins are 3.3 V only!\n' }, '/etc': { d: 1 }, '/etc/hostname': { c: 'raspberrypi\n' } };
    let cwd = HOME; const hist = []; let hi = 0;
    const missions = [
      ['Find out where you are. Type <code>pwd</code> (print working directory).', (c) => c === 'pwd'],
      ['List what is in this folder: <code>ls</code>', (c) => /^ls\b/.test(c)],
      ['Make a folder for your projects: <code>mkdir projects</code>', () => !!fs[HOME + '/projects']],
      ['Move into it: <code>cd projects</code>', () => cwd === HOME + '/projects'],
      ['Create a Python file: <code>echo "print(\'hello pi\')" &gt; hello.py</code>', () => !!fs[HOME + '/projects/hello.py']],
      ['Look inside it: <code>cat hello.py</code>', (c) => /^cat\s+hello\.py/.test(c)],
      ['Run it: <code>python3 hello.py</code>', (c) => /^python3?\s+hello\.py/.test(c)],
      ['Check the CPU temperature: <code>vcgencmd measure_temp</code>', (c) => c.startsWith('vcgencmd measure_temp')],
      ['Go back home with <code>cd ~</code> (or just <code>cd</code>)', () => cwd === HOME],
    ];
    let mi = 0;
    el.innerHTML = `<div class="tool term-tool"><div class="tool-h">Practice terminal <small>safe sandbox · nothing here can break</small></div>
      <div class="mission" aria-live="polite"></div>
      <div class="term" role="log"><div class="tout"></div><div class="tline"><span class="prompt"></span><input aria-label="Terminal command" autocapitalize="off" autocomplete="off" spellcheck="false"></div></div>
      <div class="fs">Try also: <code>help</code>, <code>ls -l</code>, <code>hostname -I</code>, <code>df -h</code>, <code>free -h</code>, <code>uname -a</code>, <code>history</code>, <code>clear</code>. Use ↑ for previous commands.</div></div>`;
    const out = el.querySelector('.tout'), input = el.querySelector('input'), prompt = el.querySelector('.prompt'), mEl = el.querySelector('.mission'), term = el.querySelector('.term');
    const short = (p) => (p.startsWith(HOME) ? '~' + p.slice(HOME.length) : p);
    const setPrompt = () => (prompt.textContent = 'maker@raspberrypi:' + short(cwd) + '$ ');
    const showMission = () => { mEl.innerHTML = mi < missions.length ? `<b>Mission ${mi + 1}/${missions.length}:</b> ${missions[mi][0]}` : '🏆 <b>All missions complete!</b> You can navigate Linux. Keep experimenting.'; };
    const print = (s, cls) => { const d = document.createElement('div'); if (cls) d.className = cls; d.textContent = s; out.appendChild(d); term.scrollTop = term.scrollHeight; };
    const resolve = (p) => {
      if (!p || p === '~') return HOME; if (p.startsWith('~/')) p = HOME + p.slice(1);
      let parts = (p.startsWith('/') ? p : cwd + '/' + p).split('/'); const st = [];
      for (const x of parts) { if (!x || x === '.') continue; if (x === '..') st.pop(); else st.push(x); }
      return '/' + st.join('/');
    };
    const children = (dir) => Object.keys(fs).filter((k) => k !== dir && k.startsWith(dir === '/' ? '/' : dir + '/') && !k.slice(dir === '/' ? 1 : dir.length + 1).includes('/')).map((k) => k.split('/').pop()).sort();
    const parentOk = (p) => { const par = p.slice(0, p.lastIndexOf('/')) || '/'; return fs[par] && fs[par].d; };
    const cmds = {
      help: () => 'Commands: pwd ls cd mkdir touch cat echo rm rmdir mv cp python3 clear whoami hostname uname date df free vcgencmd history sudo nano pinout',
      pwd: () => cwd,
      ls: (a) => { const long = a.includes('-l'); const tgt = resolve(a.filter((x) => !x.startsWith('-'))[0] || '.'); if (!fs[tgt]) return `ls: cannot access '${a[0]}': No such file or directory`; if (!fs[tgt].d) return tgt.split('/').pop(); const c = children(tgt); return long ? c.map((n) => { const f = fs[tgt + (tgt === '/' ? '' : '/') + n]; return (f.d ? 'drwxr-xr-x' : '-rw-r--r--') + ' 1 maker maker ' + String(f.d ? 4096 : (f.c || '').length).padStart(5) + ' Dec 13 12:00 ' + n; }).join('\n') : c.map((n) => (fs[tgt + (tgt === '/' ? '' : '/') + n].d ? n + '/' : n)).join('   '); },
      cd: (a) => { const t = resolve(a[0] || '~'); if (!fs[t]) return `cd: ${a[0]}: No such file or directory`; if (!fs[t].d) return `cd: ${a[0]}: Not a directory`; cwd = t; return ''; },
      mkdir: (a) => { if (!a[0]) return 'mkdir: missing operand'; const t = resolve(a[0]); if (fs[t]) return `mkdir: cannot create directory '${a[0]}': File exists`; if (!parentOk(t)) return `mkdir: cannot create directory '${a[0]}': No such file or directory`; fs[t] = { d: 1 }; return ''; },
      touch: (a) => { if (!a[0]) return 'touch: missing file operand'; const t = resolve(a[0]); if (!fs[t]) { if (!parentOk(t)) return `touch: cannot touch '${a[0]}': No such file or directory`; fs[t] = { c: '' }; } return ''; },
      cat: (a) => { if (!a[0]) return 'cat: missing file'; const t = resolve(a[0]); if (!fs[t]) return `cat: ${a[0]}: No such file or directory`; if (fs[t].d) return `cat: ${a[0]}: Is a directory`; return fs[t].c.replace(/\n$/, ''); },
      rm: (a) => { const r = a.includes('-r') || a.includes('-rf'); const n = a.filter((x) => !x.startsWith('-'))[0]; if (!n) return 'rm: missing operand'; const t = resolve(n); if (!fs[t]) return `rm: cannot remove '${n}': No such file or directory`; if (fs[t].d && !r) return `rm: cannot remove '${n}': Is a directory`; if (t === HOME || t === '/') return 'rm: refusing to remove that (and in real life: never do this!)'; Object.keys(fs).forEach((k) => { if (k === t || k.startsWith(t + '/')) delete fs[k]; }); if (!fs[cwd]) cwd = HOME; return ''; },
      rmdir: (a) => { const t = resolve(a[0] || ''); if (!fs[t] || !fs[t].d) return `rmdir: failed to remove '${a[0]}': No such directory`; if (children(t).length) return `rmdir: failed to remove '${a[0]}': Directory not empty`; delete fs[t]; return ''; },
      mv: (a) => { if (a.length < 2) return 'mv: missing destination'; const s = resolve(a[0]); let d = resolve(a[1]); if (!fs[s]) return `mv: cannot stat '${a[0]}': No such file or directory`; if (fs[d] && fs[d].d) d = d + '/' + s.split('/').pop(); Object.keys(fs).forEach((k) => { if (k === s || k.startsWith(s + '/')) { fs[d + k.slice(s.length)] = fs[k]; delete fs[k]; } }); return ''; },
      cp: (a) => { if (a.length < 2) return 'cp: missing destination'; const s = resolve(a[0]); let d = resolve(a[1]); if (!fs[s]) return `cp: cannot stat '${a[0]}'`; if (fs[s].d) return `cp: -r not specified; omitting directory '${a[0]}'`; if (fs[d] && fs[d].d) d += '/' + s.split('/').pop(); fs[d] = { c: fs[s].c }; return ''; },
      whoami: () => 'maker', hostname: (a) => (a[0] === '-I' ? '192.168.1.42' : 'raspberrypi'), date: () => new Date().toString(),
      uname: (a) => (a[0] === '-a' ? 'Linux raspberrypi 6.18.0-v8+ #1 SMP PREEMPT aarch64 GNU/Linux' : 'Linux'),
      df: () => 'Filesystem      Size  Used Avail Use% Mounted on\n/dev/mmcblk0p2   29G  5.1G   23G  19% /',
      free: () => '               total        used        free      shared  buff/cache   available\nMem:           3.9Gi       612Mi       2.6Gi        28Mi       802Mi       3.3Gi',
      vcgencmd: (a) => (a[0] === 'measure_temp' ? 'temp=' + (44 + Math.random() * 6).toFixed(1) + "'C" : 'Usage: vcgencmd measure_temp'),
      history: () => hist.map((h, i) => String(i + 1).padStart(4) + '  ' + h).join('\n'),
      clear: () => { out.innerHTML = ''; return ''; },
      python3: (a) => { if (a[0] === '--version' || a[0] === '-V') return 'Python 3.13.5'; if (!a[0]) return 'The interactive Python prompt is not part of this sandbox. Run a file: python3 hello.py'; const t = resolve(a[0]); if (!fs[t]) return `python3: can't open file '${t}': [Errno 2] No such file or directory`; const m = [...fs[t].c.matchAll(/print\((['"])(.*?)\1\)/g)]; return m.length ? m.map((x) => x[2]).join('\n') : '(program ran: it printed nothing)'; },
      sudo: (a) => { if (a[0] === 'apt' && a[1] === 'update') return 'Hit:1 http://deb.debian.org/debian trixie InRelease\nHit:2 http://archive.raspberrypi.com/debian trixie InRelease\nReading package lists... Done\nAll packages are up to date.'; if (a[0] === 'apt' && /upgrade/.test(a[1])) return 'Reading package lists... Done\n0 upgraded, 0 newly installed, 0 to remove and 0 not upgraded.'; if (a[0] === 'reboot' || a[0] === 'shutdown' || a[0] === 'poweroff') return '(In real life the Pi would now ' + (a[0] === 'reboot' ? 'restart' : 'shut down safely') + '. Always shut down before pulling the power.)'; return 'sudo runs a command as the administrator ("superuser"). Use it only when a command needs it.'; },
      apt: () => 'E: Could not open lock file - are you root? (Try: sudo apt update)',
      nano: (a) => `nano is a text editor (Ctrl+O saves, Ctrl+X exits). This sandbox can't open editors, so use: echo "text" > ${a[0] || 'file.txt'}`,
      pinout: () => '3V3  (1) (2)  5V\nGPIO2  (3) (4)  5V\nGPIO3  (5) (6)  GND\nGPIO4  (7) (8)  GPIO14\n   ... see the interactive header map in Level 3 ...',
      exit: () => 'logout (in a real SSH session this would disconnect you)',
    };
    const run = (line) => {
      print(prompt.textContent + line, 'cmd');
      if (!line.trim()) return; hist.push(line); hi = hist.length;
      let m = line.match(/^echo\s+(.*?)\s*(>>?)\s*(\S+)$/);
      let res;
      if (m) { const t = resolve(m[3]); if (!parentOk(t)) res = `bash: ${m[3]}: No such file or directory`; else { const txt = m[1].replace(/^(['"])(.*)\1$/, '$2') + '\n'; fs[t] = { c: m[2] === '>>' && fs[t] ? fs[t].c + txt : txt }; res = ''; } }
      else if ((m = line.match(/^echo\s*(.*)$/))) res = m[1].replace(/^(['"])(.*)\1$/, '$2');
      else { const [c, ...a] = line.trim().split(/\s+/); res = cmds[c] ? cmds[c](a) : `bash: ${c}: command not found`; }
      if (res) print(res, /No such|cannot|not found|missing|E:/.test(res) ? 'terr' : '');
      if (mi < missions.length && missions[mi][1](line.trim())) { mi++; print('✓ Mission complete', 'tok'); showMission(); }
      setPrompt();
    };
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') { const v = input.value; input.value = ''; run(v); }
      else if (e.key === 'ArrowUp') { if (hi > 0) { hi--; input.value = hist[hi]; } e.preventDefault(); }
      else if (e.key === 'ArrowDown') { if (hi < hist.length) { hi++; input.value = hist[hi] || ''; } e.preventDefault(); }
      else if (e.key === 'Tab') { e.preventDefault(); const parts = input.value.split(' '); const last = parts.pop(); const c = children(cwd).filter((n) => n.startsWith(last)); if (c.length === 1) { parts.push(c[0]); input.value = parts.join(' '); } }
    });
    term.addEventListener('click', () => input.focus());
    print('Welcome to the practice terminal. This is a pretend Raspberry Pi: experiment freely.', 'tok');
    setPrompt(); showMission();
  };

  /* ------------------------------ MQTT PLAYGROUND ------------------------------ */
  function topicMatch(filter, topic) {
    const f = filter.split('/'), t = topic.split('/');
    for (let i = 0; i < f.length; i++) { if (f[i] === '#') return true; if (i >= t.length) return false; if (f[i] !== '+' && f[i] !== t[i]) return false; }
    return f.length === t.length;
  }
  W.mqtt = (el) => {
    const clients = [
      { name: 'Pi logger', icon: '🍓', sub: 'home/#' }, { name: 'Phone dashboard', icon: '📱', sub: 'home/+/temperature' },
      { name: 'Garage fan', icon: '🌀', sub: 'home/garage/fan/set' }, { name: 'Kitchen display', icon: '🖥️', sub: 'home/kitchen/#' },
    ];
    const retained = {};
    el.innerHTML = `<div class="tool"><div class="tool-h">MQTT playground <small>publish → broker → subscribers</small></div>
      <div class="mq">
        <div class="mq-pub"><b>Publish</b><label>Topic <input class="mt" value="home/kitchen/temperature"></label><label>Message <input class="mp" value="21.5"></label>
          <label class="inl"><input type="checkbox" class="mr"> retain</label><button class="btn primary mgo">Publish ➜</button>
          <div class="fs">Try: <button class="btn small ex" data-t="home/garage/temperature" data-p="9.8">garage temp</button> <button class="btn small ex" data-t="home/garage/fan/set" data-p="ON">fan ON</button> <button class="btn small ex" data-t="home/kitchen/humidity" data-p="44">kitchen humidity</button> <button class="btn small ex" data-t="office/printer" data-p="jam">office/printer</button></div></div>
        <div class="mq-broker" aria-hidden="true"><div class="brk">Broker<br><small>Mosquitto on the Pi</small></div></div>
        <div class="mq-subs">${clients.map((c, i) => `<div class="mq-c" data-i="${i}"><div><span class="ic">${c.icon}</span> <b>${c.name}</b></div><label class="fs">subscribed to <input class="ms" value="${c.sub}" aria-label="${c.name} subscription"></label><div class="inbox" aria-live="polite"></div></div>`).join('')}</div>
      </div>
      <div class="out fs"><b>Wildcards:</b> <code>+</code> matches exactly one level (<code>home/+/temperature</code>). <code>#</code> matches everything below (<code>home/#</code>). Retained messages are kept by the broker and sent to anyone who subscribes later.</div></div>`;
    const q = (s) => el.querySelector(s);
    const deliver = (topic, payload, flashOnly) => {
      let hits = 0;
      el.querySelectorAll('.mq-c').forEach((c) => {
        const f = c.querySelector('.ms').value.trim(); if (!f) return;
        if (topicMatch(f, topic)) {
          hits++; c.classList.remove('hit'); void c.offsetWidth; c.classList.add('hit');
          const d = document.createElement('div'); d.innerHTML = `<code>${topic.replace(/</g, '&lt;')}</code> → <b>${payload.replace(/</g, '&lt;')}</b>${flashOnly ? ' <small>(retained)</small>' : ''}`;
          const ib = c.querySelector('.inbox'); ib.prepend(d); while (ib.children.length > 4) ib.lastChild.remove();
        }
      });
      return hits;
    };
    const publish = () => {
      const t = q('.mt').value.trim(), p = q('.mp').value;
      if (!t || /[+#]/.test(t)) { q('.out').innerHTML = '<span class="bad">Publish topics cannot be empty or contain wildcards (+ or #). Wildcards are only for subscribing.</span>'; return; }
      if (q('.mr').checked) retained[t] = p;
      const brk = q('.brk'); brk.classList.remove('pulse'); void brk.offsetWidth; brk.classList.add('pulse');
      const n = deliver(t, p);
      q('.out').innerHTML = n ? `Delivered to <b>${n}</b> subscriber${n > 1 ? 's' : ''}. The publisher never needs to know who is listening.` : 'No subscriber matched, so the message went nowhere (unless retained). That is normal in MQTT.';
    };
    q('.mgo').addEventListener('click', publish);
    el.querySelectorAll('.ex').forEach((b) => b.addEventListener('click', () => { q('.mt').value = b.dataset.t; q('.mp').value = b.dataset.p; publish(); }));
    el.querySelectorAll('.ms').forEach((i) => i.addEventListener('change', () => { Object.entries(retained).forEach(([t, p]) => { if (topicMatch(i.value.trim(), t)) { const c = i.closest('.mq-c'); const d = document.createElement('div'); d.innerHTML = `<code>${t}</code> → <b>${p}</b> <small>(retained)</small>`; c.querySelector('.inbox').prepend(d); } }); }));
  };
  W._topicMatch = topicMatch;

  /* ------------------------------ POWER BUDGET ------------------------------ */
  W.power = (el) => {
    const fields = [['cap', 'Battery capacity', 2000, 'mAh'], ['act', 'Current while awake', 120, 'mA'], ['on', 'Awake time per reading', 3, 's'], ['slp', 'Current while asleep', 0.15, 'mA'], ['every', 'Reading every', 10, 'min']];
    el.innerHTML = `<div class="tool"><div class="tool-h">Battery life estimator</div>
      <div class="row3">${fields.map(([k, n, v, u]) => `<label>${n} <input type="number" step="any" data-f="${k}" value="${v}"> ${u}</label>`).join('')}</div>
      <div class="chips-row"><span class="fs">Presets:</span> <button class="btn small" data-p="devkit">DevKit board asleep (~10 mA)</button> <button class="btn small" data-p="bare">Low-power board (~0.15 mA)</button> <button class="btn small" data-p="always">Never sleeps</button></div>
      <div class="pbar"><div></div></div><div class="out big-out" aria-live="polite"></div>
      <p class="fs">Uses 80% of rated capacity (batteries never deliver 100%, and cold makes it worse). The ESP32 chip itself sleeps at about 10 µA, but many dev boards waste milliamps on their USB chip, LED and regulator. Measure your real board with a multimeter.</p></div>`;
    const q = (s) => el.querySelector(s); const v = (k) => +q(`[data-f=${k}]`).value;
    const calc = () => {
      const period = v('every') * 60; const on = Math.min(v('on'), period);
      const avg = (v('act') * on + v('slp') * (period - on)) / period; const hours = v('cap') * 0.8 / avg; const days = hours / 24;
      q('.out').innerHTML = `Average current: <b>${avg < 1 ? (avg * 1000).toFixed(0) + ' µA' : avg.toFixed(2) + ' mA'}</b> → about <b>${days >= 2 ? days.toFixed(0) + ' days' : hours.toFixed(1) + ' hours'}</b>${days > 365 ? ' (' + (days / 365).toFixed(1) + ' years; battery self-discharge will likely limit it first)' : ''}`;
      q('.pbar div').style.width = Math.min(100, Math.log10(Math.max(1, hours)) / Math.log10(24 * 365 * 2) * 100) + '%';
    };
    const presets = { devkit: { slp: 10 }, bare: { slp: 0.15 }, always: { slp: 120, on: 600, every: 10 } };
    el.querySelectorAll('[data-p]').forEach((b) => b.addEventListener('click', () => { const p = presets[b.dataset.p]; fields.forEach(([k, , d]) => (q(`[data-f=${k}]`).value = p[k] !== undefined ? p[k] : d)); calc(); }));
    el.querySelectorAll('input').forEach((i) => i.addEventListener('input', calc)); calc();
  };

  /* ------------------------------ WHICH BOARD? ------------------------------ */
  W.whichboard = (el) => {
    const items = [
      ['A battery-powered soil sensor that wakes every hour', 'esp', 'Tiny power draw and deep sleep make the ESP32 ideal. A Pi would drain the battery in hours.'],
      ['A security camera that records video and runs face detection', 'pi', 'Video and machine learning need a real CPU, lots of RAM and Linux software.'],
      ['A light that turns on the instant a button is pressed', 'esp', 'Microcontrollers start in under a second and react in microseconds.'],
      ['A home dashboard website with a database', 'pi', 'Web servers with databases are what a small Linux computer does well.'],
      ['A wearable step counter', 'esp', 'Small, cheap, low power. (Many wearables use chips like this.)'],
      ['A retro games console plugged into a TV', 'pi', 'HDMI output, a desktop and emulators: that is a Pi job.'],
      ['A hub that collects data from 10 sensors and graphs it', 'pi', 'The classic team-up: ESP32 sensors report in, the Pi stores and shows the data.'],
      ['A Wi-Fi plant-watering pump controller', 'esp', 'Simple, always-on control with Wi-Fi: perfect ESP32 territory.'],
    ];
    let i = 0, score = 0;
    el.innerHTML = `<div class="tool"><div class="tool-h">Which board would you use?</div><div class="wb-card"><p class="wb-q"></p><div class="wb-btns"><button class="btn" data-a="esp">⚡ ESP32</button><button class="btn" data-a="pi">🍓 Raspberry Pi</button></div><div class="out" aria-live="polite"></div></div></div>`;
    const show = () => { if (i >= items.length) { el.querySelector('.wb-card').innerHTML = `<p class="big-out">You scored ${score}/${items.length}.</p><p>Rule of thumb: <b>sense and control → ESP32</b>. <b>Compute, store and display → Raspberry Pi</b>. Big projects often use both.</p><button class="btn again">Play again</button>`; el.querySelector('.again').onclick = () => { i = 0; score = 0; W.whichboard(el); }; return; } el.querySelector('.wb-q').innerHTML = `<small>${i + 1} of ${items.length}</small><br>${items[i][0]}`; el.querySelector('.out').innerHTML = ''; el.querySelectorAll('.wb-btns button').forEach((b) => (b.disabled = false)); };
    el.querySelectorAll('.wb-btns button').forEach((b) => b.addEventListener('click', () => {
      const ok = b.dataset.a === items[i][1]; if (ok) score++;
      el.querySelector('.out').innerHTML = (ok ? '✅ ' : '🤔 Better choice: ' + (items[i][1] === 'pi' ? 'Raspberry Pi. ' : 'ESP32. ')) + items[i][2];
      el.querySelectorAll('.wb-btns button').forEach((x) => (x.disabled = true)); i++; setTimeout(show, 2600);
    }));
    show();
  };

  window.Widgets = W; window.Figures = F;
})();
