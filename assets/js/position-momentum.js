/* ==========================================================
   Quantum Wiki · Position, momentum and translation (Chapter 1.11)
   Widgets:
     pm-pw    Can you normalise it? (plane wave vs wave packet)
     pm-dl    Squeeze the spike (nascent Dirac delta, sifting)
     pm-det   A detector with a window (finite-resolution detector)
     pm-cp    Many small steps make an exponential ((1 - iθ/N)^N)
     pm-tr    Translate a wave packet (phases of momentum components)
     pm-cards Guess the commutator (flip cards)
   Units: hbar = 1 wherever numbers are shown.
   ========================================================== */
(function () {
  'use strict';

  var QW = window.QW || {};
  var SQ2 = Math.SQRT2, SQPI = Math.sqrt(Math.PI), TAU = 2 * Math.PI;
  var RHO0 = 1 / Math.sqrt(TAU); // peak of a standard normal density

  function $(id) { return document.getElementById(id); }
  function fmt(v, d) { return QW.fmt ? QW.fmt(v, d) : v.toFixed(d); }
  function sgn(v, d) { var s = fmt(v, d); return (v >= 0 && s.charAt(0) !== '-' ? '+' : '') + s.replace('-', '−'); }
  function minus(s) { return String(s).replace(/-/g, '−'); }
  function tex(el, src) { if (el && QW.tex) QW.tex(el, src, false); }

  // erf: Abramowitz & Stegun 7.1.26 (error < 1.5e-7)
  function erf(x) {
    var s = x < 0 ? -1 : 1; x = Math.abs(x);
    var t = 1 / (1 + 0.3275911 * x);
    var y = 1 - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-x * x);
    return s * y;
  }
  function gauss(x, mu, s) { var z = (x - mu) / s; return Math.exp(-0.5 * z * z) / (s * Math.sqrt(TAU)); }
  function Phi(x, mu, s) { return 0.5 * (1 + erf((x - mu) / (s * SQ2))); }
  function randn() {
    var u = 0, v = 0;
    while (u === 0) u = Math.random();
    while (v === 0) v = Math.random();
    return Math.sqrt(-2 * Math.log(u)) * Math.cos(TAU * v);
  }
  // Simpson rule on [a, b] with n (even) intervals
  function simpson(f, a, b, n) {
    n = n || 400; if (n % 2) n++;
    var h = (b - a) / n, s = f(a) + f(b);
    for (var i = 1; i < n; i++) s += (i % 2 ? 4 : 2) * f(a + i * h);
    return s * h / 3;
  }

  function segGroup(id, attr, onPick) {
    var box = $(id);
    if (!box) return function () { return null; };
    var btns = Array.prototype.slice.call(box.querySelectorAll('button'));
    btns.forEach(function (b) {
      b.addEventListener('click', function () {
        btns.forEach(function (o) { o.setAttribute('aria-pressed', o === b ? 'true' : 'false'); });
        onPick(b.getAttribute(attr));
      });
    });
    return function () {
      for (var i = 0; i < btns.length; i++) if (btns[i].getAttribute('aria-pressed') === 'true') return btns[i].getAttribute(attr);
      return btns.length ? btns[0].getAttribute(attr) : null;
    };
  }
  function slider(id, digits, onChange) {
    var el = $(id), out = $(id + '-out');
    if (!el) return function () { return 0; };
    function show() { if (out) out.textContent = minus(Number(el.value).toFixed(digits)); }
    el.addEventListener('input', function () { show(); onChange(); });
    show();
    return function () { return Number(el.value); };
  }
  function onThemeChange(fn) {
    if (window.MutationObserver) new MutationObserver(fn).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    if (window.matchMedia) {
      var mq = window.matchMedia('(prefers-color-scheme: dark)');
      if (mq.addEventListener) mq.addEventListener('change', fn);
    }
  }

  /* ------------------------------------------------------------
     1. Can you normalise it?  |C|^2 = 1/sqrt(2 pi) for both waves.
        plane:  psi = C e^{i lam x}            -> area(-L..L) = 2 L |C|^2
        packet: psi = C e^{-x^2/4} e^{i lam x} -> area = erf(L / sqrt 2)
     ------------------------------------------------------------ */
  function initPlaneWave() {
    var cv = $('pm-pw-plot');
    if (!cv || !QW.plot) return;
    var kind = 'plane';
    var getKind = segGroup('pm-pw-kind', 'data-kind', function (k) { kind = k; draw(); });
    kind = getKind() || 'plane';
    var getL = slider('pm-pw-L', 1, draw);
    var getK = slider('pm-pw-k', 1, draw);
    var amp = Math.sqrt(RHO0);
    var plot = QW.plot(cv, { x: [-13, 13], y: [-0.72, 0.78], xLabel: 'x', yTicks: 4, legend: true, series: [] });

    function dens(x) { return kind === 'plane' ? RHO0 : RHO0 * Math.exp(-x * x / 2); }
    function area(L) { return kind === 'plane' ? 2 * L * RHO0 : erf(L / SQ2); }

    function draw() {
      var L = getL(), lam = getK();
      var win = [];
      for (var i = 0; i <= 240; i++) { var x = -L + 2 * L * i / 240; win.push([x, dens(x)]); }
      plot.set({
        series: [
          { data: win, color: 'accent', width: 0.01, fill: true, fillAlpha: 0.32 },
          { f: function (x) { return amp * Math.sqrt(dens(x) / RHO0) * Math.cos(lam * x); }, color: 'accent2', width: 1.5, samples: 900, label: 'Re ψ' },
          { f: dens, color: 'accent', width: 2.4, samples: 500, label: '|ψ|²' }
        ],
        vlines: [{ x: -L, color: 'accent', dash: [4, 3] }, { x: L, color: 'accent', dash: [4, 3] }]
      });
      var a = area(L), far = area(1000 * L);
      $('pm-pw-area').textContent = fmt(a, 3);
      var bar = $('pm-pw-bar');
      bar.style.width = (Math.min(a, 1) * 100).toFixed(1) + '%';
      bar.style.background = a > 1.0005 ? 'var(--bad)' : '';
      $('pm-pw-far').textContent = kind === 'plane'
        ? fmt(far, 1) + '  (and still growing)'
        : fmt(far, 3) + '  (stuck at 1)';
      var note = $('pm-pw-note');
      if (kind === 'plane') {
        note.className = 'widget-note bad';
        note.textContent = 'The area is 2L|C|² = ' + fmt(a, 3) + '. It grows in step with L and never stops, so no choice of C can make the total equal to 1. The plane wave cannot be normalised: it is not a state in the Hilbert space.';
      } else {
        note.className = 'widget-note';
        note.textContent = 'The area levels off at 1 (now ' + fmt(a, 3) + '). This wave dies away far from the middle, so it can be normalised: it is a real physical state.';
      }
    }
    draw();
  }

  /* ------------------------------------------------------------
     2. Squeeze the spike: delta_eps(x) = exp(-x^2/eps^2) / (eps sqrt pi)
     ------------------------------------------------------------ */
  function initDelta() {
    var cv = $('pm-dl-plot');
    if (!cv || !QW.plot) return;
    var getE = slider('pm-dl-eps', 2, draw);
    var getX = slider('pm-dl-x0', 1, draw);
    var YMAX = 3.4;
    function f(x) { return 1 + 0.6 * Math.sin(2 * x) + 0.1 * x * x; }
    function dEps(x, x0, e) { var z = (x - x0) / e; return Math.exp(-z * z) / (e * SQPI); }
    var plot = QW.plot(cv, { x: [-4, 4], y: [0, YMAX], xLabel: 'x', yTicks: 4, legend: true, series: [] });

    function draw() {
      var e = getE(), x0 = getX();
      // dense sampling near the spike so it is drawn smoothly even when very narrow
      var xs = [], i;
      for (i = 0; i <= 500; i++) xs.push(-4 + 8 * i / 500);
      for (i = 0; i <= 240; i++) xs.push(x0 - 5 * e + 10 * e * i / 240);
      xs.sort(function (a, b) { return a - b; });
      var spike = xs.filter(function (x) { return x >= -4 && x <= 4; }).map(function (x) { return [x, dEps(x, x0, e)]; });
      var peak = 1 / (e * SQPI);
      var lx0 = Math.min(x0, 1.2); // keep the label inside the plot
      var pts = peak > YMAX ? [{ x: lx0, y: YMAX * 0.97, r: 0.01, color: 'accent', label: (lx0 === x0 ? '↑ ' : '') + 'peak ' + fmt(peak, 2) }] : [];
      plot.set({
        series: [
          { data: spike, color: 'accent', width: 2.2, fill: true, fillAlpha: 0.2, label: 'δε(x − x₀)' },
          { f: f, color: 'accent2', width: 2, label: 'f(x)' }
        ],
        vlines: [{ x: x0, color: 'muted', dash: [3, 4] }],
        points: pts
      });
      var a = x0 - 9 * e, b = x0 + 9 * e;
      var area = simpson(function (x) { return dEps(x, x0, e); }, a, b, 600);
      var integ = simpson(function (x) { return f(x) * dEps(x, x0, e); }, a, b, 600);
      var fx = f(x0);
      $('pm-dl-area').textContent = fmt(area, 3);
      $('pm-dl-peak').textContent = fmt(peak, peak < 10 ? 3 : 2);
      $('pm-dl-int').textContent = fmt(integ, 3);
      $('pm-dl-f').textContent = fmt(fx, 3);
      var gap = integ - fx, note = $('pm-dl-note');
      if (Math.abs(gap) < 0.005) {
        note.textContent = 'The spike is now so narrow that the integral simply picks out f(x₀): ∫ f δε dx = ' + fmt(integ, 3) + ' ≈ f(x₀). This is the sifting property. The area under the spike is still exactly 1.';
      } else {
        note.textContent = 'The spike still averages f over a width of about ε, so the integral is off by ' + minus(fmt(gap, 3)) + '. Make ε smaller: the spike gets taller and thinner, but its area stays 1.';
      }
    }
    draw();
  }

  /* ------------------------------------------------------------
     3. Detector with a finite window (x - Δ/2, x + Δ/2)
        |psi|^2 is a sum of normal densities (exact areas with erf).
     ------------------------------------------------------------ */
  function initDetector() {
    var cv = $('pm-det-plot');
    if (!cv || !QW.plot) return;
    var SHAPES = {
      one: [{ w: 1, mu: 0, s: 1 }],
      two: [{ w: 0.5, mu: -2.2, s: 0.6 }, { w: 0.5, mu: 2, s: 0.75 }],
      wide: [{ w: 1, mu: 0, s: 2.4 }]
    };
    var shape = 'one', result = null; // result: {type:'once', click, P} or {type:'many', clicks, bins}
    var getShape = segGroup('pm-det-shape', 'data-shape', function (s) { shape = s; result = null; draw(); });
    shape = getShape() || 'one';
    var getX = slider('pm-det-x', 2, function () { result = null; draw(); });
    var getW = slider('pm-det-w', 2, function () { result = null; draw(); });
    var YMAX = 0.62;
    var plot = QW.plot(cv, { x: [-6.5, 6.5], y: [0, YMAX], xLabel: 'x', yTicks: 3, legend: false, series: [] });

    function rho(x) { return SHAPES[shape].reduce(function (s, c) { return s + c.w * gauss(x, c.mu, c.s); }, 0); }
    function cdf(x) { return SHAPES[shape].reduce(function (s, c) { return s + c.w * Phi(x, c.mu, c.s); }, 0); }
    function prob(a, b) { return cdf(b) - cdf(a); }
    function sample() {
      var comps = SHAPES[shape], r = Math.random(), acc = 0;
      for (var i = 0; i < comps.length; i++) { acc += comps[i].w; if (r <= acc || i === comps.length - 1) return comps[i].mu + comps[i].s * randn(); }
      return 0;
    }

    function draw() {
      var x = getX(), D = getW(), a = x - D / 2, b = x + D / 2;
      var P = prob(a, b), approx = D * rho(x);
      var win = [], i;
      for (i = 0; i <= 160; i++) { var t = a + D * i / 160; win.push([t, rho(t)]); }
      var series = [
        { f: rho, color: 'accent', width: 2.4, fill: true, fillAlpha: 0.08 },
        { data: win, color: 'accent', width: 0.01, fill: true, fillAlpha: 0.42 }
      ];
      var bars = [], points = [];
      if (result && result.type === 'many') {
        result.bins.forEach(function (n, k) {
          if (!n) return;
          bars.push({ x: x + (k - result.k0) * D, y: n / (result.N * D), w: D * 0.92, color: 'muted', alpha: 0.38 });
        });
      }
      if (result && result.type === 'once' && result.click) {
        var col = [[a, 0]], top = 0;
        for (i = 0; i <= 160; i++) { var u = a + D * i / 160, v = rho(u) / P; col.push([u, v]); top = Math.max(top, v); }
        col.push([b, 0]);
        series.push({ data: col, color: 'accent2', width: 2.4, fill: true, fillAlpha: 0.22 });
        if (top > YMAX) { var lxb = Math.min(b, 3.2); points.push({ x: lxb, y: YMAX * 0.93, r: 0.01, label: (lxb === b ? '↑ ' : '') + 'height ' + fmt(top, 1) }); }
      }
      plot.set({
        series: series, bars: bars, points: points,
        vlines: [{ x: a, color: 'accent', dash: [3, 3] }, { x: b, color: 'accent', dash: [3, 3] }]
      });

      $('pm-det-p').textContent = fmt(P, 3);
      $('pm-det-approx').textContent = fmt(approx, 3);
      $('pm-det-err').textContent = minus(sgn(approx - P, 3));

      // tile the whole line with windows of width D, aligned with this one
      var kmin = Math.floor((-40 - x) / D), kmax = Math.ceil((40 - x) / D), sumP = 0, sumA = 0;
      for (var k = kmin; k <= kmax; k++) { var c = x + k * D; sumP += prob(c - D / 2, c + D / 2); sumA += D * rho(c); }
      $('pm-det-tile').textContent = fmt(sumP, 3);
      $('pm-det-tile2').textContent = fmt(sumA, 3);

      var rel = P > 1e-9 ? Math.abs(approx - P) / P : 0;
      var note = $('pm-det-note');
      note.className = 'widget-note';
      if (!result) {
        if (P < 0.001) note.textContent = 'Almost no part of the state lies in this window, so the detector will (almost) never click. Move it to where |ψ|² is large.';
        else if (rel < 0.02) note.textContent = 'The window is narrow compared with the bumps of |ψ|², so width × height is a good estimate of the area (off by ' + (rel * 100).toFixed(1) + '%). Press “Measure once”.';
        else { note.className = 'widget-note bad'; note.textContent = 'The window is too wide for width × height: it is off by ' + (rel * 100).toFixed(0) + '%. |ψ|² changes inside the window, so you need the full integral. Press “Measure once”.'; }
      } else if (result.type === 'once') {
        note.textContent = result.click
          ? 'Click! (The chance was ' + (P * 100).toFixed(1) + '%.) The state collapses onto the part of ψ inside the window, renormalised: the orange curve. Its area is 1 again, so it is roughly 1/Δ = ' + fmt(1 / D, 1) + ' tall (exactly so if |ψ|² is flat inside the window).'
          : 'No click this time (the chance was ' + (P * 100).toFixed(1) + '%). Not clicking is also a result: the part of ψ inside the window is removed and the rest is renormalised. Try again with a fresh copy, or move the window to where |ψ|² is large.';
      } else {
        note.textContent = result.N + ' copies: ' + result.clicks + ' clicks (' + (100 * result.clicks / result.N).toFixed(1) + '%). The prediction is P = ' + (P * 100).toFixed(1) + '%. The grey bars show what a whole row of such detectors would count: they follow |ψ(x)|².';
      }
    }

    $('pm-det-measure').addEventListener('click', function () {
      var x = getX(), D = getW();
      var s = sample();
      result = { type: 'once', click: Math.abs(s - x) < D / 2 };
      draw();
    });
    $('pm-det-many').addEventListener('click', function () {
      var x = getX(), D = getW(), N = 1000;
      var kmin = Math.floor((-6.5 - x) / D) - 1, kmax = Math.ceil((6.5 - x) / D) + 1;
      var bins = new Array(kmax - kmin + 1).fill(0), clicks = 0;
      for (var i = 0; i < N; i++) {
        var s = sample(), k = Math.round((s - x) / D);
        if (k === 0) clicks++;
        if (k >= kmin && k <= kmax) bins[k - kmin]++;
      }
      result = { type: 'many', N: N, clicks: clicks, bins: bins, k0: -kmin };
      draw();
    });
    $('pm-det-reset').addEventListener('click', function () {
      result = null;
      var xs = $('pm-det-x'), ws = $('pm-det-w');
      xs.value = 0.5; ws.value = 0.5;
      $('pm-det-x-out').textContent = '0.50'; $('pm-det-w-out').textContent = '0.50';
      draw();
    });
    draw();
  }

  /* ------------------------------------------------------------
     4. Many small steps: partial products of (1 - i θ/N)
     ------------------------------------------------------------ */
  function initCompound() {
    var cv = $('pm-cp-canvas');
    if (!cv) return;
    var getN = slider('pm-cp-n', 0, draw);
    var getT = slider('pm-cp-th', 2, draw);
    function col(n) { return QW.color ? QW.color(n) : '#888'; }

    function path(N, th) {
      var re = 1, im = 0, pts = [[1, 0]], a = 1, b = -th / N;
      for (var k = 0; k < N; k++) { var r2 = re * a - im * b, i2 = re * b + im * a; re = r2; im = i2; pts.push([re, im]); }
      return pts;
    }

    function draw() {
      var N = Math.round(getN()), th = getT();
      var pts = path(N, th), end = pts[pts.length - 1];
      var mod = Math.pow(1 + th * th / (N * N), N / 2);
      var arg = -N * Math.atan(th / N);
      var ex = [Math.cos(th), -Math.sin(th)];
      var gap = Math.hypot(end[0] - ex[0], end[1] - ex[1]);
      $('pm-cp-mod').textContent = fmt(mod, 3);
      $('pm-cp-arg').textContent = minus(fmt(arg, 3));
      $('pm-cp-target').textContent = minus(fmt(-th, 3));
      $('pm-cp-gap').textContent = fmt(gap, 3);
      var note = $('pm-cp-note');
      if (th < 0.005) note.textContent = 'θ = 0 means no move at all: every factor is exactly 1.';
      else if (gap < 0.05) note.textContent = 'With N = ' + N + ' steps the product is within ' + fmt(gap, 3) + ' of e^(−iθ). As N → ∞ it lands exactly on the unit circle: the limit is the exponential, and it is unitary (length 1).';
      else if (N >= 200) note.textContent = 'Even with N = 200 steps the end point is still ' + fmt(gap, 3) + ' away from e^(−iθ) for such a large θ, and its length is ' + fmt(mod, 3) + '. Only in the limit N → ∞ does it land exactly on the unit circle.';
      else note.textContent = 'Each factor 1 − iθ/N has length a little more than 1, so the path spirals outwards and ends at length ' + fmt(mod, 3) + ', not 1. Increase N: the path hugs the circle and the end point moves to e^(−iθ).';

      // ---- canvas ----
      var w = cv.clientWidth, h = cv.clientHeight;
      if (!w || !h) return;
      var dpr = window.devicePixelRatio || 1;
      if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); }
      var g = cv.getContext('2d');
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      g.clearRect(0, 0, w, h);
      var maxR = 1;
      pts.forEach(function (p) { maxR = Math.max(maxR, Math.hypot(p[0], p[1])); });
      var R = Math.max(1.3, maxR * 1.08), scale = (Math.min(w, h) / 2 - 14) / R;
      var cx = w / 2, cy = h / 2;
      function X(re) { return cx + re * scale; }
      function Y(im) { return cy - im * scale; }
      var font = getComputedStyle(document.body).fontFamily;
      g.font = '12px ' + font;
      // axes
      g.strokeStyle = col('line'); g.lineWidth = 1;
      g.beginPath(); g.moveTo(6, cy); g.lineTo(w - 6, cy); g.moveTo(cx, 6); g.lineTo(cx, h - 6); g.stroke();
      g.fillStyle = col('muted'); g.textBaseline = 'bottom'; g.textAlign = 'right';
      g.fillText('Re', w - 8, cy - 3); g.textAlign = 'left'; g.textBaseline = 'top'; g.fillText('Im', cx + 5, 6);
      // unit circle
      g.strokeStyle = col('muted'); g.lineWidth = 1.2; g.setLineDash([4, 4]);
      g.beginPath(); g.arc(cx, cy, scale, 0, TAU); g.stroke(); g.setLineDash([]);
      // exact path e^{-i θ t}
      g.strokeStyle = col('accent2'); g.lineWidth = 2.2; g.globalAlpha = 0.55;
      g.beginPath();
      for (var j = 0; j <= 120; j++) { var t = th * j / 120, px = X(Math.cos(t)), py = Y(-Math.sin(t)); if (j) g.lineTo(px, py); else g.moveTo(px, py); }
      g.stroke(); g.globalAlpha = 1;
      // partial products
      g.strokeStyle = col('accent'); g.lineWidth = 2; g.lineJoin = 'round';
      g.beginPath();
      pts.forEach(function (p, k) { if (k) g.lineTo(X(p[0]), Y(p[1])); else g.moveTo(X(p[0]), Y(p[1])); });
      g.stroke();
      g.fillStyle = col('accent');
      var r = N > 30 ? 1.8 : 3;
      pts.forEach(function (p) { g.beginPath(); g.arc(X(p[0]), Y(p[1]), r, 0, TAU); g.fill(); });
      g.beginPath(); g.arc(X(end[0]), Y(end[1]), 5.5, 0, TAU); g.fill();
      // exact point
      g.strokeStyle = col('accent2'); g.fillStyle = col('accent2'); g.lineWidth = 2.5;
      g.beginPath(); g.arc(X(ex[0]), Y(ex[1]), 6.5, 0, TAU); g.stroke();
      // start point
      g.fillStyle = col('ink');
      g.beginPath(); g.arc(X(1), Y(0), 3.5, 0, TAU); g.fill();
      g.textAlign = 'left'; g.textBaseline = 'top'; g.fillText('1', X(1) + 5, Y(0) + 3);
      g.fillStyle = col('accent2'); g.textBaseline = 'middle';
      var lx = X(ex[0]) + (ex[0] >= 0 ? 10 : -10), ly = Y(ex[1]) + (ex[1] >= 0 ? -10 : 10);
      g.textAlign = ex[0] >= 0 ? 'left' : 'right';
      g.fillText('e^(−iθ)', lx, ly);
    }
    if (window.ResizeObserver) new ResizeObserver(draw).observe(cv);
    onThemeChange(draw);
    draw();
  }

  /* ------------------------------------------------------------
     5. Translate a wave packet. hbar = 1, so p = k.
        psi(x) = (2 pi s^2)^(-1/4) exp(-x^2/(4 s^2)) exp(i p0 x)
        phi(p) = (2 s^2/pi)^(1/4) exp(-s^2 (p-p0)^2),  psi = (2pi)^(-1/2) ∫ phi(p) e^{ipx} dp
     ------------------------------------------------------------ */
  function initTranslate() {
    var cv = $('pm-tr-plot');
    if (!cv || !QW.plot) return;
    var S = 0.7, A = Math.pow(TAU * S * S, -0.25), B = Math.pow(2 * S * S / Math.PI, 0.25), AMP_PLANE = 0.6;
    var SIGP = 1 / (2 * S);
    var kind = 'packet';
    var getKind = segGroup('pm-tr-kind', 'data-kind', function (k) { kind = k; labels(); draw(); });
    kind = getKind() || 'packet';
    var getDx = slider('pm-tr-dx', 2, draw);
    var getP = slider('pm-tr-k', 1, draw);
    var plot = QW.plot(cv, { x: [-8, 8], y: [-0.85, 0.85], xLabel: 'x', yTicks: 4, legend: true, series: [] });
    var svg = $('pm-tr-dials');
    var NS = 'http://www.w3.org/2000/svg';

    function reShift(x, dx, p0) {
      var u = x - dx;
      return kind === 'packet' ? A * Math.exp(-u * u / (4 * S * S)) * Math.cos(p0 * u) : AMP_PLANE * Math.cos(p0 * u);
    }
    // Re of the sum over momentum components, each multiplied by e^{-i p dx}
    function reFromMomenta(x, dx, p0) {
      if (kind !== 'packet') {
        var ph = -p0 * dx; // e^{-i p0 dx} times e^{i p0 x}
        return AMP_PLANE * Math.cos(p0 * x + ph);
      }
      var M = 160, Q = 5.5 / S, dq = 2 * Q / M, s = 0;
      for (var k = 0; k <= M; k++) {
        var q = -Q + k * dq, p = p0 + q, wgt = (k === 0 || k === M) ? 0.5 : 1;
        s += wgt * B * Math.exp(-S * S * q * q) * Math.cos(p * x - p * dx);
      }
      return s * dq / Math.sqrt(TAU);
    }

    function setLabel(id, words, src) {
      var el = $(id); if (!el) return;
      el.textContent = words ? words + ' ' : '';
      if (src) { var sp = document.createElement('span'); el.appendChild(sp); tex(sp, src); }
    }
    function labels() {
      if (kind === 'packet') {
        setLabel('pm-tr-l1', 'Centre', '\\langle x\\rangle');
        setLabel('pm-tr-l2', 'Norm', '\\int|\\psi|^2\\mathrm{d}x');
        setLabel('pm-tr-l3', 'Line vs dots', '');
      } else {
        setLabel('pm-tr-l1', 'Phase', '-p_0\\Delta x');
        setLabel('pm-tr-l2', 'Real part of', 'e^{-ip_0\\Delta x}');
        setLabel('pm-tr-l3', 'Imag. part of', 'e^{-ip_0\\Delta x}');
      }
    }
    function wrap(phi) { var r = ((phi + Math.PI) % TAU + TAU) % TAU - Math.PI; return r; }

    function dials(dx, p0) {
      while (svg.firstChild) svg.removeChild(svg.firstChild);
      for (var j = -2; j <= 2; j++) {
        var p = p0 + j * SIGP;
        var len = kind === 'packet' ? Math.exp(-S * S * (p - p0) * (p - p0)) : (j === 0 ? 1 : 0);
        var ang = -p * dx, cx = 50 + (j + 2) * 100, cy = 48, R = 34;
        var c = document.createElementNS(NS, 'circle');
        c.setAttribute('cx', cx); c.setAttribute('cy', cy); c.setAttribute('r', R);
        c.setAttribute('fill', 'none'); c.setAttribute('stroke', 'var(--line)'); c.setAttribute('stroke-width', '1.5');
        svg.appendChild(c);
        var ax = document.createElementNS(NS, 'line');
        ax.setAttribute('x1', cx - R); ax.setAttribute('x2', cx + R); ax.setAttribute('y1', cy); ax.setAttribute('y2', cy);
        ax.setAttribute('stroke', 'var(--line)'); ax.setAttribute('stroke-width', '1');
        svg.appendChild(ax);
        if (len > 0.001) {
          var L = R * len, ex = cx + L * Math.cos(ang), ey = cy - L * Math.sin(ang);
          var ln = document.createElementNS(NS, 'line');
          ln.setAttribute('x1', cx); ln.setAttribute('y1', cy); ln.setAttribute('x2', ex); ln.setAttribute('y2', ey);
          ln.setAttribute('stroke', j === 0 ? 'var(--accent2)' : 'var(--accent)'); ln.setAttribute('stroke-width', '2.6'); ln.setAttribute('stroke-linecap', 'round');
          svg.appendChild(ln);
          var hs = 7, ux = Math.cos(ang), uy = -Math.sin(ang), nx = -uy, ny = ux;
          var head = document.createElementNS(NS, 'polygon');
          head.setAttribute('points', [ex + ux * 2, ey + uy * 2, ex - ux * hs + nx * hs * 0.55, ey - uy * hs + ny * hs * 0.55, ex - ux * hs - nx * hs * 0.55, ey - uy * hs - ny * hs * 0.55].map(function (v) { return v.toFixed(1); }).join(' '));
          head.setAttribute('fill', j === 0 ? 'var(--accent2)' : 'var(--accent)');
          svg.appendChild(head);
        }
        var dot = document.createElementNS(NS, 'circle');
        dot.setAttribute('cx', cx); dot.setAttribute('cy', cy); dot.setAttribute('r', 2.2); dot.setAttribute('fill', 'var(--muted)');
        svg.appendChild(dot);
        var t1 = document.createElementNS(NS, 'text');
        t1.setAttribute('x', cx); t1.setAttribute('y', 104); t1.setAttribute('text-anchor', 'middle');
        t1.textContent = 'p = ' + minus(fmt(p, 2));
        svg.appendChild(t1);
        var t2 = document.createElementNS(NS, 'text');
        t2.setAttribute('x', cx); t2.setAttribute('y', 128); t2.setAttribute('text-anchor', 'middle'); t2.setAttribute('class', 'muted');
        t2.textContent = len > 0.001 ? minus(Math.round(wrap(ang) * 180 / Math.PI)) + '°' : '(absent)';
        svg.appendChild(t2);
      }
    }

    function draw() {
      var dx = getDx(), p0 = getP();
      var dots = [], maxDiff = 0;
      for (var i = 0; i <= 64; i++) {
        var x = -8 + 16 * i / 64, yd = reFromMomenta(x, dx, p0);
        maxDiff = Math.max(maxDiff, Math.abs(yd - reShift(x, dx, p0)));
        dots.push({ x: x, y: yd, r: 3.2, color: 'accent2' });
      }
      plot.set({
        series: [
          { f: function (x) { return reShift(x, 0, p0); }, color: 'muted', width: 1.6, dash: [5, 4], samples: 700, label: 'before' },
          { f: function (x) { return reShift(x, dx, p0); }, color: 'accent', width: 2.4, samples: 700, label: 'after: Re ψ(x − Δx)' }
        ],
        points: dots,
        vlines: kind === 'packet' ? [{ x: dx, color: 'accent', dash: [3, 4] }] : []
      });
      dials(dx, p0);
      var note = $('pm-tr-note');
      if (kind === 'packet') {
        var norm = simpson(function (x) { var u = x - dx; return A * A * Math.exp(-u * u / (2 * S * S)); }, -25, 25, 800);
        var mean = simpson(function (x) { var u = x - dx; return x * A * A * Math.exp(-u * u / (2 * S * S)); }, -25, 25, 800);
        $('pm-tr-s1').textContent = minus(fmt(mean, 2));
        $('pm-tr-s2').textContent = fmt(norm, 3);
        $('pm-tr-s3').textContent = fmt(maxDiff, 3);
        note.textContent = Math.abs(dx) < 0.005
          ? 'Move the Δx slider. The packet will slide, but each momentum component will only turn its phase arrow.'
          : 'The packet moved by Δx = ' + minus(fmt(dx, 2)) + ' and its norm is still 1. Yet no momentum component moved: each one only turned its arrow by −pΔx. Larger p turns by a larger angle, and adding the turned components back up rebuilds the packet in its new place (dots on the line).';
      } else {
        var ph = wrap(-p0 * dx);
        $('pm-tr-s1').textContent = minus((ph / Math.PI).toFixed(2)) + 'π';
        $('pm-tr-s2').textContent = minus(fmt(Math.cos(ph), 3));
        $('pm-tr-s3').textContent = minus(fmt(Math.sin(ph), 3));
        note.textContent = 'Only one momentum, p₀ = ' + fmt(p0, 1) + ', is present. The shifted wave is the same wave times one phase e^(−ip₀Δx): |p⟩ is an eigenket of the translation. ' +
          (Math.abs(Math.abs(ph) - Math.PI) < 0.03 ? 'Here p₀Δx = π (mod 2π), so the factor is −1: the wave is flipped.' : 'Try p₀ = 2 and Δx = 1.57: then p₀Δx ≈ π and the factor is −1.');
      }
    }
    labels();
    draw();
  }

  /* ------------------------------------------------------------
     6. Guess the commutator: flip cards
     ------------------------------------------------------------ */
  function initCards() {
    var box = $('pm-cards');
    if (!box) return;
    var cards = Array.prototype.slice.call(box.querySelectorAll('.pm-card'));
    var score = $('pm-cards-score');
    function update() {
      var done = 0, right = 0;
      cards.forEach(function (c) { if (c.classList.contains('ok')) { done++; right++; } else if (c.classList.contains('no')) done++; });
      score.textContent = done === cards.length
        ? 'All ' + cards.length + ' cards answered · ' + right + ' right. Press “Reset cards” to try again.'
        : done + ' of ' + cards.length + ' cards answered' + (done ? ' · ' + right + ' right.' : '.');
    }
    cards.forEach(function (card) {
      var btns = Array.prototype.slice.call(card.querySelectorAll('.pm-opts .btn'));
      var right = Number(card.getAttribute('data-right'));
      var back = card.querySelector('.pm-back');
      btns.forEach(function (b, i) {
        b.addEventListener('click', function () {
          if (card.classList.contains('ok') || card.classList.contains('no')) return;
          var good = i === right;
          card.classList.add(good ? 'ok' : 'no');
          btns[right].classList.add('right');
          if (!good) b.classList.add('wrong');
          btns.forEach(function (o) { o.disabled = true; });
          var tag = document.createElement('p');
          tag.className = 'pm-tag ' + (good ? 'ok' : 'no');
          tag.textContent = good ? 'Right!' : 'Not quite: the right answer is marked.';
          back.insertBefore(tag, back.firstChild);
          back.hidden = false;
          update();
        });
      });
    });
    $('pm-cards-reset').addEventListener('click', function () {
      cards.forEach(function (card) {
        card.classList.remove('ok', 'no');
        card.querySelectorAll('.pm-opts .btn').forEach(function (b) { b.classList.remove('right', 'wrong'); b.disabled = false; });
        var back = card.querySelector('.pm-back');
        var tag = back.querySelector('.pm-tag');
        if (tag) back.removeChild(tag);
        back.hidden = true;
      });
      update();
    });
    update();
  }

  function start() {
    [initPlaneWave, initDelta, initDetector, initCompound, initTranslate, initCards].forEach(function (fn) {
      try { fn(); } catch (e) { if (window.console) console.error('position-momentum widget failed:', e); }
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
})();
