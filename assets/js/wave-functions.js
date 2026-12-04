/* ==========================================================
   Quantum Wiki — Wave functions and wave packets (Chapter 1.12)
   Widgets (all in units with ħ = 1, ids start with "wf-"):
     1. Shift = slope            (wf-shift-*)
     2. Momentum eigenfunction?  (wf-eig-*)
     3. Plane wave in a box      (wf-box-*)
     4. Build your own packet    (wf-build-*)
     5. Four bell curves         (wf-normal, static plot)
     6. Gaussian packet explorer (wf-gp-*)
     7. Plane wave in the plane  (wf-pw-*)
   ========================================================== */
(function () {
  'use strict';
  if (!window.QW || !window.QW.plot) return;

  var QW = window.QW;
  var SQPI = Math.sqrt(Math.PI);
  var A0 = Math.pow(Math.PI, -0.25);          // π^(-1/4)

  function $(id) { return document.getElementById(id); }
  function num(id) { return parseFloat($(id).value); }
  function fmt(v, d) { return QW.fmt(v, d); }
  function setText(id, s) { var e = $(id); if (e) e.textContent = s; }
  function onInput(ids, fn) {
    ids.forEach(function (id) { var e = $(id); if (e) e.addEventListener('input', fn); });
  }
  /* A .seg button group: calls fn(value of data-attr) and keeps aria-pressed in sync. */
  function seg(groupId, attr, fn) {
    var g = $(groupId);
    if (!g) return function () { return null; };
    var buttons = Array.prototype.slice.call(g.querySelectorAll('button'));
    function current() {
      for (var i = 0; i < buttons.length; i++) if (buttons[i].getAttribute('aria-pressed') === 'true') return buttons[i].getAttribute(attr);
      return buttons[0].getAttribute(attr);
    }
    buttons.forEach(function (b) {
      b.addEventListener('click', function () {
        buttons.forEach(function (x) { x.setAttribute('aria-pressed', x === b ? 'true' : 'false'); });
        fn(b.getAttribute(attr));
      });
    });
    return current;
  }
  function tex(id, src, display) { var e = $(id); if (e) QW.tex(e, src, display); }

  /* ======================================================
     1. Shift = slope
     ψ(x) = π^(-1/4) e^(-x²/2); exact shift vs first-order guess
     ====================================================== */
  (function shiftWidget() {
    var slider = $('wf-shift-dx');
    if (!slider) return;
    function psi(x) { return A0 * Math.exp(-x * x / 2); }
    function dpsi(x) { return -x * psi(x); }
    function maxGap(dx) {
      var m = 0;
      for (var i = 0; i <= 4000; i++) {
        var x = -9 + 18 * i / 4000;
        var g = Math.abs(psi(x - dx) - (psi(x) - dx * dpsi(x)));
        if (g > m) m = g;
      }
      return m;
    }
    var plot = QW.plot($('wf-shift-plot'), {
      x: [-5, 5], y: [-0.6, 1.5], xLabel: 'x', xTicks: 10, yTicks: 4, legend: true, series: []
    });
    function update() {
      var dx = num('wf-shift-dx');
      setText('wf-shift-dx-out', fmt(dx, 2));
      plot.set({
        series: [
          { f: psi, color: 'muted', width: 1.3, dash: [3, 4], label: 'original' },
          { f: function (x) { return psi(x - dx); }, color: 'accent', width: 2.6, label: 'exact shift' },
          { f: function (x) { return psi(x) - dx * dpsi(x); }, color: 'accent2', width: 2.2, dash: [7, 5], label: 'slope guess' }
        ],
        vlines: dx === 0 ? [] : [{ x: dx, color: 'accent', dash: [2, 4], width: 1 }]
      });
      var gap = maxGap(dx);
      setText('wf-shift-err', fmt(gap, 4));
      if (Math.abs(dx) < 1e-9) {
        setText('wf-shift-ratio', '–');
        setText('wf-shift-note', 'Δx = 0: nothing moves, and the guess is exact. Move the slider.');
        return;
      }
      setText('wf-shift-ratio', fmt(gap / (dx * dx), 3));
      var half = maxGap(dx / 2);
      var note = 'With Δx = ' + fmt(dx, 2) + ' the slope guess is off by at most ' + fmt(gap, 4) +
        '. With half the shift it would be off by ' + fmt(half, 4) + ', about ' + fmt(gap / half, 1) +
        ' times less. The error shrinks like (Δx)², so for a tiny shift only the slope term is left. That term is what defines p.';
      if (Math.abs(dx) > 1.2) note = 'A big shift: the slope guess is now visibly wrong (it even dips below zero). The guess only works for small Δx. ' + note;
      setText('wf-shift-note', note);
    }
    onInput(['wf-shift-dx'], update);
    update();
  })();

  /* ======================================================
     2. Is it a momentum eigenfunction?  (ħ = 1)
     ====================================================== */
  (function eigenWidget() {
    var slider = $('wf-eig-p0');
    if (!slider) return;
    var fn = 'plane', op = 'p';
    var getFn = seg('wf-eig-fn', 'data-fn', function (v) { fn = v; update(); });
    var getOp = seg('wf-eig-op', 'data-op', function (v) { op = v; update(); });
    fn = getFn() || fn; op = getOp() || op;

    var psiPlot = QW.plot($('wf-eig-psi'), { x: [-4, 4], y: [-1.25, 1.25], xLabel: 'x', yTicks: 4, legend: true, series: [] });
    var ratioPlot = QW.plot($('wf-eig-ratio'), { x: [-4, 4], y: [-5, 5], xLabel: 'x', legend: true, series: [] });

    // ψ(x) as [re, im]
    function psi(x, p0) {
      if (fn === 'plane') return [Math.cos(p0 * x), Math.sin(p0 * x)];
      if (fn === 'cos') return [Math.cos(p0 * x), 0];
      var env = Math.exp(-x * x / 2);
      return [env * Math.cos(p0 * x), env * Math.sin(p0 * x)];
    }
    // ratio (operator ψ)/ψ as [re, im]
    function ratio(x, p0) {
      if (op === 'p') {
        if (fn === 'plane') return [p0, 0];
        if (fn === 'cos') return [0, p0 * Math.tan(p0 * x)];      // −i(−p0 sin)/cos = i p0 tan
        return [p0, x];                                            // −i(i p0 − x) = p0 + i x
      }
      if (fn === 'plane' || fn === 'cos') return [p0 * p0, 0];
      return [1 + p0 * p0 - x * x, 2 * p0 * x];                    // −ψ''/ψ for the packet
    }

    function update() {
      var p0 = num('wf-eig-p0');
      setText('wf-eig-p0-out', fmt(p0, 1));
      var P = fmt(p0, 1), P2 = fmt(p0 * p0, 2);

      psiPlot.set({
        series: [
          { f: function (x) { return psi(x, p0)[0]; }, color: 'accent', width: 2.3, label: 'Re ψ' },
          { f: function (x) { return psi(x, p0)[1]; }, color: 'accent2', width: 2, dash: [6, 4], label: 'Im ψ' }
        ]
      });

      // y-range for the ratio plot
      var lo, hi, R = Infinity;
      if (op === 'p') { R = Math.max(4.5, Math.abs(p0) + 1.5); lo = -R; hi = R; }
      else {
        lo = -1; hi = 1;
        for (var i = 0; i <= 200; i++) {
          var x = -4 + 8 * i / 200, r = ratio(x, p0);
          lo = Math.min(lo, r[0], r[1]); hi = Math.max(hi, r[0], r[1]);
        }
        var pad = 0.12 * (hi - lo); lo -= pad; hi += pad;
      }
      function clip(v) { return Math.abs(v) > 1.05 * R ? NaN : v; }
      ratioPlot.set({
        y: [lo, hi],
        series: [
          { f: function (x) { return clip(ratio(x, p0)[0]); }, color: 'accent', width: 2.6, label: 'Re ratio', samples: 600 },
          { f: function (x) { return clip(ratio(x, p0)[1]); }, color: 'accent2', width: 2, dash: [6, 4], label: 'Im ratio', samples: 600 }
        ]
      });

      // formula, verdict, note
      var lhs = op === 'p' ? '\\dfrac{\\boldsymbol p\\,\\psi}{\\psi} = \\dfrac{-i\\,\\psi\'(x)}{\\psi(x)}' : '\\dfrac{\\boldsymbol p^2\\psi}{\\psi} = \\dfrac{-\\psi\'\'(x)}{\\psi(x)}';
      var rhs, eigen, value, note;
      var zero = Math.abs(p0) < 1e-9;
      if (op === 'p') {
        if (fn === 'plane') { rhs = 'p_0 = ' + P; eigen = true; value = P; note = 'A plane wave e<sup>ip₀x</sup> has the same slope-to-height ratio everywhere: a sharp momentum p₀.'; }
        else if (fn === 'cos') {
          rhs = zero ? '0' : 'i\\,p_0\\tan(p_0x)'; eigen = zero; value = '0.0';
          note = zero ? 'With p₀ = 0, cos(0·x) = 1 is a constant, the plane wave with p = 0.'
            : 'cos(p₀x) = ½(e<sup>ip₀x</sup> + e<sup>−ip₀x</sup>) mixes the momenta +p₀ and −p₀, so it has no single momentum. The ratio even blows up where cos(p₀x) = 0.';
        } else {
          rhs = 'p_0 + i\\,x'; eigen = false;
          note = 'The real part of the ratio is p₀ everywhere (the average momentum), but the imaginary part x changes from place to place. A packet is a mixture of many momenta.';
        }
      } else {
        if (fn === 'plane') { rhs = 'p_0^2 = ' + P2; eigen = true; value = P2; note = 'A plane wave is an eigenfunction of every function of p, here p² with eigenvalue p₀².'; }
        else if (fn === 'cos') {
          rhs = 'p_0^2 = ' + P2; eigen = true; value = P2;
          note = zero ? 'With p₀ = 0 the function is the constant 1, an eigenfunction with eigenvalue 0.'
            : 'cos(p₀x) mixes +p₀ and −p₀. Both have the same p² = p₀², so cos(p₀x) IS an eigenfunction of p² (and of the kinetic energy p²/2m), but not of p.';
        } else {
          rhs = '1 + p_0^2 - x^2 + 2i\\,p_0x'; eigen = false;
          note = 'The ratio changes with x, so the packet has no sharp p² either.';
        }
      }
      tex('wf-eig-formula', lhs + ' = ' + rhs, true);
      var v = $('wf-eig-verdict');
      var opName = op === 'p' ? 'p' : 'p²';
      v.textContent = eigen ? '✓ Eigenfunction of ' + opName + ', eigenvalue ' + value + ' (ħ = 1).'
        : '✗ Not an eigenfunction of ' + opName + ': the ratio is not a constant.';
      v.className = 'wf-verdict ' + (eigen ? 'ok' : 'no');
      $('wf-eig-note').innerHTML = note;   // notes are fixed strings written above (they use <sup>)
    }
    onInput(['wf-eig-p0'], update);
    update();
  })();

  /* ======================================================
     3. A plane wave in a growing box (ħ = 1, p = 2)
     slider value v ∈ [0,1] → L = π·16^v  (1 to 16 wavelengths)
     ====================================================== */
  (function boxWidget() {
    var slider = $('wf-box-L');
    if (!slider) return;
    var P = 2;
    var wave = QW.plot($('wf-box-wave'), { x: [-26, 26], y: [-0.62, 0.62], xLabel: 'x', yTicks: 4, series: [] });
    var spike = QW.plot($('wf-box-spike'), { x: [-4, 4], y: [-1.6, 8.6], xLabel: 'q = p′ − p', yTicks: 4, series: [] });
    function kernel(q, L) { return Math.abs(q) < 1e-9 ? L / (2 * Math.PI) : Math.sin(q * L / 2) / (Math.PI * q); }
    function area(L) {
      // ∫ sin(qL/2)/(πq) dq over a wide window (Simpson's rule); the exact value over all q is 1
      var Q = 400, n = 160000, h = 2 * Q / n, s = 0;
      for (var i = 0; i <= n; i++) {
        var q = -Q + i * h, w = (i === 0 || i === n) ? 1 : (i % 2 ? 4 : 2);
        s += w * kernel(q, L);
      }
      return s * h / 3;
    }
    function update() {
      var v = num('wf-box-L');
      var L = Math.PI * Math.pow(16, v);
      setText('wf-box-L-out', fmt(L, 1));
      var a = 1 / Math.sqrt(L), half = L / 2;
      wave.set({
        series: [
          // density 1/L inside the box and 0 outside (0, not NaN, so the shaded fill stays a flat block)
          { f: function (x) { return Math.abs(x) <= half ? 1 / L : 0; }, color: 'diagram', width: 1.6, fill: true, fillAlpha: 0.22, samples: 2000 },
          { f: function (x) { return Math.abs(x) <= half ? a * Math.cos(P * x) : NaN; }, color: 'accent2', width: 2, samples: 1600 }
        ],
        vlines: [{ x: -half, color: 'ink', dash: [], width: 1.6 }, { x: half, color: 'ink', dash: [], width: 1.6 }]
      });
      spike.set({
        series: [{ f: function (q) { return kernel(q, L); }, color: 'accent', width: 2.2, fill: true, fillAlpha: 0.14, samples: 900 }]
      });
      var height = L / (2 * Math.PI), width = 4 * Math.PI / L, ar = area(L);
      setText('wf-box-dens', fmt(1 / L, 3));
      setText('wf-box-peak', fmt(height, 2));
      setText('wf-box-width', fmt(width, 2));
      setText('wf-box-area', fmt(ar, 2));
      setText('wf-box-note', 'The box holds ' + fmt(L / Math.PI, 1) + ' wavelengths. Density 1/L = ' + fmt(1 / L, 3) +
        ', so the total probability is L × 1/L = 1. The spike is L/2π = ' + fmt(height, 2) + ' tall and 4π/L = ' + fmt(width, 2) +
        ' wide (zero to zero), but its area stays 1. As L → ∞ the density goes to 0 and the spike becomes δ(q): ' +
        'that is why plane waves are delta-normalised, not normalised to 1.');
    }
    onInput(['wf-box-L'], update);
    update();
  })();

  /* ======================================================
     4. Build your own wave packet (ħ = 1)
     N plane waves e^{ik_j x}, k_j = k0 + j δk, j = −(N−1)/2 … (N−1)/2
     ====================================================== */
  (function buildWidget() {
    var sN = $('wf-build-n');
    if (!sN) return;
    var mode = 'gauss';
    var getMode = seg('wf-build-w', 'data-w', function (v) { mode = v; update(); });
    mode = getMode() || mode;
    var kPlot = QW.plot($('wf-build-k'), { x: [0, 4], y: [0, 1.15], xLabel: 'k (momentum, ħ = 1)', yTicks: 2, series: [] });
    var xPlot = QW.plot($('wf-build-x'), { x: [-30, 30], y: [-1.1, 1.1], xLabel: 'x', yTicks: 4, legend: true, series: [] });

    function update() {
      var N = Math.round(num('wf-build-n')), dk = num('wf-build-dk'), k0 = num('wf-build-k0');
      setText('wf-build-n-out', String(N));
      setText('wf-build-dk-out', fmt(dk, 2));
      setText('wf-build-k0-out', fmt(k0, 1));
      var ks = [], cs = [], j, m = (N - 1) / 2;
      var sig = N > 1 ? (N - 1) * dk / 6 : 1;   // spread of |c|² for the bell-shaped recipe
      for (j = 0; j < N; j++) {
        var off = (j - m) * dk;
        ks.push(k0 + off);
        cs.push(mode === 'equal' ? 1 : Math.exp(-off * off / (4 * sig * sig)));
      }
      var cmax = Math.max.apply(null, cs), csum = 0, w2 = 0, var2 = 0;
      for (j = 0; j < N; j++) { csum += cs[j]; w2 += cs[j] * cs[j]; var2 += cs[j] * cs[j] * (ks[j] - k0) * (ks[j] - k0); }
      var dp = Math.sqrt(var2 / w2);

      var R = Math.max(1.5, (N - 1) * dk / 2 + 1.2 * dk + 0.3);
      kPlot.set({
        x: [k0 - R, k0 + R],
        bars: ks.map(function (k, i) { return { x: k, y: cs[i] / cmax, w: Math.min(0.7 * dk, R / 12), color: 'diagram' }; }),
        vlines: [{ x: k0, color: 'accent2', dash: [4, 4], width: 1.2 }]
      });

      function psi(x) {
        var re = 0, im = 0;
        for (var i = 0; i < N; i++) { re += cs[i] * Math.cos(ks[i] * x); im += cs[i] * Math.sin(ks[i] * x); }
        return [re / csum, im / csum];
      }
      xPlot.set({
        series: [
          { f: function (x) { var p = psi(x); return p[0] * p[0] + p[1] * p[1]; }, color: 'diagram', width: 1.4, fill: true, fillAlpha: 0.2, label: '|ψ|²', samples: 2400 },
          { f: function (x) { return psi(x)[0]; }, color: 'accent2', width: 1.6, label: 'Re ψ', samples: 2400 }
        ]
      });

      setText('wf-build-dp', N > 1 ? fmt(dp, 2) : '0');
      var period = 2 * Math.PI / dk;
      setText('wf-build-period', N > 1 ? fmt(period, 1) : '–');
      var note;
      if (N === 1) note = 'One plane wave: |ψ|² is the same everywhere, so there is no packet at all (sharp momentum, unknown position). Add more waves.';
      else {
        note = N + ' plane waves with momentum spread Δp = ' + fmt(dp, 2) + '. They line up and add near x = 0 and cancel elsewhere. ';
        note += period < 60 ? 'All of them line up again every 2π/δk = ' + fmt(period, 1) + ', so copies of the packet appear there. Make δk smaller to push them away. '
          : 'The copies sit 2π/δk = ' + fmt(period, 0) + ' away, off this picture. ';
        note += mode === 'equal' ? 'Equal weights give a packet with side ripples; the bell-shaped recipe gives a smooth bump.'
          : 'More spread in momentum (larger N or δk) gives a narrower packet.';
      }
      setText('wf-build-note', note);
    }
    onInput(['wf-build-n', 'wf-build-dk', 'wf-build-k0'], update);
    update();
  })();

  /* ======================================================
     5. The four bell curves from the lecture slide
     ====================================================== */
  (function normalPlot() {
    var c = $('wf-normal');
    if (!c) return;
    function G(mu, s2) { return function (u) { return Math.exp(-(u - mu) * (u - mu) / (2 * s2)) / Math.sqrt(2 * Math.PI * s2); }; }
    QW.plot(c, {
      x: [-5, 5], y: [0, 1], xLabel: 'u', yLabel: 'G(u)', xTicks: 10, yTicks: 5,
      series: [
        { f: G(0, 0.2), color: 'diagram', width: 2.4 },
        { f: G(0, 1), color: 'bad', width: 2.4 },
        { f: G(0, 5), color: 'accent2', width: 2.4, dash: [8, 5] },
        { f: G(-2, 0.5), color: 'ink', width: 2.4 }
      ]
    });
  })();

  /* ======================================================
     6. Gaussian wave-packet explorer (ħ = 1)
     ψ(x) = π^(-1/4) d^(-1/2) exp(ikx − x²/2d² + iβx²)
     ====================================================== */
  (function gaussWidget() {
    var sd = $('wf-gp-d');
    if (!sd) return;
    var xPlot = QW.plot($('wf-gp-x'), { x: [-9, 9], y: [-1.25, 1.5], xLabel: 'x', yTicks: 4, legend: true, series: [] });
    var pPlot = QW.plot($('wf-gp-p'), { x: [-10, 10], y: [0, 1.8], xLabel: 'p', yTicks: 4, legend: true, series: [] });
    var numBox = $('wf-gp-num');

    function psiAt(x, d, k, b) {
      var amp = A0 / Math.sqrt(d) * Math.exp(-x * x / (2 * d * d));
      var ph = k * x + b * x * x;
      return [amp * Math.cos(ph), amp * Math.sin(ph)];
    }

    function numerics(d, k, b, pLo, pHi) {
      // sample ψ(x) on [−7d, 7d]; norm, ⟨p⟩ and Δp from derivatives; ψ̃(p) at a few points by a direct sum
      var n = 6000, X = 7 * d, h = 2 * X / n, i, x, re = [], im = [];
      for (i = 0; i <= n; i++) { x = -X + i * h; var v = psiAt(x, d, k, b); re.push(v[0]); im.push(v[1]); }
      var norm = 0, pm = 0, p2 = 0;
      for (i = 1; i < n; i++) {
        var dre = (re[i + 1] - re[i - 1]) / (2 * h), dim = (im[i + 1] - im[i - 1]) / (2 * h);
        norm += (re[i] * re[i] + im[i] * im[i]) * h;
        // ⟨p⟩ = ∫ ψ*(−i ψ') dx = ∫ (re·dim − im·dre) dx   (real part)
        pm += (re[i] * dim - im[i] * dre) * h;
        p2 += (dre * dre + dim * dim) * h;          // ⟨p²⟩ = ∫ |ψ'|² dx
      }
      var dp = Math.sqrt(Math.max(0, p2 / norm - (pm / norm) * (pm / norm)));
      var pts = [], c = 1 / Math.sqrt(2 * Math.PI);
      for (var j = 0; j <= 50; j++) {
        var p = pLo + (pHi - pLo) * j / 50, sr = 0, si = 0;
        for (i = 0; i <= n; i += 3) {         // every third sample is plenty here
          x = -X + i * h;
          var cs = Math.cos(p * x), sn = Math.sin(p * x);
          // e^{−ipx} ψ = (cos − i sin)(re + i im)
          sr += cs * re[i] + sn * im[i];
          si += cs * im[i] - sn * re[i];
        }
        sr *= c * 3 * h; si *= c * 3 * h;
        var dens = sr * sr + si * si;
        if (dens > 0.004) pts.push({ x: p, y: dens, r: 3.2, color: 'accent2' });
      }
      return { norm: norm, pm: pm / norm, dp: dp, pts: pts };
    }

    function update() {
      var d = num('wf-gp-d'), k = num('wf-gp-k'), b = num('wf-gp-b');
      setText('wf-gp-d-out', fmt(d, 2));
      setText('wf-gp-k-out', fmt(k, 1));
      setText('wf-gp-b-out', fmt(b, 2));
      var dx = d / Math.SQRT2;
      var chirp = Math.sqrt(1 + 4 * b * b * Math.pow(d, 4));
      var dp = chirp / (Math.SQRT2 * d);
      var prod = dx * dp;
      var amp = A0 / Math.sqrt(d);

      xPlot.set({
        series: [
          { f: function (x) { var v = psiAt(x, d, k, b); return v[0] * v[0] + v[1] * v[1]; }, color: 'diagram', width: 1.6, fill: true, fillAlpha: 0.2, label: '|ψ|²', samples: 900 },
          { f: function (x) { return psiAt(x, d, k, b)[0]; }, color: 'accent', width: 2, label: 'Re ψ', samples: 900 },
          { f: function (x) { return psiAt(x, d, k, b)[1]; }, color: 'accent2', width: 1.6, dash: [5, 4], label: 'Im ψ', samples: 900 },
          { f: function (x) { return amp * Math.exp(-x * x / (2 * d * d)); }, color: 'muted', width: 1, dash: [3, 4] },
          { f: function (x) { return -amp * Math.exp(-x * x / (2 * d * d)); }, color: 'muted', width: 1, dash: [3, 4] }
        ],
        vlines: [{ x: -dx, color: 'muted', dash: [4, 4], width: 1.1 }, { x: dx, color: 'muted', dash: [4, 4], width: 1.1 }]
      });

      var sp2 = dp * dp;
      var series = [{ f: function (p) { return Math.exp(-(p - k) * (p - k) / (2 * sp2)) / Math.sqrt(2 * Math.PI * sp2); }, color: 'diagram', width: 2.4, fill: true, fillAlpha: 0.2, label: '|ψ̃(p)|²', samples: 600 }];
      var opts = {
        x: [Math.min(-10, k - 4 * dp), Math.max(10, k + 4 * dp)],   // keep the whole peak in view, even with a strong chirp
        series: series,
        vlines: [{ x: k - dp, color: 'muted', dash: [4, 4], width: 1.1 }, { x: k, color: 'accent2', dash: [2, 3], width: 1.1 }, { x: k + dp, color: 'muted', dash: [4, 4], width: 1.1 }],
        points: []
      };
      if (numBox && numBox.checked) {
        var N = numerics(d, k, b, opts.x[0], opts.x[1]);
        opts.points = N.pts;
        setText('wf-gp-numout', 'Numerical check (sampled ψ, no formulas used): ∫|ψ|²dx = ' + fmt(N.norm, 4) +
          ', ⟨p⟩ = ∫ψ*(−iψ′)dx = ' + fmt(N.pm, 3) + ', Δp from ∫|ψ′|²dx = ' + fmt(N.dp, 3) +
          ' (formula: ' + fmt(dp, 3) + '). The dots are |ψ̃(p)|² from a direct Fourier sum.');
      } else setText('wf-gp-numout', '');
      pPlot.set(opts);

      setText('wf-gp-dx', fmt(dx, 3));
      setText('wf-gp-dp', fmt(dp, 3));
      setText('wf-gp-prod', fmt(prod, 3));
      setText('wf-gp-pm', fmt(k, 2));
      $('wf-gp-bar').style.width = (100 * 0.5 / prod).toFixed(1) + '%';
      var note = $('wf-gp-note');
      if (b === 0) {
        note.className = 'widget-note';
        note.textContent = 'Δx·Δp = ' + fmt(prod, 3) + ' = ħ/2 for every d and k: the Gaussian sits exactly on the floor. ' +
          'Squeeze d and the momentum curve widens; k only moves the momentum peak to ħk (and makes ψ wiggle faster).';
      } else {
        note.className = 'widget-note bad';
        note.textContent = 'With the chirp β = ' + fmt(b, 2) + ': Δx is unchanged, but Δp = √(1+4β²d⁴)/(√2 d) grows, so Δx·Δp = ' +
          fmt(prod, 3) + ' = ' + fmt(prod / 0.5, 2) + ' × ħ/2. Above the floor.';
      }
    }
    onInput(['wf-gp-d', 'wf-gp-k', 'wf-gp-b'], update);
    if (numBox) numBox.addEventListener('change', update);
    function preset(d, k, b) {
      if (d != null) sd.value = d;
      if (k != null) $('wf-gp-k').value = k;
      if (b != null) $('wf-gp-b').value = b;
      update();
    }
    $('wf-gp-narrow').addEventListener('click', function () { preset(0.5, null, null); });
    $('wf-gp-wide').addEventListener('click', function () { preset(2.5, null, null); });
    $('wf-gp-reset').addEventListener('click', function () { if (numBox) numBox.checked = false; preset(1, 3, 0); });
    update();
  })();

  /* ======================================================
     7. A plane wave in the plane: Re ⟨r|p⟩ ∝ cos(p·r − ωt), ω = |p|²/2 (ħ = m = 1)
     ====================================================== */
  (function planeWaveWidget() {
    var canvas = $('wf-pw-canvas');
    if (!canvas) return;
    var playBtn = $('wf-pw-play');
    var t = 0, playing = false, raf = 0, last = 0, visible = true;
    var off = document.createElement('canvas');
    var HALF = 6;   // the picture shows −6 … 6 in the shorter direction

    function rgb(tok) {
      var s = QW.color(tok);
      var m = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(s);
      if (m) return [parseInt(m[1], 16), parseInt(m[2], 16), parseInt(m[3], 16)];
      m = /^#([0-9a-f])([0-9a-f])([0-9a-f])$/i.exec(s);
      if (m) return [parseInt(m[1] + m[1], 16), parseInt(m[2] + m[2], 16), parseInt(m[3] + m[3], 16)];
      m = /rgba?\(([\d.]+)[ ,]+([\d.]+)[ ,]+([\d.]+)/.exec(s);
      if (m) return [+m[1], +m[2], +m[3]];
      return [128, 128, 128];
    }

    function draw() {
      var w = canvas.clientWidth, h = canvas.clientHeight;
      if (!w || !h) return;
      var dpr = window.devicePixelRatio || 1;
      if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
        canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
      }
      var g = canvas.getContext('2d');
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      var th = num('wf-pw-th') * Math.PI / 180, P = num('wf-pw-p');
      var px = P * Math.cos(th), py = P * Math.sin(th), om = P * P / 2;
      var scale = Math.min(w, h) / (2 * HALF);     // pixels per unit
      var cx = w / 2, cy = h / 2;

      // colour field on a half-resolution buffer
      var bw = Math.ceil(w / 2), bh = Math.ceil(h / 2);
      off.width = bw; off.height = bh;
      var og = off.getContext('2d'), img = og.createImageData(bw, bh), D = img.data;
      var bg = rgb('paper'), c1 = rgb('accent'), c2 = rgb('accent2');
      for (var j = 0; j < bh; j++) {
        var y = (cy - (j + 0.5) * 2) / scale;
        for (var i = 0; i < bw; i++) {
          var x = ((i + 0.5) * 2 - cx) / scale;
          var v = Math.cos(px * x + py * y - om * t);
          var c = v >= 0 ? c1 : c2, a = 0.62 * Math.abs(v);
          var o = 4 * (j * bw + i);
          D[o] = bg[0] + (c[0] - bg[0]) * a;
          D[o + 1] = bg[1] + (c[1] - bg[1]) * a;
          D[o + 2] = bg[2] + (c[2] - bg[2]) * a;
          D[o + 3] = 255;
        }
      }
      og.putImageData(img, 0, 0);
      g.imageSmoothingEnabled = true;
      g.drawImage(off, 0, 0, bw, bh, 0, 0, bw * 2, bh * 2);

      // crests: p·r − ωt = 2πn  → lines perpendicular to p
      var ux = Math.cos(th), uy = Math.sin(th);          // unit vector along p
      var diag = Math.sqrt(w * w + h * h) / scale;
      g.strokeStyle = QW.color('ink'); g.globalAlpha = 0.45; g.lineWidth = 1;
      var nMax = Math.ceil((diag * P + Math.abs(om * t)) / (2 * Math.PI)) + 1;
      for (var n = -nMax; n <= nMax; n++) {
        var s = (2 * Math.PI * n + om * t) / P;          // distance from origin along p
        if (Math.abs(s) > diag) continue;
        var ax = s * ux, ay = s * uy;
        g.beginPath();
        g.moveTo(cx + (ax - uy * diag) * scale, cy - (ay + ux * diag) * scale);
        g.lineTo(cx + (ax + uy * diag) * scale, cy - (ay - ux * diag) * scale);
        g.stroke();
      }
      g.globalAlpha = 1;

      // axes
      g.strokeStyle = QW.color('muted'); g.lineWidth = 1;
      g.beginPath(); g.moveTo(0, cy); g.lineTo(w, cy); g.moveTo(cx, 0); g.lineTo(cx, h); g.stroke();
      var font = getComputedStyle(document.body).fontFamily;
      g.font = '13px ' + font; g.fillStyle = QW.color('ink');
      g.textAlign = 'right'; g.textBaseline = 'bottom'; g.fillText('x', w - 6, cy - 4);
      g.textAlign = 'left'; g.textBaseline = 'top'; g.fillText('y', cx + 6, 4);

      // momentum arrow
      var L = Math.min(2.2 + 0.6 * P, 4.6) * scale;
      var tx = cx + ux * L, ty = cy - uy * L;
      g.strokeStyle = QW.color('ink'); g.fillStyle = QW.color('ink'); g.lineWidth = 3;
      g.beginPath(); g.moveTo(cx, cy); g.lineTo(tx, ty); g.stroke();
      var ah = 11, aw = 6;
      g.beginPath();
      g.moveTo(tx + ux * 2, ty - uy * 2);
      g.lineTo(tx - ux * ah - uy * aw, ty + uy * ah - ux * aw);
      g.lineTo(tx - ux * ah + uy * aw, ty + uy * ah + ux * aw);
      g.closePath(); g.fill();
      g.font = 'bold 15px ' + font; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText('p', tx + ux * 14 - uy * 12, ty - uy * 14 - ux * 12);

      // scale bar of one wavelength
      var lam = 2 * Math.PI / P;
      var bx = 12, by = h - 14, blen = lam * scale;
      g.fillStyle = QW.color('paper'); g.globalAlpha = 0.85;
      g.fillRect(bx - 6, by - 22, Math.max(blen, 70) + 12, 30);
      g.globalAlpha = 1;
      g.strokeStyle = QW.color('ink'); g.lineWidth = 2;
      g.beginPath(); g.moveTo(bx, by); g.lineTo(bx + blen, by); g.moveTo(bx, by - 5); g.lineTo(bx, by + 5); g.moveTo(bx + blen, by - 5); g.lineTo(bx + blen, by + 5); g.stroke();
      g.font = '12px ' + font; g.fillStyle = QW.color('ink'); g.textAlign = 'left'; g.textBaseline = 'bottom';
      g.fillText('λ = ' + fmt(lam, 2), bx, by - 6);
    }

    function clean(v) { return Math.abs(v) < 0.005 ? 0 : v; }   // avoid showing −0.00
    function update() {
      var th = num('wf-pw-th'), P = num('wf-pw-p');
      setText('wf-pw-th-out', Math.round(th) + '°');
      setText('wf-pw-p-out', fmt(P, 1));
      setText('wf-pw-px', fmt(clean(P * Math.cos(th * Math.PI / 180)), 2));
      setText('wf-pw-py', fmt(clean(P * Math.sin(th * Math.PI / 180)), 2));
      setText('wf-pw-lam', fmt(2 * Math.PI / P, 2));
      draw();
    }

    function frame(now) {
      raf = 0;
      if (!playing || !visible) return;
      if (last) t += Math.min(0.05, (now - last) / 1000) * 1.0;
      last = now;
      draw();
      raf = requestAnimationFrame(frame);
    }
    function start() { if (!raf && playing && visible) { last = 0; raf = requestAnimationFrame(frame); } }
    function stop() { if (raf) cancelAnimationFrame(raf); raf = 0; }
    playBtn.addEventListener('click', function () {
      playing = !playing;
      playBtn.setAttribute('aria-pressed', playing ? 'true' : 'false');
      playBtn.textContent = playing ? '❚❚ Pause' : '▶ Let time run';
      if (playing) start(); else stop();
    });
    if (window.IntersectionObserver) {
      new IntersectionObserver(function (es) {
        visible = es[0].isIntersecting;
        if (visible) start(); else stop();
      }).observe(canvas);
    }
    onInput(['wf-pw-th', 'wf-pw-p'], update);
    if (window.ResizeObserver) new ResizeObserver(draw).observe(canvas);
    if (window.MutationObserver) new MutationObserver(draw).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    if (window.matchMedia) {
      var mq = window.matchMedia('(prefers-color-scheme: dark)');
      if (mq.addEventListener) mq.addEventListener('change', draw);
    }
    update();
  })();
})();
