/* ==========================================================
   Quantum Wiki — The wave equation and probability flow (Chapter 2.7)
   Widgets (all in units with ħ = m = 1 unless stated; ids start with "we-"):
     1. Shoot for an energy level      (we-shoot-*)
     2. Stationary or sloshing?        (we-stat-*)
     3. Probability in a box           (we-box-*)
     4. Flux of A e^{ikx} + B e^{-ikx} (we-ab-*)
     5. Phase or density? (game)       (we-pd-*)
     6. Bohmian paths, double slit     (we-bohm-*)
     7. Quantum potential vs ħ         (we-hj-*)
   ========================================================== */
(function () {
  'use strict';
  if (!window.QW || !window.QW.plot) return;
  var QW = window.QW;

  function $(id) { return document.getElementById(id); }
  function num(id) { return parseFloat($(id).value); }
  function fmt(v, d) { return QW.fmt(v, d); }
  function setText(id, s) { var e = $(id); if (e) e.textContent = s; }
  function onInput(ids, fn) { ids.forEach(function (id) { var e = $(id); if (e) e.addEventListener('input', fn); }); }
  function onClick(id, fn) { var e = $(id); if (e) e.addEventListener('click', fn); }
  function seg(groupId, attr, fn) {
    var g = $(groupId);
    if (!g) return { get: function () { return null; }, clear: function () {} };
    var buttons = Array.prototype.slice.call(g.querySelectorAll('button'));
    buttons.forEach(function (b) {
      b.addEventListener('click', function () {
        buttons.forEach(function (x) { x.setAttribute('aria-pressed', x === b ? 'true' : 'false'); });
        fn(b.getAttribute(attr));
      });
    });
    return {
      get: function () {
        for (var i = 0; i < buttons.length; i++) if (buttons[i].getAttribute('aria-pressed') === 'true') return buttons[i].getAttribute(attr);
        return null;
      },
      clear: function () { buttons.forEach(function (x) { x.setAttribute('aria-pressed', 'false'); }); }
    };
  }

  /* ---------- complex numbers as [re, im] ---------- */
  function cmul(a, b) { return [a[0] * b[0] - a[1] * b[1], a[0] * b[1] + a[1] * b[0]]; }
  function cdiv(a, b) { var d = b[0] * b[0] + b[1] * b[1]; return [(a[0] * b[0] + a[1] * b[1]) / d, (a[1] * b[0] - a[0] * b[1]) / d]; }
  function cexp(a) { var e = Math.exp(a[0]); return [e * Math.cos(a[1]), e * Math.sin(a[1])]; }
  function csqrt(a) { var m = Math.sqrt(Math.hypot(a[0], a[1])), t = Math.atan2(a[1], a[0]) / 2; return [m * Math.cos(t), m * Math.sin(t)]; }
  function cadd(a, b) { return [a[0] + b[0], a[1] + b[1]]; }

  /* Free Gaussian packet (ħ = m = 1), centre x0, mean wave number k0, width σ.
     Returns [ψ, ψ'] at (x, t). Exact solution of i ψ_t = −½ ψ''. */
  function gauss(x, t, x0, k0, s) {
    var sg = [1, t / (2 * s * s)];
    var u = x - x0 - k0 * t;
    var ex = cdiv([-u * u / (4 * s * s), 0], sg);
    ex[1] += k0 * (x - x0) - k0 * k0 * t / 2;
    var pre = cdiv([Math.pow(2 * Math.PI * s * s, -0.25), 0], csqrt(sg));
    var psi = cmul(pre, cexp(ex));
    var fac = cdiv([-u / (2 * s * s), 0], sg); fac[1] += k0;
    return [psi, cmul(psi, fac)];
  }

  function simpson(f, a, b, n) {
    n = n || 600; if (n % 2) n++;
    var h = (b - a) / n, s = f(a) + f(b);
    for (var i = 1; i < n; i++) s += f(a + i * h) * (i % 2 ? 4 : 2);
    return s * h / 3;
  }

  /* ======================================================
     1. Shoot for an energy level
     ====================================================== */
  (function shoot() {
    var slider = $('we-shoot-e');
    if (!slider) return;
    var pot = 'box';
    var found = { box: {}, osc: {} };
    var LEVELS = {
      box: [1, 2, 3].map(function (n) { return n * n * Math.PI * Math.PI / 2; }),
      osc: [0.5, 1.5, 2.5, 3.5, 4.5]
    };
    var plot = QW.plot($('we-shoot-plot'), { x: [0, 1], y: [-1.6, 1.6], xLabel: 'x', xTicks: 5, yTicks: 4, legend: true, series: [] });

    function integrate(E) {
      var x0, x1, N, V;
      if (pot === 'box') { x0 = 0; x1 = 1; N = 1000; V = function () { return 0; }; }
      else { x0 = -6; x1 = 6; N = 2400; V = function (x) { return 0.5 * x * x; }; }
      var h = (x1 - x0) / N, u = 0, w = pot === 'box' ? 1 : 1e-8, x = x0;
      var pts = [[x, u]];
      function acc(x, u) { return 2 * (V(x) - E) * u; }
      for (var i = 0; i < N; i++) {
        var k1u = w, k1w = acc(x, u);
        var k2u = w + h / 2 * k1w, k2w = acc(x + h / 2, u + h / 2 * k1u);
        var k3u = w + h / 2 * k2w, k3w = acc(x + h / 2, u + h / 2 * k2u);
        var k4u = w + h * k3w, k4w = acc(x + h, u + h * k3u);
        u += h / 6 * (k1u + 2 * k2u + 2 * k3u + k4u);
        w += h / 6 * (k1w + 2 * k2w + 2 * k3w + k4w);
        x = x0 + (i + 1) * h;
        pts.push([x, u]);
      }
      return pts;
    }

    function update() {
      var E = num('we-shoot-e');
      setText('we-shoot-e-out', fmt(E, 2));
      var pts = integrate(E);
      var lo = pot === 'box' ? 0 : -4.2, hi = pot === 'box' ? 1 : 4.2;
      var m = 1e-300;
      pts.forEach(function (p) { if (p[0] >= lo && p[0] <= hi) m = Math.max(m, Math.abs(p[1])); });
      var scaled = pts.map(function (p) { var y = p[1] / m; return [p[0], Math.max(-5, Math.min(5, y))]; });
      // nodes: sign changes strictly inside (away from the start and end)
      var nodes = 0, prev = 0, cutLo = pot === 'box' ? 0.01 : -4.5, cutHi = pot === 'box' ? 0.985 : 4.5;
      pts.forEach(function (p) {
        if (p[0] <= cutLo || p[0] >= cutHi) return;
        var sgn = p[1] > 0 ? 1 : (p[1] < 0 ? -1 : 0);
        if (sgn && prev && sgn !== prev) nodes++;
        if (sgn) prev = sgn;
      });
      var end = pot === 'box' ? pts[pts.length - 1][1] / m : pts[pts.length - 1][1] / m;
      var levels = LEVELS[pot], hit = -1, tol = pot === 'box' ? 0.03 : 0.005;
      levels.forEach(function (L, i) { if (Math.abs(E - L) < tol) hit = i; });
      if (hit >= 0) found[pot][hit] = true;

      var vl = [], ser = [{ data: scaled, color: 'accent', width: 2.6, label: 'u(x), scaled' }];
      if (pot === 'box') {
        vl = [{ x: 0, color: 'ink', dash: [], width: 3 }, { x: 1, color: 'ink', dash: [], width: 3 }];
        plot.set({ x: [0, 1], xTicks: 5, series: ser, vlines: vl, hlines: [{ y: 0, color: 'muted', dash: [2, 3] }] });
        setText('we-shoot-endlabel', 'u at the right wall (scaled)');
        setText('we-shoot-end', fmt(end, 3));
      } else {
        var xt = Math.sqrt(2 * E);
        if (xt > 0) vl = [{ x: -xt, color: 'muted', label: 'turning point' }, { x: xt, color: 'muted' }];
        ser.push({ f: function (x) { return 0.5 * x * x / Math.max(E, 0.05) - 1.5; }, color: 'muted', width: 1.3, dash: [5, 4], label: 'V (rescaled)' });
        plot.set({ x: [-5, 5], xTicks: 10, series: ser, vlines: vl, hlines: [{ y: 0, color: 'muted', dash: [2, 3] }] });
        setText('we-shoot-endlabel', 'Tail at x = +6');
        var tail = pts[pts.length - 1][1];
        setText('we-shoot-end', Math.abs(end) < 0.05 ? '≈ 0 (decays)' : (tail > 0 ? '→ +∞' : '→ −∞'));
      }
      setText('we-shoot-nodes', String(nodes));

      var names = [];
      levels.forEach(function (L, i) { if (found[pot][i]) names.push('E' + (pot === 'box' ? i + 1 : i) + ' = ' + fmt(L, pot === 'box' ? 3 : 1)); });
      var cnt = names.length;
      setText('we-shoot-found', 'Levels found: ' + (cnt ? names.join(', ') : 'none yet') + (cnt >= 3 ? '  ✓ three levels found!' : ''));
      var note = $('we-shoot-note');
      if (hit >= 0) {
        note.className = 'widget-note';
        note.textContent = 'Allowed energy! n = ' + (pot === 'box' ? hit + 1 : hit) + ', exact value ' + fmt(levels[hit], 3) +
          '. The solution meets the boundary condition and has ' + nodes + ' node' + (nodes === 1 ? '' : 's') + ' inside.';
      } else {
        note.className = 'widget-note bad';
        note.textContent = pot === 'box'
          ? 'Not allowed: u does not return to 0 at the wall x = 1. Change E until it does.'
          : 'Not allowed: the solution blows up on the right instead of decaying. Watch for the sign of the tail to flip.';
      }
    }
    var potSeg = seg('we-shoot-pot', 'data-pot', function (p) {
      pot = p;
      if (p === 'box') { slider.max = 50; slider.step = 0.01; slider.value = 10; }
      else { slider.max = 5; slider.step = 0.01; slider.value = 1; }
      update();
    });
    void potSeg;
    onInput(['we-shoot-e'], update);
    onClick('we-shoot-up', function () { slider.value = Math.min(parseFloat(slider.max), num('we-shoot-e') + 0.01).toFixed(2); update(); });
    onClick('we-shoot-down', function () { slider.value = Math.max(0, num('we-shoot-e') - 0.01).toFixed(2); update(); });
    update();
  })();

  /* ======================================================
     2. Stationary or sloshing? (infinite well, L = 1)
     ====================================================== */
  (function stat() {
    if (!$('we-stat-th')) return;
    var PI = Math.PI, E1 = PI * PI / 2, E2 = 2 * PI * PI, R2 = Math.SQRT2;
    var plot = QW.plot($('we-stat-plot'), { x: [0, 1], y: [-2.2, 3.3], xLabel: 'x', xTicks: 5, yTicks: 5, legend: true, series: [] });
    var playing = false, last = 0, raf = 0;
    function parts(x, t, c1, c2) {
      var u1 = R2 * Math.sin(PI * x), u2 = R2 * Math.sin(2 * PI * x);
      var d1 = R2 * PI * Math.cos(PI * x), d2 = R2 * 2 * PI * Math.cos(2 * PI * x);
      var p1 = [Math.cos(E1 * t), -Math.sin(E1 * t)], p2 = [Math.cos(E2 * t), -Math.sin(E2 * t)];
      var psi = [c1 * u1 * p1[0] + c2 * u2 * p2[0], c1 * u1 * p1[1] + c2 * u2 * p2[1]];
      var dpsi = [c1 * d1 * p1[0] + c2 * d2 * p2[0], c1 * d1 * p1[1] + c2 * d2 * p2[1]];
      return [psi, dpsi];
    }
    function update() {
      var th = num('we-stat-th') * PI / 180, t = num('we-stat-t');
      var c1 = Math.cos(th), c2 = Math.sin(th);
      setText('we-stat-th-out', String(Math.round(num('we-stat-th'))));
      setText('we-stat-t-out', fmt(t, 3));
      var ser = [
        { f: function (x) { return parts(x, t, c1, c2)[0][0]; }, color: 'accent', width: 1.8, dash: [6, 4], label: 'Re ψ' },
        { f: function (x) { return parts(x, t, c1, c2)[0][1]; }, color: 'accent2', width: 1.8, dash: [2, 3], label: 'Im ψ' },
        { f: function (x) { var p = parts(x, t, c1, c2)[0]; return p[0] * p[0] + p[1] * p[1]; }, color: 'diagram', width: 2.8, fill: true, label: '|ψ|²' }
      ];
      if ($('we-stat-flux').checked) {
        ser.push({ f: function (x) { var q = parts(x, t, c1, c2); return (q[0][0] * q[1][1] - q[0][1] * q[1][0]) / 4; }, color: 'good', width: 2.2, label: 'j ÷ 4' });
      }
      plot.set({ series: ser });
      var xm = simpson(function (x) { var p = parts(x, t, c1, c2)[0]; return x * (p[0] * p[0] + p[1] * p[1]); }, 0, 1, 400);
      setText('we-stat-x', fmt(xm, 3));
      var note = $('we-stat-note');
      if (c2 < 1e-9 || c1 < 1e-9) note.textContent = 'A single energy level: Re ψ and Im ψ change with time, but |ψ|² stays frozen and the flux is zero everywhere. Stationary.';
      else note.textContent = 'Two levels: the cross term makes |ψ|² slosh left and right with period 2π/(E₂ − E₁) ≈ 0.424. ⟨x⟩ = 0.5 − (32/9π²)·cosθ·sinθ·cos((E₂−E₁)t).';
    }
    function frame(ts) {
      if (!playing) return;
      var dt = last ? (ts - last) / 1000 : 0; last = ts;
      var t = num('we-stat-t') + dt * 0.1;
      if (t > 1) t -= 1;
      $('we-stat-t').value = t; update();
      raf = requestAnimationFrame(frame);
    }
    function setPlay(on) {
      playing = on; last = 0;
      setText('we-stat-play', on ? '❚❚ Pause' : '▶ Play');
      if (on) raf = requestAnimationFrame(frame); else cancelAnimationFrame(raf);
    }
    onClick('we-stat-play', function () { setPlay(!playing); });
    onClick('we-stat-pure', function () { $('we-stat-th').value = 0; update(); });
    onClick('we-stat-mix', function () { $('we-stat-th').value = 45; update(); });
    onInput(['we-stat-th', 'we-stat-t'], update);
    $('we-stat-flux').addEventListener('change', update);
    update();
  })();

  /* ======================================================
     3. Probability in a box (free Gaussian packet)
     ====================================================== */
  (function box() {
    if (!$('we-box-k')) return;
    var X0 = -6;
    var rhoPlot = QW.plot($('we-box-rho'), { x: [-10, 20], y: [0, 0.45], xLabel: 'x', xTicks: 6, yTicks: 3, series: [] });
    var jPlot = QW.plot($('we-box-j'), { x: [-10, 20], y: [-1, 1], xLabel: 'x', xTicks: 6, yTicks: 4, series: [] });
    var strip = $('we-box-arrows');
    var playing = false, last = 0, raf = 0;
    function P() { return { k: num('we-box-k'), s: num('we-box-s'), a: num('we-box-a'), b: num('we-box-b'), vi: num('we-box-vi'), t: num('we-box-t') }; }
    function rho(x, t, p) { var g = gauss(x, t, X0, p.k, p.s)[0]; return (g[0] * g[0] + g[1] * g[1]) * Math.exp(-2 * p.vi * t); }
    function flux(x, t, p) { var q = gauss(x, t, X0, p.k, p.s); return (q[0][0] * q[1][1] - q[0][1] * q[1][0]) * Math.exp(-2 * p.vi * t); }
    function drawArrows(p, jmax) {
      var c = strip, w = c.clientWidth, h = c.clientHeight;
      if (!w || !h) return;
      var dpr = window.devicePixelRatio || 1;
      if (c.width !== Math.round(w * dpr) || c.height !== Math.round(h * dpr)) { c.width = Math.round(w * dpr); c.height = Math.round(h * dpr); }
      var g = c.getContext('2d');
      g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, w, h);
      var padL = 40, padR = 12, pw = w - padL - padR, y = h / 2;
      function sx(x) { return padL + (x + 10) / 30 * pw; }
      g.strokeStyle = QW.color('line'); g.lineWidth = 1;
      g.beginPath(); g.moveTo(padL, y); g.lineTo(padL + pw, y); g.stroke();
      // window
      var a = Math.min(p.a, p.b), b = Math.max(p.a, p.b);
      g.fillStyle = QW.color('accent'); g.globalAlpha = 0.12; g.fillRect(sx(a), 4, sx(b) - sx(a), h - 8); g.globalAlpha = 1;
      var col = QW.color('accent2'), step = pw / 30;
      for (var x = -10; x <= 20; x += 1) {
        var j = flux(x, p.t, p), L = jmax > 0 ? Math.max(-1.4, Math.min(1.4, j / jmax)) * step * 2.8 : 0;
        if (Math.abs(L) < 1.2) continue;
        var x0 = sx(x) - L / 2, x1 = sx(x) + L / 2, dir = L > 0 ? 1 : -1, hd = Math.min(6, Math.abs(L) * 0.45);
        g.strokeStyle = col; g.fillStyle = col; g.lineWidth = 2.2;
        g.beginPath(); g.moveTo(x0, y); g.lineTo(x1, y); g.stroke();
        g.beginPath(); g.moveTo(x1 + dir * 1, y); g.lineTo(x1 - dir * hd, y - hd * 0.8); g.lineTo(x1 - dir * hd, y + hd * 0.8); g.closePath(); g.fill();
      }
    }
    var lastP = null, lastJmax = 1;
    if (window.ResizeObserver) new ResizeObserver(function () { if (lastP) drawArrows(lastP, lastJmax); }).observe(strip);
    function update() {
      var p = P();
      setText('we-box-k-out', fmt(p.k, 1)); setText('we-box-s-out', fmt(p.s, 2));
      setText('we-box-a-out', fmt(p.a, 1)); setText('we-box-b-out', fmt(p.b, 1));
      setText('we-box-vi-out', fmt(p.vi, 2)); setText('we-box-t-out', fmt(p.t, 2));
      var a = Math.min(p.a, p.b), b = Math.max(p.a, p.b);
      var peak0 = 1 / (Math.sqrt(2 * Math.PI) * p.s);
      var jmax = (Math.abs(p.k) + 0.6 * Math.min(1, 1 / p.s)) * peak0 * 0.9;
      var t = p.t;
      var winPts = [];
      for (var i = 0; i <= 200; i++) { var x = a + (b - a) * i / 200; winPts.push([x, rho(x, t, p)]); }
      rhoPlot.set({
        y: [0, peak0 * 1.15],
        series: [
          { data: winPts, color: 'accent', width: 0.01, fill: true, fillAlpha: 0.35 },
          { f: function (x) { return rho(x, t, p); }, color: 'accent', width: 2.4, samples: 500 }
        ],
        vlines: [{ x: a, color: 'accent2', dash: [4, 3], label: 'a' }, { x: b, color: 'accent2', dash: [4, 3], label: 'b' }]
      });
      jPlot.set({
        y: [-jmax * 1.15, jmax * 1.15],
        series: [{ f: function (x) { return flux(x, t, p); }, color: 'accent2', width: 2.4, samples: 500 }],
        vlines: [{ x: a, color: 'accent2', dash: [4, 3] }, { x: b, color: 'accent2', dash: [4, 3] }],
        points: [{ x: a, y: flux(a, t, p), r: 4, color: 'accent2' }, { x: b, y: flux(b, t, p), r: 4, color: 'accent2' }]
      });
      lastP = p; lastJmax = jmax; drawArrows(p, jmax);
      var Pin = function (tt) { return simpson(function (x) { return rho(x, tt, p); }, a, b, 800); };
      var Pb = Pin(t), h = 1e-3;
      var dP = (Pin(t + h) - Pin(Math.max(0, t - h))) / (t - h < 0 ? t + h : 2 * h);
      var jj = flux(a, t, p) - flux(b, t, p);
      var tot = simpson(function (x) { return rho(x, t, p); }, -60, 80, 3000);
      setText('we-box-p', fmt(Pb, 4)); setText('we-box-dp', fmt(dP, 4)); setText('we-box-jj', fmt(jj, 4)); setText('we-box-tot', fmt(tot, 4));
      var note = $('we-box-note');
      if (p.vi > 0) {
        note.className = 'widget-note bad';
        note.textContent = 'Imaginary potential on: dP/dt − [j(a) − j(b)] = ' + fmt(dP - jj, 4) + ', which equals −2V_I·P = ' + fmt(-2 * p.vi * Pb, 4) +
          '. Probability is being swallowed; the total is e^(−2V_I t) = ' + fmt(Math.exp(-2 * p.vi * t), 4) + '.';
      } else {
        note.className = 'widget-note';
        note.textContent = 'dP/dt and j(a) − j(b) agree (difference ' + fmt(Math.abs(dP - jj), 5) + '). Probability only enters or leaves through the ends, and the total stays 1.';
      }
    }
    function frame(ts) {
      if (!playing) return;
      var dt = last ? (ts - last) / 1000 : 0; last = ts;
      var t = num('we-box-t') + dt * 1.0;
      if (t >= 8) { t = 8; $('we-box-t').value = t; update(); setPlay(false); return; }
      $('we-box-t').value = t; update();
      raf = requestAnimationFrame(frame);
    }
    function setPlay(on) {
      playing = on; last = 0;
      setText('we-box-play', on ? '❚❚ Pause' : '▶ Play');
      if (on) {
        if (num('we-box-t') >= 8) $('we-box-t').value = 0;
        raf = requestAnimationFrame(frame);
      } else cancelAnimationFrame(raf);
    }
    onClick('we-box-play', function () { setPlay(!playing); });
    onClick('we-box-reset', function () {
      setPlay(false);
      var d = { 'we-box-k': 2, 'we-box-s': 1, 'we-box-a': 0, 'we-box-b': 5, 'we-box-vi': 0, 'we-box-t': 2 };
      Object.keys(d).forEach(function (id) { $(id).value = d[id]; });
      update();
    });
    onInput(['we-box-k', 'we-box-s', 'we-box-a', 'we-box-b', 'we-box-vi', 'we-box-t'], update);
    update();
  })();

  /* ======================================================
     4. Flux of A e^{ikx} + B e^{-ikx}
     ====================================================== */
  (function ab() {
    if (!$('we-ab-a')) return;
    var plot = QW.plot($('we-ab-plot'), { x: [-4, 4], y: [-1, 3], xLabel: 'x', xTicks: 8, yTicks: 4, legend: true, series: [] });
    function update() {
      var A = num('we-ab-a'), B = num('we-ab-b'), ph = num('we-ab-ph') * Math.PI / 180, k = num('we-ab-k');
      setText('we-ab-a-out', fmt(A, 2)); setText('we-ab-b-out', fmt(B, 2));
      setText('we-ab-ph-out', String(Math.round(num('we-ab-ph')))); setText('we-ab-k-out', fmt(k, 1));
      var Bc = [B * Math.cos(ph), B * Math.sin(ph)];
      function psi(x) { return cadd([A * Math.cos(k * x), A * Math.sin(k * x)], cmul(Bc, [Math.cos(k * x), -Math.sin(k * x)])); }
      function rho(x) { var p = psi(x); return p[0] * p[0] + p[1] * p[1]; }
      function jnum(x) { // finite-difference flux: Im(ψ* ψ')
        var h = 1e-5, p = psi(x), pp = psi(x + h), pm = psi(x - h);
        var d = [(pp[0] - pm[0]) / (2 * h), (pp[1] - pm[1]) / (2 * h)];
        return p[0] * d[1] - p[1] * d[0];
      }
      var jf = k * (A * A - B * B);
      var jmin = Infinity, jmax = -Infinity;
      for (var i = 0; i <= 60; i++) { var v = jnum(-4 + 8 * i / 60); jmin = Math.min(jmin, v); jmax = Math.max(jmax, v); }
      setText('we-ab-jf', fmt(jf, 3));
      setText('we-ab-jm', fmt(jmin, 3) + ' … ' + fmt(jmax, 3));
      setText('we-ab-rmin', fmt((A - B) * (A - B), 3));
      setText('we-ab-rmax', fmt((A + B) * (A + B), 3));
      var top = Math.max((A + B) * (A + B), jf, 0.5) * 1.15, bot = Math.min(0, jf) * 1.15 - 0.15 * top;
      var ser = [
        { f: rho, color: 'accent', width: 2.6, fill: true, label: 'ρ(x)' },
        { f: jnum, color: 'accent2', width: 2.6, label: 'j(x)' }
      ];
      if ($('we-ab-v').checked) ser.push({ f: function (x) { var r = rho(x); return r > 1e-9 ? jnum(x) / r : NaN; }, color: 'good', width: 1.8, dash: [6, 4], label: 'j/ρ' });
      plot.set({ y: [bot, top], series: ser });
      var note = $('we-ab-note');
      if (B < 1e-9 && A < 1e-9) note.textContent = 'Both amplitudes are zero: no wave, no density, no flux.';
      else if (B < 1e-9) note.textContent = 'Pure travelling wave: ρ is flat and j = k|A|² = ρ·v with v = k.';
      else if (A < 1e-9) note.textContent = 'Pure left-moving wave (A = 0): ρ is flat and j = −k|B|² is negative everywhere.';
      else if (Math.abs(A - B) < 1e-9) note.textContent = 'Standing wave (|A| = |B|): strong fringes in ρ, but j = 0 everywhere. Equal traffic both ways.';
      else note.textContent = 'ρ has fringes with spacing π/k = ' + fmt(Math.PI / k, 2) + ', yet j is the same at every x: ' + fmt(jf, 3) + '. The cross terms never carry flux.';
    }
    function preset(a, b, ph) { $('we-ab-a').value = a; $('we-ab-b').value = b; $('we-ab-ph').value = ph; update(); }
    onClick('we-ab-travel', function () { preset(1, 0, 0); });
    onClick('we-ab-stand', function () { preset(1, 1, 0); });
    onClick('we-ab-refl', function () { preset(1, 0.5, 0); });
    onInput(['we-ab-a', 'we-ab-b', 'we-ab-ph', 'we-ab-k'], update);
    $('we-ab-v').addEventListener('change', update);
    update();
  })();

  /* ======================================================
     5. Phase or density? (prediction game)
     Base packet: sqrt(ρ0) = (2π)^(-1/4) e^(-x²/4), S/ħ = x.
     Each card gives the new sqrt(ρ) and dS/dx; j = ρ · dS/dx.
     ====================================================== */
  (function pd() {
    if (!$('we-pd-check')) return;
    var A0 = Math.pow(2 * Math.PI, -0.25);
    function sr0(x) { return A0 * Math.exp(-x * x / 4); }
    var CARDS = [
      { text: 'Multiply by a constant phase, ψ → e^(iπ/3) ψ.', sr: sr0, dS: function () { return 1; }, rho: 'same', j: 'same',
        tex: 'S/\\hbar = x + \\pi/3 \\;\\Rightarrow\\; \\nabla S \\text{ unchanged}', why: 'A global phase shifts S by a constant. ρ = |ψ|² and ∇S are unchanged, so nothing physical changes.' },
      { text: 'Multiply by a plane wave, ψ → e^(2ix) ψ.', sr: sr0, dS: function () { return 3; }, rho: 'same', j: 'other',
        tex: 'S/\\hbar = 3x \\;\\Rightarrow\\; j = 3\\rho', why: 'The size |e^(2ix)| = 1, so ρ is the same. But S/ħ goes from x to 3x: the packet now flows three times faster to the right (a momentum kick).' },
      { text: 'Take the complex conjugate, ψ → ψ*.', sr: sr0, dS: function () { return -1; }, rho: 'same', j: 'reversed',
        tex: 'S \\to -S \\;\\Rightarrow\\; \\vec j \\to -\\vec j', why: 'Conjugation flips the sign of S, so ∇S and j are reversed: the packet now moves left. ρ is untouched.' },
      { text: 'Throw away the phase, ψ → |ψ|.', sr: sr0, dS: function () { return 0; }, rho: 'same', j: 'other',
        tex: 'S = 0 \\;\\Rightarrow\\; j = 0', why: 'A real, positive wave function has a constant phase, so j = 0. Same density, but nothing flows: the packet just sits and spreads.' },
      { text: 'Multiply by −1, ψ → −ψ.', sr: sr0, dS: function () { return 1; }, rho: 'same', j: 'same',
        tex: 'S/\\hbar = x + \\pi \\;\\Rightarrow\\; \\nabla S \\text{ unchanged}', why: '−1 = e^(iπ) is just another global phase. No change at all.' },
      { text: 'Add a “chirp”, ψ → e^(ix²/2) ψ.', sr: sr0, dS: function (x) { return 1 + x; }, rho: 'same', j: 'other',
        tex: 'S/\\hbar = x + x^2/2 \\;\\Rightarrow\\; j = (1 + x)\\,\\rho', why: 'Again |e^(ix²/2)| = 1, so ρ is unchanged. But the phase now varies differently from place to place: the front (x > 0) flows faster than the back, so the packet will stretch out.' },
      { text: 'Slide the packet, ψ(x) → ψ(x − 1.5).', sr: function (x) { return sr0(x - 1.5); }, dS: function () { return 1; }, rho: 'changes', j: 'other',
        tex: '\\rho(x) \\to \\rho(x - 1.5),\\quad j(x) \\to j(x - 1.5)', why: 'This moves the whole packet, so ρ changes (it sits somewhere else) and so does j(x). Only this card changes the density.' }
    ];
    var idx = 0, score = 0, answered = 0, checked = false;
    var rhoSeg = seg('we-pd-rho', 'data-v', function () {});
    var jSeg = seg('we-pd-j', 'data-v', function () {});
    var rp = QW.plot($('we-pd-rhoplot'), { x: [-5, 5], y: [0, 0.45], xTicks: 5, yTicks: 3, legend: true, series: [] });
    var jp = QW.plot($('we-pd-jplot'), { x: [-5, 5], y: [-0.7, 1.3], xLabel: 'x', xTicks: 5, yTicks: 4, legend: true, series: [] });
    function before() {
      rp.set({ series: [{ f: function (x) { return sr0(x) * sr0(x); }, color: 'muted', width: 2, fill: true, label: 'ρ before' }] });
      jp.set({ series: [{ f: function (x) { return sr0(x) * sr0(x); }, color: 'muted', width: 2, label: 'j before' }] });
    }
    function show() {
      var c = CARDS[idx];
      setText('we-pd-num', 'Card ' + (idx + 1) + ' of ' + CARDS.length);
      setText('we-pd-card', c.text);
      setText('we-pd-score', score + ' / ' + answered);
      rhoSeg.clear(); jSeg.clear(); checked = false;
      $('we-pd-formula').textContent = '';
      var n = $('we-pd-note'); n.className = 'widget-note'; n.textContent = 'Make both predictions, then press Check.';
      before();
    }
    onClick('we-pd-check', function () {
      var c = CARDS[idx], r = rhoSeg.get(), j = jSeg.get(), n = $('we-pd-note');
      if (!r || !j) { n.className = 'widget-note bad'; n.textContent = 'Pick one answer for ρ and one for j first.'; return; }
      var ok = r === c.rho && j === c.j;
      if (!checked) { answered++; if (ok) score++; checked = true; }
      setText('we-pd-score', score + ' / ' + answered);
      n.className = ok ? 'widget-note' : 'widget-note bad';
      n.textContent = (ok ? 'Right! ' : 'Not quite. ρ ' + (c.rho === 'same' ? 'is unchanged' : 'changes') + ', j ' +
        (c.j === 'same' ? 'is unchanged' : c.j === 'reversed' ? 'is reversed' : 'changes in another way') + '. ') + c.why +
        (idx === CARDS.length - 1 ? ' That was the last card: final score ' + score + ' / ' + answered + '.' : '');
      QW.tex($('we-pd-formula'), c.tex, false);
      rp.set({ series: [
        { f: function (x) { return sr0(x) * sr0(x); }, color: 'muted', width: 2, fill: true, label: 'ρ before' },
        { f: function (x) { var s = c.sr(x); return s * s; }, color: 'accent', width: 2.4, dash: [6, 4], label: 'ρ after' }
      ] });
      jp.set({ series: [
        { f: function (x) { return sr0(x) * sr0(x); }, color: 'muted', width: 2, label: 'j before' },
        { f: function (x) { var s = c.sr(x); return s * s * c.dS(x); }, color: 'accent2', width: 2.4, dash: [6, 4], label: 'j after' }
      ] });
    });
    onClick('we-pd-next', function () { idx = (idx + 1) % CARDS.length; if (idx === 0) { score = 0; answered = 0; } show(); });
    onClick('we-pd-restart', function () { idx = 0; score = 0; answered = 0; show(); });
    show();
  })();

  /* ======================================================
     6. Bohmian trajectories behind a double slit
     ψ = g(x; +d) + g(x; −d), free Gaussians with k0 = 0.
     Velocity v = Im(ψ'/ψ) (ħ = m = 1), RK4 integration.
     ====================================================== */
  (function bohm() {
    var cv = $('we-bohm-canvas');
    if (!cv) return;
    var T = 3, XR = 12, NT = 300;
    var hist = QW.plot($('we-bohm-hist'), { x: [-XR, XR], y: [0, 0.2], xLabel: 'x', xTicks: 6, yTicks: 3, series: [] });
    var state = null;
    function psiPair(x, t, d, s, one) {
      var a = gauss(x, t, d, 0, s);
      if (one) return a;
      var b = gauss(x, t, -d, 0, s);
      return [cadd(a[0], b[0]), cadd(a[1], b[1])];
    }
    function vel(x, t, d, s, one) {
      var q = psiPair(x, t, d, s, one), p = q[0], dp = q[1];
      var r = p[0] * p[0] + p[1] * p[1];
      if (r < 1e-300) return 0;
      return (p[0] * dp[1] - p[1] * dp[0]) / r;
    }
    function rhoAt(x, t, d, s, one) { var p = psiPair(x, t, d, s, one)[0]; return p[0] * p[0] + p[1] * p[1]; }
    function compute() {
      var d = num('we-bohm-d'), s = num('we-bohm-s'), N = Math.round(num('we-bohm-n')), one = $('we-bohm-one').checked;
      setText('we-bohm-d-out', fmt(d, 1)); setText('we-bohm-s-out', fmt(s, 2)); setText('we-bohm-n-out', String(N));
      // starting points: quantiles of |ψ(x,0)|²
      var lo = -d - 6 * s, hi = d + 6 * s, M = 6000, cum = [0], xs = [lo];
      for (var i = 1; i <= M; i++) { var x = lo + (hi - lo) * i / M; xs.push(x); cum.push(cum[i - 1] + rhoAt(x, 0, d, s, one)); }
      var total = cum[M], starts = [], k = 0;
      for (var n = 0; n < N; n++) {
        var target = (n + 0.5) / N * total;
        while (k < M && cum[k + 1] < target) k++;
        var f = (target - cum[k]) / Math.max(1e-300, cum[k + 1] - cum[k]);
        starts.push(xs[k] + f * (xs[k + 1] - xs[k]));
      }
      var dt = T / NT, paths = starts.map(function (x0) { return [x0]; }), crossings = 0;
      var cur = starts.slice();
      for (var step = 0; step < NT; step++) {
        var t = step * dt;
        for (var m = 0; m < N; m++) {
          var x = cur[m];
          var k1 = vel(x, t, d, s, one), k2 = vel(x + dt / 2 * k1, t + dt / 2, d, s, one);
          var k3 = vel(x + dt / 2 * k2, t + dt / 2, d, s, one), k4 = vel(x + dt * k3, t + dt, d, s, one);
          cur[m] = x + dt / 6 * (k1 + 2 * k2 + 2 * k3 + k4);
          paths[m].push(cur[m]);
        }
        for (m = 0; m + 1 < N; m++) if (cur[m] >= cur[m + 1]) crossings++;
      }
      var upStart = 0, upEnd = 0;
      for (m = 0; m < N; m++) if (starts[m] > 0) { upStart++; if (cur[m] > 0) upEnd++; }
      // density grid for shading (per-column normalised)
      var NX = 90, NC = 75, grid = [];
      for (var c = 0; c < NC; c++) {
        var tc = (c + 0.5) / NC * T, col = [], mx = 0;
        for (var r = 0; r < NX; r++) { var v = rhoAt(-XR + (r + 0.5) / NX * 2 * XR, tc, d, s, one); col.push(v); if (v > mx) mx = v; }
        grid.push(col.map(function (v) { return mx > 0 ? v / mx : 0; }));
      }
      // histogram vs density at T
      var norm = simpson(function (x) { return rhoAt(x, T, d, s, one); }, -40, 40, 4000);
      var bins = 24, w = 2 * XR / bins, counts = [];
      for (var b = 0; b < bins; b++) counts.push(0);
      cur.forEach(function (x) { var bi = Math.floor((x + XR) / w); if (bi >= 0 && bi < bins) counts[bi]++; });
      var bars = counts.map(function (cn, bi) { return { x: -XR + (bi + 0.5) * w, y: cn / (N * w), w: w * 0.9, color: 'accent', alpha: 0.45 }; });
      var ymax = 0;
      for (var xx = -XR; xx <= XR; xx += 0.05) ymax = Math.max(ymax, rhoAt(xx, T, d, s, one) / norm);
      counts.forEach(function (cn) { ymax = Math.max(ymax, cn / (N * w)); });
      hist.set({ y: [0, ymax * 1.15], bars: bars, series: [{ f: function (x) { return rhoAt(x, T, d, s, one) / norm; }, color: 'accent2', width: 2.4 }] });
      state = { paths: paths, grid: grid, N: N };
      setText('we-bohm-cross', String(crossings));
      setText('we-bohm-up', upStart ? upEnd + ' / ' + upStart : '–');
      var note = $('we-bohm-note');
      note.textContent = one
        ? 'One slit: no interference, the paths simply fan out as the packet spreads. They still never cross, but now some move into the lower half.'
        : 'Two slits: the paths bunch into the bright fringes and avoid the dark ones. By symmetry no path crosses x = 0, so particles from the upper slit always land in the upper half. The bars still follow |ψ|².';
      draw();
    }
    function draw() {
      if (!state) return;
      var w = cv.clientWidth, h = cv.clientHeight;
      if (!w || !h) return;
      var dpr = window.devicePixelRatio || 1;
      if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); }
      var g = cv.getContext('2d');
      g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, w, h);
      var padL = 36, padR = 10, padT = 10, padB = 26, pw = w - padL - padR, ph = h - padT - padB;
      function sx(t) { return padL + t / T * pw; }
      function sy(x) { return padT + (1 - (x + XR) / (2 * XR)) * ph; }
      var NC = state.grid.length, NX = state.grid[0].length, cw = pw / NC, rh = ph / NX;
      g.fillStyle = QW.color('accent');
      for (var c = 0; c < NC; c++) for (var r = 0; r < NX; r++) {
        var v = state.grid[c][r];
        if (v < 0.02) continue;
        g.globalAlpha = 0.5 * v;
        g.fillRect(padL + c * cw, padT + (NX - 1 - r) * rh, cw + 0.6, rh + 0.6);
      }
      g.globalAlpha = 1;
      g.save(); g.beginPath(); g.rect(padL, padT, pw, ph); g.clip();
      g.strokeStyle = QW.color('accent2'); g.lineWidth = 1.1;
      state.paths.forEach(function (pth) {
        g.beginPath();
        pth.forEach(function (x, i) { var X = sx(i / NT * T), Y = sy(x); if (i) g.lineTo(X, Y); else g.moveTo(X, Y); });
        g.stroke();
      });
      g.restore();
      g.strokeStyle = QW.color('muted'); g.lineWidth = 1;
      g.strokeRect(padL, padT, pw, ph);
      g.fillStyle = QW.color('muted'); g.font = '12px ' + getComputedStyle(document.body).fontFamily;
      g.textAlign = 'right'; g.textBaseline = 'middle';
      [-10, -5, 0, 5, 10].forEach(function (x) { g.fillText(String(x), padL - 5, sy(x)); });
      g.textAlign = 'center'; g.textBaseline = 'top';
      [0, 1, 2, 3].forEach(function (t) { g.fillText(String(t), sx(t), padT + ph + 4); });
      g.fillStyle = QW.color('ink');
      g.fillText('t', padL + pw - 8, padT + ph + 4);
      g.textAlign = 'left'; g.textBaseline = 'top'; g.fillText('x', 4, padT);
    }
    if (window.ResizeObserver) new ResizeObserver(draw).observe(cv);
    if (window.MutationObserver) new MutationObserver(draw).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    if (window.matchMedia) { var mq = window.matchMedia('(prefers-color-scheme: dark)'); if (mq.addEventListener) mq.addEventListener('change', draw); }
    var pending = 0;
    function schedule() { if (pending) cancelAnimationFrame(pending); pending = requestAnimationFrame(function () { pending = 0; compute(); }); }
    onInput(['we-bohm-d', 'we-bohm-s', 'we-bohm-n'], function () {
      setText('we-bohm-d-out', fmt(num('we-bohm-d'), 1)); setText('we-bohm-s-out', fmt(num('we-bohm-s'), 2)); setText('we-bohm-n-out', String(Math.round(num('we-bohm-n'))));
      schedule();
    });
    $('we-bohm-one').addEventListener('change', schedule);
    compute();
  })();

  /* ======================================================
     7. Quantum potential vs ħ (Gaussian packet, m = 1)
     ====================================================== */
  (function hj() {
    if (!$('we-hj-h')) return;
    var plot = QW.plot($('we-hj-plot'), { x: [-1, 1], y: [-1, 1], xLabel: 'x', xTicks: 5, yTicks: 4, legend: true, series: [] });
    function update() {
      var hb = num('we-hj-h'), s = num('we-hj-s'), p0 = num('we-hj-p');
      setText('we-hj-h-out', fmt(hb, 2)); setText('we-hj-s-out', fmt(s, 2)); setText('we-hj-p-out', fmt(p0, 1));
      function Q(x) { return hb * hb / 2 * (1 / (2 * s * s) - x * x / (4 * s * s * s * s)); }
      var Q0 = hb * hb / (4 * s * s), K = p0 * p0 / 2, ratio = Q0 / K, lam = 2 * Math.PI * hb / p0;
      function small(v) { return v !== 0 && Math.abs(v) < 0.001 ? v.toExponential(1).replace('e', '×10^') : fmt(v, 3); }
      setText('we-hj-q', small(Q0)); setText('we-hj-k', fmt(K, 3)); setText('we-hj-r', small(ratio));
      setText('we-hj-l', fmt(lam, 2) + ' vs ' + fmt(s, 2));
      var X = 2.5 * s, top = Math.max(Q0, K) * 1.25, bot = Math.min(Q(X), 0) * 1.1 - 0.08 * top;
      plot.set({
        x: [-X, X], y: [bot, top],
        series: [
          { f: function (x) { return Math.exp(-x * x / (2 * s * s)) * top * 0.75; }, color: 'muted', width: 1.4, dash: [4, 4], fill: true, label: 'ρ (shape)' },
          { f: Q, color: 'accent2', width: 2.6, label: 'Q(x)' },
          { f: function () { return K; }, color: 'accent', width: 2.2, label: 'p₀²/2m' }
        ]
      });
      var note = $('we-hj-note');
      if (ratio < 0.02) note.textContent = 'Classical regime: Q is under 2 % of the kinetic energy, because the packet is wider than the wavelength λ. Dropping the ħ² term (Hamilton–Jacobi) is an excellent approximation.';
      else if (ratio < 0.3) note.textContent = 'In between: Q is a noticeable correction. Shrink ħ or widen the packet to approach the classical limit.';
      else note.textContent = 'Quantum regime: Q is comparable to the kinetic energy (λ is not small next to σ). The classical Hamilton–Jacobi equation would be badly wrong here.';
    }
    onInput(['we-hj-h', 'we-hj-s', 'we-hj-p'], update);
    update();
  })();
})();
