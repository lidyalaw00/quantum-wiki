/* ==========================================================
   Quantum Wiki — Chapter 1.1 "The Stern–Gerlach experiment"
   Widgets:
     1. See classical physics fail   (#sg-bb-…)  blackbody / specific heat
     2. A charge going round         (#sg-loop-…) mu = QL/2m
     3. Stern–Gerlach simulator      (#sg-sim-…)  classical vs quantum
     4. Sequential SG bench          (#sg-seq-…)  Monte Carlo, Fig. 1.3
   Plain JavaScript, no libraries. Uses QW.plot / QW.color / QW.tex.
   ========================================================== */
(function () {
  'use strict';

  function $(id) { return document.getElementById(id); }
  function col(name) { return (window.QW && QW.color) ? QW.color(name) : '#888'; }
  function fmt(x, d) {
    var s = x.toFixed(d);
    return s === '-' + (0).toFixed(d) ? (0).toFixed(d) : s;
  }
  function minus(s) { return String(s).replace(/-/g, '−'); }
  function sci(x, d) {
    if (x === 0) return '0';
    var e = Math.floor(Math.log10(Math.abs(x)));
    var m = x / Math.pow(10, e);
    if (Math.abs(m) >= 9.9995 && d <= 3) { m /= 10; e += 1; }
    return minus(m.toFixed(d)) + '×10<sup>' + minus(e) + '</sup>';
  }
  function gauss() {
    var u = 0, v = 0;
    while (u === 0) u = Math.random();
    while (v === 0) v = Math.random();
    return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
  }
  function segInit(groupId, onPick) {
    var g = $(groupId);
    if (!g) return;
    var btns = g.querySelectorAll('button');
    Array.prototype.forEach.call(btns, function (b) {
      b.addEventListener('click', function () {
        Array.prototype.forEach.call(btns, function (o) { o.setAttribute('aria-pressed', o === b ? 'true' : 'false'); });
        onPick(b);
      });
    });
  }
  function segSet(groupId, attr, value) {
    var g = $(groupId);
    if (!g) return;
    Array.prototype.forEach.call(g.querySelectorAll('button'), function (o) {
      o.setAttribute('aria-pressed', o.getAttribute(attr) === String(value) ? 'true' : 'false');
    });
  }
  function onTheme(fn) {
    if (window.MutationObserver) {
      new MutationObserver(fn).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    }
    if (window.matchMedia) {
      var mq = window.matchMedia('(prefers-color-scheme: dark)');
      if (mq.addEventListener) mq.addEventListener('change', fn);
    }
  }
  var reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- physical constants (SI) ---------- */
  var h = 6.62607015e-34, c = 2.99792458e8, kB = 1.380649e-23;
  var e = 1.602176634e-19, me = 9.1093837015e-31, hbar = 1.054571817e-34;
  var muB = 9.2740100783e-24, a0 = 5.29177210903e-11;
  var M_AG = 1.79e-25;               // silver atom mass, kg
  var ELL = 0.035, V0 = 550;         // magnet length (m), mean speed (m/s)

  /* ==========================================================
     1. Blackbody / specific heat
     ========================================================== */
  function planck(lamUm, T) {          // kW sr^-1 m^-2 nm^-1
    var lam = lamUm * 1e-6;
    var x = h * c / (lam * kB * T);
    if (x > 700) return 0;
    return 2 * h * c * c / Math.pow(lam, 5) / Math.expm1(x) * 1e-12;
  }
  function rj(lamUm, T) {
    var lam = lamUm * 1e-6;
    return 2 * c * kB * T / Math.pow(lam, 4) * 1e-12;
  }
  var TE_OVER_TD = 0.806;
  function cvEinstein(t) {             // t = T/T_D
    if (t <= 0) return 0;
    var u = TE_OVER_TD / t;
    if (u > 700) return 0;
    var em = Math.expm1(u);
    return u * u * Math.exp(u) / (em * em);
  }
  function cvDebye(t) {
    if (t <= 0) return 0;
    var X = Math.min(1 / t, 60), n = 400, hstep = X / n, s = 0;
    for (var i = 0; i <= n; i++) {
      var x = i * hstep, f;
      if (x < 1e-6) f = x * x; else { var em = Math.expm1(x); f = Math.pow(x, 4) * Math.exp(x) / (em * em); }
      s += f * (i === 0 || i === n ? 1 : (i % 2 ? 4 : 2));
    }
    return 3 * t * t * t * s * hstep / 3;
  }

  function initBB() {
    var cv = $('sg-bb-plot');
    if (!cv || !window.QW || !QW.plot) return;
    var mode = 'bb';
    var plot = QW.plot(cv, { x: [0, 3], y: [0, 14] });
    function niceMax(v) {
      var p = Math.pow(10, Math.floor(Math.log10(v)));
      var m = v / p;
      var steps = [1, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10];
      for (var i = 0; i < steps.length; i++) if (steps[i] >= m) return steps[i] * p;
      return 10 * p;
    }
    function update() {
      var out = $('sg-bb-out');
      if (mode === 'bb') {
        var T = +$('sg-bb-T').value;
        $('sg-bb-T-out').textContent = T + ' K';
        var lmax = 2.897771955e-3 / T * 1e6;
        var peak = planck(lmax, T);
        var ymax = niceMax(peak * 1.25);
        plot.set({
          x: [0, 3], y: [0, ymax], xTicks: 6, yTicks: 5, grid: true,
          xLabel: 'wavelength (μm)', yLabel: 'kW·sr⁻¹·m⁻²·nm⁻¹',
          bars: [{ x: 0.575, y: ymax, w: 0.35, color: 'accent', alpha: 0.13 }],
          series: [
            { f: function (x) { return planck(x, T); }, color: 'accent', width: 2.4, label: 'Planck (measured)', samples: 500 },
            { f: function (x) { return rj(x, T); }, color: 'bad', width: 2, dash: [6, 4], label: 'classical', samples: 500 }
          ],
          vlines: [{ x: lmax, color: 'muted', dash: [3, 4] }],
          points: [], hlines: [], legend: true
        });
        out.innerHTML =
          '<div class="out-label">peak of the measured curve</div>' +
          '<div class="big-number">' + fmt(lmax, 2) + ' μm</div>' +
          '<p class="sg-readout">height there: ' + fmt(peak, 2) + ' kW·sr⁻¹·m⁻²·nm⁻¹<br>' +
          'classical value at the same wavelength: ' + fmt(rj(lmax, T), 1) + ' (' + fmt(rj(lmax, T) / peak, 1) + ' times too big)<br>' +
          'classical value at 0.1 μm: ' + sci(rj(0.1, T), 1) + ', and it keeps growing as λ → 0</p>';
      } else {
        var t = +$('sg-bb-t').value;
        $('sg-bb-t-out').textContent = fmt(t, 2);
        var dE = cvEinstein(t), dD = cvDebye(t);
        plot.set({
          x: [0, 1.5], y: [0, 1.15], xTicks: [0, 0.3, 0.6, 0.9, 1.2, 1.5], yTicks: [0, 0.2, 0.4, 0.6, 0.8, 1],
          grid: true, xLabel: 'T / T_D', yLabel: 'C_V / 3Nk_B', bars: [],
          series: [
            { f: cvDebye, color: 'accent', width: 2.4, label: 'Debye', samples: 160 },
            { f: cvEinstein, color: 'accent2', width: 2, dash: [6, 4], label: 'Einstein', samples: 300 }
          ],
          hlines: [{ y: 1, color: 'bad', dash: [2, 4] }],
          vlines: [{ x: t, color: 'muted', dash: [3, 4] }],
          points: [{ x: t, y: dD, r: 4, color: 'accent' }, { x: t, y: dE, r: 4, color: 'accent2' }],
          legend: true
        });
        out.innerHTML =
          '<div class="out-label">at T = ' + fmt(t, 2) + ' T<sub>D</sub>, C<sub>V</sub>/3Nk<sub>B</sub> is</div>' +
          '<table class="sg-readout"><tbody>' +
          '<tr><td>classical (Dulong–Petit)</td><td>1.000</td></tr>' +
          '<tr><td>Debye</td><td>' + fmt(dD, 3) + '</td></tr>' +
          '<tr><td>Einstein</td><td>' + fmt(dE, 3) + '</td></tr></tbody></table>' +
          '<p class="widget-note">Measured heat capacities drop towards 0 as T → 0, like the quantum curves. The classical line stays at 1.</p>';
      }
    }
    segInit('sg-bb-mode', function (b) {
      mode = b.getAttribute('data-mode');
      $('sg-bb-ctrl-bb').hidden = mode !== 'bb';
      $('sg-bb-ctrl-cv').hidden = mode !== 'cv';
      update();
    });
    $('sg-bb-T').addEventListener('input', update);
    $('sg-bb-t').addEventListener('input', update);
    update();
    window.SG_TEST = window.SG_TEST || {};
    window.SG_TEST.planck = planck; window.SG_TEST.rj = rj;
    window.SG_TEST.cvDebye = cvDebye; window.SG_TEST.cvEinstein = cvEinstein;
  }

  /* ==========================================================
     2. Current loop
     ========================================================== */
  function initLoop() {
    var svg = $('sg-loop-svg');
    if (!svg) return;
    var NS = 'http://www.w3.org/2000/svg';
    var q = -1, phase = 0, running = false, visible = true, last = 0;
    function mk(tag, attrs) {
      var el = document.createElementNS(NS, tag);
      for (var k in attrs) el.setAttribute(k, attrs[k]);
      svg.appendChild(el);
      return el;
    }
    var CX = 130, CY = 120, RXmax = 100;
    var ell = mk('ellipse', { cx: CX, cy: CY, rx: 80, ry: 24, fill: 'none', 'stroke-width': 2 });
    var dirArrow = mk('path', { fill: 'none', 'stroke-width': 2 });
    var lLine = mk('line', { 'stroke-width': 3, 'stroke-linecap': 'round' });
    var lHead = mk('polygon', {});
    var lTxt = mk('text', { 'font-weight': 700 });
    var mLine = mk('line', { 'stroke-width': 3, 'stroke-linecap': 'round' });
    var mHead = mk('polygon', {});
    var mTxt = mk('text', { 'font-weight': 700 });
    var dot = mk('circle', { r: 7 });
    var sign = mk('text', { 'text-anchor': 'middle', 'font-weight': 700, 'font-size': 12 });
    function colours() {
      ell.setAttribute('stroke', col('muted'));
      dirArrow.setAttribute('stroke', col('muted'));
      lLine.setAttribute('stroke', col('accent')); lHead.setAttribute('fill', col('accent')); lTxt.setAttribute('fill', col('accent'));
      mLine.setAttribute('stroke', col('accent2')); mHead.setAttribute('fill', col('accent2')); mTxt.setAttribute('fill', col('accent2'));
      dot.setAttribute('fill', col('diagram'));
      sign.setAttribute('fill', col('paper'));
    }
    function arrow(line, head, txt, x, y0, len, label) {
      var y1 = y0 - len, dir = len >= 0 ? 1 : -1;
      line.setAttribute('x1', x); line.setAttribute('y1', y0);
      line.setAttribute('x2', x); line.setAttribute('y2', y1 + dir * 6);
      head.setAttribute('points', (x - 6) + ',' + (y1 + dir * 9) + ' ' + (x + 6) + ',' + (y1 + dir * 9) + ' ' + x + ',' + y1);
      txt.setAttribute('x', x + (label === 'L' ? -22 : 10));
      txt.setAttribute('y', y1 + (dir > 0 ? 4 : 10));
      txt.textContent = label;
    }
    function geom() {
      var r = +$('sg-loop-r').value;
      return { rx: 30 + (RXmax - 30) * (r - 0.5) / 2.5, ry: (30 + (RXmax - 30) * (r - 0.5) / 2.5) * 0.28 };
    }
    function placeDot() {
      var g = geom();
      var x = CX + g.rx * Math.cos(phase), y = CY - g.ry * Math.sin(phase);
      dot.setAttribute('cx', x); dot.setAttribute('cy', y);
      sign.setAttribute('x', x); sign.setAttribute('y', y + 4);
      sign.textContent = q > 0 ? '+' : '−';
      // L and mu arrows drawn over the back half only when the dot is behind
    }
    function update() {
      var r = +$('sg-loop-r').value, v = +$('sg-loop-v').value;
      $('sg-loop-r-out').textContent = fmt(r, 1) + ' a₀';
      $('sg-loop-v-out').textContent = fmt(v, 2);
      var R = r * a0, V = v * 1e6, Q = q * e;
      var I = Q * V / (2 * Math.PI * R), A = Math.PI * R * R, mu = I * A, L = me * V * R;
      $('sg-loop-I').innerHTML = sci(I, 3) + ' A';
      $('sg-loop-A').innerHTML = sci(A, 3) + ' m²';
      $('sg-loop-mu').innerHTML = sci(mu, 3) + ' J/T = ' + minus(fmt(mu / muB, 3)) + ' μ<sub>B</sub>';
      $('sg-loop-L').innerHTML = sci(L, 3) + ' J·s = ' + fmt(L / hbar, 3) + ' ħ';
      $('sg-loop-ratio').innerHTML = sci(mu / L, 4) + ' C/kg';
      $('sg-loop-q2m').innerHTML = sci(Q / (2 * me), 4) + ' C/kg';
      var g = geom();
      ell.setAttribute('rx', g.rx); ell.setAttribute('ry', g.ry);
      // small arrow on the front of the orbit showing the direction of motion (counter-clockwise from above)
      var ax = CX, ay = CY + g.ry;
      dirArrow.setAttribute('d', 'M' + (ax + 10) + ' ' + (ay - 5) + ' L' + (ax + 18) + ' ' + ay + ' L' + (ax + 10) + ' ' + (ay + 5));
      var lenL = Math.min(95, 28 + 40 * L / hbar);
      var lenM = Math.min(95, 28 + 40 * Math.abs(mu) / muB) * (q > 0 ? 1 : -1);
      arrow(lLine, lHead, lTxt, CX - 14, CY, lenL, 'L');
      arrow(mLine, mHead, mTxt, CX + 14, CY, lenM, 'μ');
      var note = q < 0
        ? 'Negative charge: <b>μ</b> points opposite to <b>L</b>. This is the same minus sign as in <b>μ</b> ≈ −2μ<sub>B</sub> <b>S</b>/ħ.'
        : 'Positive charge: <b>μ</b> points along <b>L</b>.';
      if (Math.abs(r - 1) < 1e-9 && Math.abs(v - 2.19) < 0.006) note += ' This is Bohr’s first orbit: L = ħ and |μ| = μ<sub>B</sub>.';
      $('sg-loop-note').innerHTML = note;
      placeDot();
    }
    function frame(ts) {
      if (!running) return;
      var dt = last ? Math.min(0.05, (ts - last) / 1000) : 0;
      last = ts;
      var r = +$('sg-loop-r').value, v = +$('sg-loop-v').value;
      phase += dt * 1.6 * v / r;      // angular speed proportional to v/r (counter-clockwise seen from above)
      placeDot();
      requestAnimationFrame(frame);
    }
    function start() {
      if (running || reduceMotion || !visible) return;
      running = true; last = 0;
      requestAnimationFrame(frame);
    }
    function stop() { running = false; }
    if (window.IntersectionObserver) {
      new IntersectionObserver(function (ents) {
        visible = ents[0].isIntersecting;
        if (visible) start(); else stop();
      }).observe(svg);
    } else start();
    document.addEventListener('visibilitychange', function () { if (document.hidden) stop(); else start(); });
    segInit('sg-loop-q', function (b) { q = +b.getAttribute('data-q'); update(); });
    $('sg-loop-r').addEventListener('input', update);
    $('sg-loop-v').addEventListener('input', update);
    $('sg-loop-bohr').addEventListener('click', function () {
      $('sg-loop-r').value = 1; $('sg-loop-v').value = 2.19; update();
    });
    colours();
    onTheme(colours);
    update();
  }

  /* ==========================================================
     3. Stern–Gerlach simulator
     ========================================================== */
  function initSim() {
    var cv = $('sg-sim-canvas');
    if (!cv) return;
    var ctx = cv.getContext('2d');
    var model = 'q';
    var NB = 60, ZMAX = 0.3;            // bins over [-ZMAX, ZMAX] mm
    var bins = [], total = 0, nUp = 0, nDown = 0, marks = [];
    var flying = [], queue = 0, running = false, last = 0;
    function grad() { return +$('sg-sim-grad').value; }
    function clear() {
      bins = []; for (var i = 0; i < NB; i++) bins.push({ a: 0, b: 0 });
      total = 0; nUp = 0; nDown = 0; marks = []; flying = []; queue = 0;
    }
    /* deflection in mm of an atom with moment mu_z (J/T) at speed v */
    function deflect(muz, v) {
      var t = ELL / v;
      return muz * grad() / (2 * M_AG) * t * t * 1000;
    }
    function newAtom() {
      var s;                             // S_z direction: +1/-1 (quantum) or cos(theta) (classical)
      if (model === 'q') s = Math.random() < 0.5 ? 1 : -1;
      else s = 2 * Math.random() - 1;
      var muz = -muB * s;                // mu = -2 mu_B S / hbar, |mu| = mu_B
      var v = V0 * Math.max(0.7, Math.min(1.3, 1 + 0.1 * gauss()));
      var z0 = 0.01 * gauss();           // beam width, mm
      return { s: s, z0: z0, dz: deflect(muz, v), p: 0 };
    }
    function land(a) {
      var z = a.z0 + a.dz;
      var k = Math.floor((z + ZMAX) / (2 * ZMAX) * NB);
      k = Math.max(0, Math.min(NB - 1, k));
      if (a.s > 0) bins[k].a++; else bins[k].b++;
      total++;
      if (z > 0) nUp++; else if (z < 0) nDown++;
      if (marks.length < 4000) marks.push({ z: z, s: a.s, j: Math.random() });
    }
    function layout() {
      var W = cv.clientWidth, H = cv.clientHeight;
      var sideW = W * 0.7;
      return {
        W: W, H: H, yc: H / 2,
        ppm: (H * 0.42) / ZMAX,          // pixels per mm (stretched)
        ovenR: Math.max(34, W * 0.07) + 6,
        slit: Math.max(34, W * 0.07) + 6 + W * 0.05,
        m0: W * 0.26, m1: sideW - 6, xs: sideW,
        hx0: sideW + 10, hx1: W - 8
      };
    }
    function pathXY(L, a, p) {           // p in [0,1] along the whole flight
      var xStart = L.ovenR, x = xStart + p * (L.xs - xStart);
      var s = x <= L.m0 ? 0 : Math.min(1, (x - L.m0) / (L.xs - L.m0));
      var z = a.z0 + a.dz * s * s;
      return { x: x, y: L.yc - z * L.ppm };
    }
    function atomColor(s) { return s > 0 ? col('accent') : col('accent2'); }
    function draw() {
      var W = cv.clientWidth, H = cv.clientHeight;
      if (!W || !H) return;
      var dpr = window.devicePixelRatio || 1;
      if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(H * dpr)) {
        cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, W, H);
      var L = layout();
      var ink = col('ink'), muted = col('muted'), soft = col('soft'), line = col('line');
      ctx.font = '12px ' + getComputedStyle(document.body).fontFamily;
      // oven
      ctx.fillStyle = soft; ctx.strokeStyle = ink; ctx.lineWidth = 1.2;
      ctx.fillRect(6, L.yc - 22, L.ovenR - 6, 44); ctx.strokeRect(6, L.yc - 22, L.ovenR - 6, 44);
      ctx.fillStyle = ink; ctx.textAlign = 'center';
      ctx.fillText('oven', 6 + (L.ovenR - 6) / 2, L.yc + 38);
      // slit
      ctx.fillStyle = muted;
      ctx.fillRect(L.slit - 2, L.yc - 40, 4, 34); ctx.fillRect(L.slit - 2, L.yc + 6, 4, 34);
      // magnet poles
      var g = grad();
      var poleH = H * 0.06;
      ctx.fillStyle = soft; ctx.strokeStyle = ink;
      ctx.beginPath();
      ctx.moveTo(L.m0, 4); ctx.lineTo(L.m1, 4); ctx.lineTo(L.m1, 4 + poleH); ctx.lineTo((L.m0 + L.m1) / 2, 4 + poleH * 1.7); ctx.lineTo(L.m0, 4 + poleH); ctx.closePath();
      ctx.fill(); ctx.stroke();
      ctx.fillRect(L.m0, H - 4 - poleH, L.m1 - L.m0, poleH); ctx.strokeRect(L.m0, H - 4 - poleH, L.m1 - L.m0, poleH);
      ctx.fillStyle = ink;
      var narrow = (L.m1 - L.m0) < 190;
      var gtxt = g === 0 ? (narrow ? 'uniform field' : 'uniform field (gradient 0)') : (narrow ? 'gradient ' : 'field gradient ') + (g < 0 ? '< 0' : '> 0');
      ctx.fillText(gtxt, (L.m0 + L.m1) / 2, H - 4 - poleH / 2 + 4);
      // centre line
      ctx.strokeStyle = line; ctx.setLineDash([4, 4]); ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(L.ovenR, L.yc); ctx.lineTo(L.W - 4, L.yc); ctx.stroke(); ctx.setLineDash([]);
      // screen
      ctx.strokeStyle = ink; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(L.xs, 10); ctx.lineTo(L.xs, H - 10); ctx.stroke();
      // landed marks on the screen
      for (var i = 0; i < marks.length; i++) {
        var m = marks[i];
        ctx.fillStyle = atomColor(m.s);
        ctx.globalAlpha = 0.5;
        ctx.fillRect(L.xs + 1 + m.j * 6, L.yc - m.z * L.ppm - 0.75, 1.6, 1.6);
      }
      ctx.globalAlpha = 1;
      // histogram
      var maxc = 1;
      for (i = 0; i < NB; i++) maxc = Math.max(maxc, bins[i].a + bins[i].b);
      var bh = (2 * ZMAX * L.ppm) / NB, hw = L.hx1 - L.hx0 - 34;
      for (i = 0; i < NB; i++) {
        var zc = -ZMAX + (i + 0.5) * (2 * ZMAX / NB);
        var y = L.yc - zc * L.ppm - bh / 2;
        var wa = hw * bins[i].a / maxc, wb = hw * bins[i].b / maxc;
        ctx.fillStyle = col('accent'); ctx.fillRect(L.hx0, y, wa, bh * 0.9);
        ctx.fillStyle = col('accent2'); ctx.fillRect(L.hx0 + wa, y, wb, bh * 0.9);
      }
      // tick labels (mm)
      ctx.fillStyle = muted; ctx.textAlign = 'right'; ctx.font = '11px ' + getComputedStyle(document.body).fontFamily;
      [0.2, 0.1, 0, -0.1, -0.2].forEach(function (zt) {
        var yy = L.yc - zt * L.ppm;
        ctx.fillText((zt > 0 ? '+' : '') + minus(fmt(zt, 1)), L.W - 4, yy + 4);
      });
      ctx.fillText('mm', L.W - 4, 14);
      // flying atoms
      for (i = 0; i < flying.length; i++) {
        var a = flying[i], pt = pathXY(L, a, a.p);
        ctx.fillStyle = atomColor(a.s);
        ctx.beginPath(); ctx.arc(pt.x, pt.y, 3.2, 0, 2 * Math.PI); ctx.fill();
      }
    }
    function stats() {
      $('sg-sim-n').textContent = total;
      $('sg-sim-up').textContent = total ? fmt(100 * nUp / total, 1) + '%' : '–';
      $('sg-sim-down').textContent = total ? fmt(100 * nDown / total, 1) + '%' : '–';
    }
    function describe() {
      var g = grad();
      $('sg-sim-grad-out').textContent = minus(g) + ' T/m';
      var dzp = deflect(-muB, V0);       // S_z = +hbar/2 atom at the mean speed
      $('sg-sim-dz').innerHTML = 'An \\(S_z{+}\\) atom at 550 m/s: \\(\\mu_z = -\\mu_B\\), force ' +
        minus(sci(-muB * g, 2)) + ' N, deflection <b id="sg-sim-dzv">' + (dzp > 0 ? '+' : '') + minus(fmt(dzp, 3)) + '</b> mm.';
      if (window.QW && QW.renderMath) QW.renderMath($('sg-sim-dz'));
      var note;
      if (g === 0) note = 'Homogeneous field: no force, so every atom lands in the middle (one spot), whatever its spin. ' +
        'The above/below split you see now only comes from the width of the beam itself.';
      else if (model === 'q') note = 'Quantum: only two values of μ<sub>z</sub>, so two spots at about ±' + fmt(Math.abs(dzp), 2) + ' mm. ' +
        (g < 0 ? 'Atoms with S<sub>z</sub> &gt; 0 (teal) go up.' : 'With the gradient reversed, atoms with S<sub>z</sub> &gt; 0 (teal) now go down.');
      else note = 'Classical: μ<sub>z</sub> takes every value between −μ<sub>B</sub> and +μ<sub>B</sub>, so the atoms fill a flat band from about −' +
        fmt(Math.abs(dzp), 2) + ' to +' + fmt(Math.abs(dzp), 2) + ' mm.';
      $('sg-sim-note').innerHTML = note;
    }
    function frame(ts) {
      var dt = last ? Math.min(0.05, (ts - last) / 1000) : 0.016;
      last = ts;
      // spawn from the queue (about 90 atoms per second)
      if (queue > 0) {
        var n = Math.min(queue, Math.max(1, Math.round(dt * 90)));
        for (var k = 0; k < n; k++) flying.push(newAtom());
        queue -= n;
      }
      var keep = [];
      for (var i = 0; i < flying.length; i++) {
        var a = flying[i];
        a.p += dt / 1.1;
        if (a.p >= 1) land(a); else keep.push(a);
      }
      flying = keep;
      draw(); stats();
      if (flying.length || queue > 0) requestAnimationFrame(frame);
      else { running = false; last = 0; }
    }
    function go() {
      if (reduceMotion) {
        while (queue > 0) { land(newAtom()); queue--; }
        flying.forEach(land); flying = [];
        draw(); stats(); return;
      }
      if (!running) { running = true; last = 0; requestAnimationFrame(frame); }
    }
    function fire(n) {
      if (n > 200) {
        for (var i = 0; i < n - 60; i++) land(newAtom());
        queue += 60;
      } else queue += n;
      draw(); stats(); go();
    }
    function reset() { clear(); describe(); draw(); stats(); }
    segInit('sg-sim-model', function (b) { model = b.getAttribute('data-model'); reset(); });
    $('sg-sim-grad').addEventListener('input', reset);
    $('sg-sim-1').addEventListener('click', function () { fire(1); });
    $('sg-sim-100').addEventListener('click', function () { fire(100); });
    $('sg-sim-2000').addEventListener('click', function () { fire(2000); });
    $('sg-sim-clear').addEventListener('click', reset);
    if (window.ResizeObserver) new ResizeObserver(draw).observe(cv);
    onTheme(draw);
    reset();
    window.SG_TEST = window.SG_TEST || {};
    window.SG_TEST.sim = {
      deflect: deflect,
      counts: function () { return { total: total, up: nUp, down: nDown, flying: flying.length, queue: queue }; },
      bins: function () { return bins; }
    };
  }

  /* ==========================================================
     4. Sequential SG bench
     ========================================================== */
  function initSeq() {
    if (!$('sg-seq-chain')) return;
    var AX = { z: [0, 0, 1], x: [1, 0, 0], y: [0, 1, 0] };
    var HAT = { z: 'ẑ', x: 'x̂', y: 'ŷ' };
    var mode = 'q', nMag = 3;
    var stat;                            // counts
    function cfg() {
      var axes = [], keep = [];
      for (var i = 0; i < nMag; i++) axes.push($('sg-seq-ax' + i).value);
      for (i = 0; i < nMag - 1; i++) keep.push(+$('sg-seq-k' + i).value);
      return { axes: axes, keep: keep };
    }
    function dot(a, b) { return AX[a][0] * AX[b][0] + AX[a][1] * AX[b][1] + AX[a][2] * AX[b][2]; }
    function resetStats() {
      stat = { oven: 0, enter: [0, 0, 0], kept: [0, 0, 0], plus: 0, minus: 0 };
    }
    /* one atom; returns nothing, updates stat */
    function runAtom(C) {
      stat.oven++;
      var state = null;                  // quantum: {axis, s} after a measurement; null = unpolarised
      var labels = { z: Math.random() < 0.5 ? 1 : -1, x: Math.random() < 0.5 ? 1 : -1, y: Math.random() < 0.5 ? 1 : -1 };
      for (var i = 0; i < C.axes.length; i++) {
        var ax = C.axes[i], out;
        stat.enter[i]++;
        if (mode === 'q') {
          var pPlus = state ? (1 + state.s * dot(state.axis, ax)) / 2 : 0.5;
          out = Math.random() < pPlus ? 1 : -1;
          state = { axis: ax, s: out };
        } else {
          out = labels[ax];              // a magnet only reads the hidden label
        }
        if (i === C.axes.length - 1) {
          if (out > 0) stat.plus++; else stat.minus++;
          return;
        }
        if (out !== C.keep[i]) return;   // blocked
        stat.kept[i]++;
      }
    }
    /* exact probabilities (per oven atom) for the last + and - outputs, and for reaching each magnet */
    function exact(C) {
      var reach = [], P = 0, Mn = 0;
      if (mode === 'q') {
        var p = 1, prev = null;
        for (var i = 0; i < C.axes.length; i++) {
          reach.push(p);
          var pp = prev ? (1 + prev.s * dot(prev.axis, C.axes[i])) / 2 : 0.5;
          if (i === C.axes.length - 1) { P = p * pp; Mn = p * (1 - pp); break; }
          var pk = C.keep[i] > 0 ? pp : 1 - pp;
          p *= pk;
          prev = { axis: C.axes[i], s: C.keep[i] };
        }
      } else {
        reach = C.axes.map(function () { return 0; });
        [1, -1].forEach(function (lz) { [1, -1].forEach(function (lx) { [1, -1].forEach(function (ly) {
          var lab = { z: lz, x: lx, y: ly };
          for (var i = 0; i < C.axes.length; i++) {
            reach[i] += 1 / 8;
            var o = lab[C.axes[i]];
            if (i === C.axes.length - 1) { if (o > 0) P += 1 / 8; else Mn += 1 / 8; return; }
            if (o !== C.keep[i]) return;
          }
        }); }); });
      }
      return { reach: reach, plus: P, minus: Mn };
    }
    function pct(a, b) { return b ? fmt(100 * a / b, 1) + '%' : '–'; }
    function frac(x) {
      var fr = [[0, '0'], [1, '1'], [0.5, '1/2'], [0.25, '1/4'], [0.125, '1/8'], [0.375, '3/8'], [0.75, '3/4']];
      for (var i = 0; i < fr.length; i++) if (Math.abs(x - fr[i][0]) < 1e-9) return fr[i][1];
      return fmt(x, 3);
    }
    function render() {
      var C = cfg(), n = C.axes.length, last = n - 1;
      var html = '<div class="sg-node"><b>Oven</b>' + stat.oven + ' atoms</div>';
      for (var i = 0; i < n; i++) {
        html += '<span class="sg-arrow" aria-hidden="true">→</span><div class="sg-node"><b>SG' + HAT[C.axes[i]] + '</b>in: ' + stat.enter[i];
        if (i < last) html += '<br>kept ' + (C.keep[i] > 0 ? '+' : '−') + ': ' + stat.kept[i];
        html += '</div>';
      }
      $('sg-seq-chain').innerHTML = html;
      var axL = C.axes[last];
      $('sg-seq-plus-lbl').innerHTML = 'S<sub>' + axL + '</sub>+ out of last magnet';
      $('sg-seq-minus-lbl').innerHTML = 'S<sub>' + axL + '</sub>− out of last magnet';
      var ent = stat.enter[last];
      $('sg-seq-plus').textContent = ent ? stat.plus + ' (' + pct(stat.plus, ent) + ')' : '–';
      $('sg-seq-minus').textContent = ent ? stat.minus + ' (' + pct(stat.minus, ent) + ')' : '–';
      var X = exact(C), r = X.reach[last];
      var fp = r ? X.plus / r : 0, fm = r ? X.minus / r : 0;
      $('sg-seq-exact').innerHTML = r ? 'Exact ' + (mode === 'q' ? 'quantum' : 'hidden-label') + ' prediction: of the atoms entering the last magnet, <b>' +
        fmt(100 * fp, 0) + '%</b> +, <b>' + fmt(100 * fm, 0) + '%</b> −. As a fraction of oven atoms: ' +
        frac(X.plus) + ' and ' + frac(X.minus) + '.'
        : 'Exact ' + (mode === 'q' ? 'quantum' : 'hidden-label') + ' prediction: <b>no atom ever reaches the last magnet</b>, because the beam you keep is always empty.';
      var isC = n === 3 && C.axes[0] === 'z' && C.axes[1] === 'x' && C.axes[2] === 'z' && C.keep[0] === 1 && C.keep[1] === 1;
      var note = '';
      if (isC && mode === 'q') note = 'Set-up (c): the S<sub>x</sub> measurement erased the S<sub>z</sub> information, so S<sub>z</sub>− atoms come back (50/50).';
      else if (isC) note = 'Set-up (c) with fixed labels: every atom still carries its S<sub>z</sub> = + label, so 100% S<sub>z</sub>+. Nature gives 50/50, so this model is wrong.';
      else if (n === 2 && C.axes[0] === C.axes[1]) note = 'Same axis twice: the second magnet repeats the first result (set-up (a) when you keep +).';
      else if (n === 2) note = 'Perpendicular axes: the beam splits 50/50 (set-up (b) when the axes are z then x).';
      $('sg-seq-note').innerHTML = note;
    }
    function send(N) {
      var C = cfg();
      for (var i = 0; i < N; i++) runAtom(C);
      render();
    }
    function setN(n) {
      nMag = n;
      segSet('sg-seq-n', 'data-n', n);
      var show3 = n === 3;
      $('sg-seq-l2').hidden = !show3; $('sg-seq-ax2').hidden = !show3;
      $('sg-seq-k1').hidden = !show3;
      $('sg-seq-k1').setAttribute('aria-hidden', show3 ? 'false' : 'true');
      $('sg-seq-k2').hidden = false;
      // move the "last" note next to the last magnet
      var k2 = $('sg-seq-k2'), conf = $('sg-seq-config');
      if (show3) conf.appendChild(k2); else conf.insertBefore(k2, $('sg-seq-l2'));
      $('sg-seq-k1').style.display = show3 ? '' : 'none';
    }
    function preset(axes, keep) {
      setN(axes.length);
      for (var i = 0; i < axes.length; i++) $('sg-seq-ax' + i).value = axes[i];
      for (i = 0; i < keep.length; i++) $('sg-seq-k' + i).value = String(keep[i]);
      resetStats(); render();
    }
    segInit('sg-seq-mode', function (b) { mode = b.getAttribute('data-mode'); resetStats(); render(); });
    segInit('sg-seq-n', function (b) { setN(+b.getAttribute('data-n')); resetStats(); render(); });
    ['sg-seq-ax0', 'sg-seq-ax1', 'sg-seq-ax2', 'sg-seq-k0', 'sg-seq-k1'].forEach(function (id) {
      $(id).addEventListener('change', function () { resetStats(); render(); });
    });
    $('sg-seq-a').addEventListener('click', function () { preset(['z', 'z'], [1]); });
    $('sg-seq-b').addEventListener('click', function () { preset(['z', 'x'], [1]); });
    $('sg-seq-c').addEventListener('click', function () { preset(['z', 'x', 'z'], [1, 1]); });
    $('sg-seq-100').addEventListener('click', function () { send(100); });
    $('sg-seq-1000').addEventListener('click', function () { send(1000); });
    $('sg-seq-10000').addEventListener('click', function () { send(10000); });
    $('sg-seq-reset').addEventListener('click', function () { resetStats(); render(); });
    $('sg-seq-ax1').value = 'x';
    resetStats();
    preset(['z', 'x', 'z'], [1, 1]);
    window.SG_TEST = window.SG_TEST || {};
    window.SG_TEST.seq = { stat: function () { return stat; }, exact: function () { return exact(cfg()); } };
  }

  function init() { initBB(); initLoop(); initSim(); initSeq(); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
