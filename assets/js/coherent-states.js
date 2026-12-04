/* ==========================================================
   Quantum Wiki · Chapter 2.6 · Oscillator motion and coherent states
   Units: hbar = m = omega = 1, so x0 = 1 and one period is 2 pi.
   Quadratures: X = x / sqrt2, P = p / sqrt2, <X> = Re alpha, <P> = Im alpha.
   Widgets:
     cs-bh    Baker–Hausdorff partial sums vs cos / sin
     cs-sup   Does <x> move? (stationary state, two-level states, coherent)
     cs-poi   Photon counter (Poisson statistics, sampling)
     cs-lab   Coherent-state lab (phase-space ball, packet in parabola, trace)
     cs-game  Phase-space clock challenge (5 rounds)
   ========================================================== */
(function () {
  'use strict';

  var TAU = 2 * Math.PI, SQ2 = Math.SQRT2;
  var PI_M14 = Math.pow(Math.PI, -0.25);

  /* ---------- small helpers ---------- */
  function $(id) { return document.getElementById(id); }
  function col(name) { return window.QW && QW.color ? QW.color(name) : '#888'; }
  function nice(s) { return String(s).replace(/-/g, '−'); }
  function fx(v, d) { return nice(QW.fmt(v, d)); }
  function tex(el, src, display) { if (el) QW.tex(el, src, display); }
  function pressGroup(group, matchFn) {
    Array.prototype.forEach.call(group.querySelectorAll('button'), function (b) {
      b.setAttribute('aria-pressed', matchFn(b) ? 'true' : 'false');
    });
  }
  function fact(n) { var f = 1; for (var i = 2; i <= n; i++) f *= i; return f; }

  /* normalised oscillator wave functions psi_0..psi_nmax at x (x0 = 1) */
  function psiAll(x, nmax) {
    var out = new Array(nmax + 1);
    out[0] = PI_M14 * Math.exp(-x * x / 2);
    if (nmax >= 1) out[1] = SQ2 * x * out[0];
    for (var n = 1; n < nmax; n++) {
      out[n + 1] = Math.sqrt(2 / (n + 1)) * x * out[n] - Math.sqrt(n / (n + 1)) * out[n - 1];
    }
    return out;
  }
  function psiN(x, n) { return psiAll(x, n)[n]; }

  /* canvas: size from CSS (with device pixel ratio) and clear */
  function prep(c) {
    var w = c.clientWidth, h = c.clientHeight;
    if (!w || !h) return null;
    var dpr = window.devicePixelRatio || 1;
    if (c.width !== Math.round(w * dpr) || c.height !== Math.round(h * dpr)) {
      c.width = Math.round(w * dpr); c.height = Math.round(h * dpr);
    }
    var g = c.getContext('2d');
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, w, h);
    g.font = '12px ' + getComputedStyle(document.body).fontFamily;
    return { g: g, w: w, h: h };
  }
  var redrawers = [];
  function watch(canvas, fn) {
    redrawers.push(fn);
    if (window.ResizeObserver) new ResizeObserver(function () { fn(); }).observe(canvas);
  }
  function redrawAll() { redrawers.forEach(function (f) { f(); }); }
  if (window.MutationObserver) new MutationObserver(redrawAll).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  if (window.matchMedia) {
    var mq = window.matchMedia('(prefers-color-scheme: dark)');
    if (mq.addEventListener) mq.addEventListener('change', redrawAll);
  }

  /* phase-space frame: square scale, origin in the centre, range +-R */
  function phaseFrame(c, R) {
    var P = prep(c); if (!P) return null;
    var s = Math.min(P.w, P.h) / (2 * R);
    P.cx = P.w / 2; P.cy = P.h / 2; P.s = s;
    P.X = function (v) { return P.cx + v * s; };
    P.Y = function (v) { return P.cy - v * s; };
    P.inv = function (px, py) { return [(px - P.cx) / s, (P.cy - py) / s]; };
    var g = P.g;
    // grid at integers
    g.strokeStyle = col('line'); g.lineWidth = 1; g.globalAlpha = 0.7;
    var nx = Math.floor(P.w / 2 / s), ny = Math.floor(P.h / 2 / s);
    for (var i = -nx; i <= nx; i++) { if (!i) continue; g.beginPath(); g.moveTo(P.X(i), 0); g.lineTo(P.X(i), P.h); g.stroke(); }
    for (var j = -ny; j <= ny; j++) { if (!j) continue; g.beginPath(); g.moveTo(0, P.Y(j)); g.lineTo(P.w, P.Y(j)); g.stroke(); }
    g.globalAlpha = 1;
    g.strokeStyle = col('muted'); g.lineWidth = 1.2;
    g.beginPath(); g.moveTo(0, P.cy); g.lineTo(P.w, P.cy); g.stroke();
    g.beginPath(); g.moveTo(P.cx, 0); g.lineTo(P.cx, P.h); g.stroke();
    g.fillStyle = col('muted'); g.textBaseline = 'top'; g.textAlign = 'left';
    for (i = -nx; i <= nx; i++) { if (i) g.fillText(nice(i), P.X(i) + 2, P.cy + 2); }
    // axis names sit in the corners, away from the tick numbers and the ball
    g.fillStyle = col('ink'); g.textAlign = 'right'; g.textBaseline = 'bottom';
    g.fillText('⟨X⟩ = Re α →', P.w - 4, P.h - 4);
    g.textAlign = 'left'; g.textBaseline = 'top';
    g.fillText('↑ ⟨P⟩ = Im α', 5, 4);
    return P;
  }
  function ball(P, X, Y, colorName, alpha) {
    var g = P.g, r = 0.5 * P.s;
    g.fillStyle = col(colorName); g.globalAlpha = alpha == null ? 0.25 : alpha;
    g.beginPath(); g.arc(P.X(X), P.Y(Y), r, 0, TAU); g.fill();
    g.globalAlpha = 1; g.strokeStyle = col(colorName); g.lineWidth = 2;
    g.beginPath(); g.arc(P.X(X), P.Y(Y), r, 0, TAU); g.stroke();
    g.beginPath(); g.arc(P.X(X), P.Y(Y), 2.5, 0, TAU); g.fillStyle = col(colorName); g.fill();
  }
  function dashedCircle(P, R, colorName) {
    var g = P.g;
    g.strokeStyle = col(colorName || 'muted'); g.lineWidth = 1.3; g.setLineDash([5, 5]);
    g.beginPath(); g.arc(P.cx, P.cy, R * P.s, 0, TAU); g.stroke(); g.setLineDash([]);
  }

  /* one animation helper per widget */
  function animator(step) {
    var on = false, last = 0;
    function frame(ts) {
      if (!on) return;
      var dt = last ? Math.min(0.05, (ts - last) / 1000) : 0;
      last = ts;
      step(dt);
      requestAnimationFrame(frame);
    }
    return {
      start: function () { if (on) return; on = true; last = 0; requestAnimationFrame(frame); },
      stop: function () { on = false; },
      running: function () { return on; }
    };
  }

  /* ======================================================
     1. Baker–Hausdorff partial sums
     ====================================================== */
  function initBH() {
    var kS = $('cs-bh-k'), tS = $('cs-bh-t'), cv = $('cs-bh-plot');
    if (!kS || !cv) return;
    function partial(phi, K, odd) {
      var s = 0;
      for (var n = odd ? 1 : 0; n <= K; n += 2) {
        var k = odd ? (n - 1) / 2 : n / 2;
        s += (k % 2 ? -1 : 1) * Math.pow(phi, n) / fact(n);
      }
      return s;
    }
    var plot = QW.plot(cv, {
      x: [0, 4 * Math.PI], y: [-2, 2], xLabel: 'ωt', xTicks: [0, Math.PI, 2 * Math.PI, 3 * Math.PI, 4 * Math.PI],
      xFormat: function (v) { var k = Math.round(v / Math.PI); return k === 0 ? '0' : (k === 1 ? 'π' : k + 'π'); },
      yTicks: 4, legend: true, series: []
    });
    function term(n) {
      var odd = n % 2 === 1, k = odd ? (n - 1) / 2 : n / 2, neg = k % 2 === 1;
      var comm = n === 0 ? 'x' : (odd ? '(\\hbar\\omega)^{' + (n - 1) + '}\\big(-i\\hbar p/m\\big)' : '(\\hbar\\omega)^{' + n + '}x');
      if (n === 1) comm = '-i\\hbar p/m';
      var body = n === 0 ? 'x(0)' : '\\frac{(\\omega t)^{' + n + '}}{' + n + '!}\\,' + (odd ? '\\frac{p(0)}{m\\omega}' : 'x(0)');
      return 'n=' + n + ':\\ ' + comm + '\\ \\to\\ ' + (neg ? '-' : '+') + body;
    }
    function update() {
      var K = +kS.value, phi = +tS.value;
      $('cs-bh-k-o').textContent = K;
      $('cs-bh-t-o').textContent = phi.toFixed(2);
      var C = partial(phi, K, false), S = partial(phi, K, true);
      var ylim = 2;
      plot.set({
        series: [
          { f: Math.cos, color: 'accent', width: 1.6, label: 'cos' },
          { f: function (p) { var v = partial(p, K, false); return Math.abs(v) > 50 ? NaN : v; }, color: 'accent', width: 2.6, dash: [6, 4], label: 'Σ cos' },
          { f: Math.sin, color: 'accent2', width: 1.6, label: 'sin' },
          { f: function (p) { var v = partial(p, K, true); return Math.abs(v) > 50 ? NaN : v; }, color: 'accent2', width: 2.6, dash: [6, 4], label: 'Σ sin' }
        ],
        y: [-ylim, ylim],
        vlines: [{ x: phi, color: 'muted' }],
        points: [{ x: phi, y: Math.max(-ylim, Math.min(ylim, C)), color: 'accent', r: 4 }, { x: phi, y: Math.max(-ylim, Math.min(ylim, S)), color: 'accent2', r: 4 }]
      });
      $('cs-bh-c').textContent = fx(C, 3) + ' / ' + fx(Math.cos(phi), 3);
      $('cs-bh-s').textContent = fx(S, 3) + ' / ' + fx(Math.sin(phi), 3);
      var err = Math.max(Math.abs(C - Math.cos(phi)), Math.abs(S - Math.sin(phi)));
      $('cs-bh-note').textContent = err < 0.005
        ? 'At this ωt ' + (K === 0 ? 'the first term already reproduces' : 'the first ' + (K + 1) + ' terms already reproduce') + ' cos ωt and sin ωt (error below 0.005).'
        : 'Error at this ωt: ' + fx(err, 3) + '. Add more terms: far from t = 0 you need roughly K > e·ωt (about ' + Math.ceil(Math.E * phi) + ' here) before the series settles.';
      var ul = $('cs-bh-terms');
      ul.innerHTML = '';
      for (var n = 0; n <= K; n++) {
        var li = document.createElement('li');
        tex(li, term(n), false);
        ul.appendChild(li);
      }
    }
    kS.addEventListener('input', update);
    tS.addEventListener('input', update);
    update();
  }

  /* ======================================================
     2. Does <x> move?
     ====================================================== */
  function initSup() {
    var dens = $('cs-sup-dens'), trace = $('cs-sup-trace');
    if (!dens) return;
    var NMAX = 30, XR = 5, NG = 241;
    var xs = [], tab = [];
    for (var i = 0; i < NG; i++) { var x = -XR + 2 * XR * i / (NG - 1); xs.push(x); tab.push(psiAll(x, NMAX)); }
    var preset = '01', nSel = 1, t = 0;
    var c = []; // complex coefficients [re, im]
    function setCoeffs() {
      c = []; for (var n = 0; n <= NMAX; n++) c.push([0, 0]);
      var h = Math.SQRT1_2;
      if (preset === 'n') c[nSel] = [1, 0];
      else if (preset === '01') { c[0] = [h, 0]; c[1] = [h, 0]; }
      else if (preset === '02') { c[0] = [h, 0]; c[2] = [h, 0]; }
      else if (preset === '12') { c[1] = [h, 0]; c[2] = [h, 0]; }
      else { var al = 1.5; for (n = 0; n <= NMAX; n++) c[n] = [Math.exp(-al * al / 2) * Math.pow(al, n) / Math.sqrt(fact(n)), 0]; }
    }
    function moments() {
      var A = [0, 0], A2 = [0, 0], N = 0;
      for (var n = 0; n <= NMAX; n++) {
        N += n * (c[n][0] * c[n][0] + c[n][1] * c[n][1]);
        if (n >= 1) { var s = Math.sqrt(n), a = c[n - 1], b = c[n]; A[0] += s * (a[0] * b[0] + a[1] * b[1]); A[1] += s * (a[0] * b[1] - a[1] * b[0]); }
        if (n >= 2) { var s2 = Math.sqrt(n * (n - 1)), a2 = c[n - 2], b2 = c[n]; A2[0] += s2 * (a2[0] * b2[0] + a2[1] * b2[1]); A2[1] += s2 * (a2[0] * b2[1] - a2[1] * b2[0]); }
      }
      return { A: A, A2: A2, N: N };
    }
    var M = null;
    function xMean(tt) { return SQ2 * (M.A[0] * Math.cos(tt) + M.A[1] * Math.sin(tt)); }
    function dx(tt) {
      var x2 = 0.5 * (2 * (M.A2[0] * Math.cos(2 * tt) + M.A2[1] * Math.sin(2 * tt)) + 2 * M.N + 1);
      var m = xMean(tt);
      return Math.sqrt(Math.max(0, x2 - m * m));
    }
    function density() {
      var out = [];
      for (var i = 0; i < NG; i++) {
        var re = 0, im = 0, row = tab[i];
        for (var n = 0; n <= NMAX; n++) {
          if (!c[n][0] && !c[n][1]) continue;
          var ph = -n * t, cs = Math.cos(ph), sn = Math.sin(ph);
          var cr = c[n][0] * cs - c[n][1] * sn, ci = c[n][0] * sn + c[n][1] * cs;
          re += cr * row[n]; im += ci * row[n];
        }
        out.push([xs[i], re * re + im * im]);
      }
      return out;
    }
    var pD = QW.plot(dens, { x: [-XR, XR], y: [0, 0.8], xLabel: 'x / x₀', yTicks: 4, series: [] });
    var pT = QW.plot(trace, {
      x: [0, 4 * Math.PI], y: [-2.6, 2.6], xLabel: 'ωt', xTicks: [0, Math.PI, 2 * Math.PI, 3 * Math.PI, 4 * Math.PI],
      xFormat: function (v) { var k = Math.round(v / Math.PI); return k === 0 ? '0' : (k === 1 ? 'π' : k + 'π'); },
      legend: true, series: []
    });
    var KETS = {
      n: function () { return '|\\psi\\rangle = |' + nSel + '\\rangle'; },
      '01': function () { return '|\\psi\\rangle = \\tfrac{1}{\\sqrt2}\\big(|0\\rangle + |1\\rangle\\big)'; },
      '02': function () { return '|\\psi\\rangle = \\tfrac{1}{\\sqrt2}\\big(|0\\rangle + |2\\rangle\\big)'; },
      '12': function () { return '|\\psi\\rangle = \\tfrac{1}{\\sqrt2}\\big(|1\\rangle + |2\\rangle\\big)'; },
      coh: function () { return '|\\psi\\rangle = |\\alpha = 1.5\\rangle'; }
    };
    var NOTES = {
      n: 'An energy eigenstate: the density never changes and ⟨x⟩ = 0 at all times. Only a global phase turns.',
      '01': 'Neighbouring levels 0 and 1: ⟨a(0)⟩ = 1/2, so ⟨x⟩ = 0.707 cos ωt. The shape changes too, so Δx is not constant.',
      '02': 'Levels 0 and 2 are not neighbours: ⟨a(0)⟩ = 0, so ⟨x⟩ stays 0. But the packet breathes: Δx swings at frequency 2ω.',
      '12': 'Neighbouring levels 1 and 2: ⟨a(0)⟩ = √2/2 ≈ 0.707, so ⟨x⟩ = cos ωt (amplitude √2 × 0.707 = 1).',
      coh: 'Coherent state: the packet slides back and forth with ⟨x⟩ = 2.12 cos ωt, and Δx stays 1/√2 ≈ 0.707. It never spreads.'
    };
    function drawTrace() {
      pT.set({
        series: [
          { f: xMean, color: 'accent', width: 2.4, label: '⟨x⟩' },
          { f: dx, color: 'accent2', width: 2, dash: [6, 4], label: 'Δx' }
        ],
        vlines: [{ x: t % (4 * Math.PI), color: 'muted' }]
      });
    }
    function draw() {
      var m = xMean(t);
      pD.set({
        series: [
          { f: function (x) { return 0.032 * x * x; }, color: 'muted', width: 1.4, dash: [4, 4] },
          { data: density(), color: 'accent', width: 2.4, fill: true }
        ],
        vlines: [{ x: m, color: 'accent2', dash: [2, 3], width: 1.6 }]
      });
      drawTrace();
      $('cs-sup-x').textContent = fx(m, 3);
      $('cs-sup-dx').textContent = fx(dx(t), 3);
      $('cs-sup-t-o').textContent = t.toFixed(2);
      $('cs-sup-t').value = t;
    }
    function full() {
      setCoeffs(); M = moments();
      $('cs-sup-a').textContent = fx(Math.hypot(M.A[0], M.A[1]), 3);
      tex($('cs-sup-ket'), KETS[preset](), false);
      $('cs-sup-note').textContent = NOTES[preset];
      draw();
    }
    var anim = animator(function (dtt) { t = (t + 1.2 * dtt) % (4 * Math.PI); draw(); });
    var playB = $('cs-sup-play');
    playB.addEventListener('click', function () {
      if (anim.running()) { anim.stop(); playB.textContent = 'Play'; } else { anim.start(); playB.textContent = 'Pause'; }
    });
    $('cs-sup-reset').addEventListener('click', function () { t = 0; draw(); });
    $('cs-sup-t').addEventListener('input', function () { t = +this.value; draw(); });
    var grp = $('cs-sup-preset');
    grp.addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b) return;
      preset = b.getAttribute('data-p');
      pressGroup(grp, function (x) { return x === b; });
      full();
    });
    $('cs-sup-n').addEventListener('input', function () {
      nSel = +this.value; $('cs-sup-n-o').textContent = nSel;
      preset = 'n';
      pressGroup(grp, function (x) { return x.getAttribute('data-p') === 'n'; });
      full();
    });
    full();
  }

  /* ======================================================
     3. Photon counter
     ====================================================== */
  function initPoi() {
    var aS = $('cs-poi-a'), cv = $('cs-poi-plot');
    if (!aS || !cv) return;
    var counts = [], shots = 0, sum = 0, sum2 = 0;
    var plot = QW.plot(cv, { x: [-0.6, 12.6], y: [0, 0.5], xLabel: 'n (number of quanta)', yTicks: 4 });
    function nbar() { var a = +aS.value; return a * a; }
    function probs(nb, nmax) {
      var p = [], v = Math.exp(-nb);
      for (var n = 0; n <= nmax; n++) { p.push(v); v *= nb / (n + 1); }
      return p;
    }
    function nmaxFor(nb) { return Math.max(12, Math.ceil(nb + 5 * Math.sqrt(nb) + 4)); }
    function sample(nb, k) {
      var nmax = nmaxFor(nb) + 20, p = probs(nb, nmax);
      for (var s = 0; s < k; s++) {
        var u = Math.random(), acc = 0, n = 0;
        for (n = 0; n < nmax; n++) { acc += p[n]; if (u < acc) break; }
        counts[n] = (counts[n] || 0) + 1;
        shots++; sum += n; sum2 += n * n;
      }
    }
    function clear() { counts = []; shots = 0; sum = 0; sum2 = 0; }
    function draw() {
      var a = +aS.value, nb = a * a, nmax = nmaxFor(nb), p = probs(nb, nmax);
      var pm = Math.max.apply(null, p);
      var bars = p.map(function (v, n) { return { x: n, y: v, w: 0.7, color: 'diagram', alpha: 0.6 }; });
      var pts = [];
      if (shots) for (var n = 0; n <= nmax; n++) { if (counts[n]) pts.push({ x: n, y: counts[n] / shots, r: 4.5, color: 'accent2' }); }
      var ymax = Math.max(pm, pts.reduce(function (m, q) { return Math.max(m, q.y); }, 0)) * 1.15;
      plot.set({ x: [-0.6, nmax + 0.6], y: [0, Math.max(0.05, ymax)], bars: bars, points: pts, vlines: [{ x: nb, color: 'accent', dash: [5, 4], label: 'n̄' }] });
      $('cs-poi-a-o').textContent = a.toFixed(2);
      $('cs-poi-mean').textContent = fx(nb, 2);
      $('cs-poi-sd').textContent = fx(a, 2);
      $('cs-poi-p0').textContent = fx(Math.exp(-nb), 3);
      $('cs-poi-shots').textContent = shots;
      if (shots > 1) {
        var mean = sum / shots, v = (sum2 - shots * mean * mean) / (shots - 1);
        $('cs-poi-smean').textContent = fx(mean, 2);
        $('cs-poi-svar').textContent = fx(v, 2);
        $('cs-poi-fano').textContent = mean > 0 ? fx(v / mean, 2) : '–';
        $('cs-poi-note').textContent = nb === 0
          ? 'With α = 0 (the ground state) you always count 0.'
          : 'Sample mean ' + fx(mean, 2) + ' and sample variance ' + fx(v, 2) + ' are both close to n̄ = ' + fx(nb, 2) + ': variance = mean is the fingerprint of a Poisson distribution. More shots make the dots sit closer to the bars.';
      } else {
        $('cs-poi-smean').textContent = '–'; $('cs-poi-svar').textContent = '–'; $('cs-poi-fano').textContent = '–';
        $('cs-poi-note').textContent = 'Relative spread ΔN / n̄ = 1/|α| = ' + (a > 0 ? fx(1 / a, 2) : '∞') + '. Press a count button to simulate measurements.';
      }
    }
    aS.addEventListener('input', function () { clear(); draw(); });
    $('cs-poi-100').addEventListener('click', function () { sample(nbar(), 100); draw(); });
    $('cs-poi-1000').addEventListener('click', function () { sample(nbar(), 1000); draw(); });
    $('cs-poi-clear').addEventListener('click', function () { clear(); draw(); });
    draw();
  }

  /* ======================================================
     4. Coherent-state lab
     ====================================================== */
  function initLab() {
    var rS = $('cs-lab-r'), thS = $('cs-lab-th'), tS = $('cs-lab-t');
    var phase = $('cs-lab-phase'), dens = $('cs-lab-dens'), trace = $('cs-lab-trace');
    if (!rS || !phase) return;
    var mode = 'coh', t = 0;
    var XR = 6, VK = 0.75 / 18; // V = x^2/2 drawn as VK * V so that V(6) reaches the top
    var pD = QW.plot(dens, { x: [-XR, XR], y: [0, 0.75], xLabel: 'x / x₀', yTicks: 3, series: [] });
    var pT = QW.plot(trace, {
      x: [0, 4 * Math.PI], y: [-4.6, 4.6], xLabel: 'ωt', xTicks: [0, Math.PI, 2 * Math.PI, 3 * Math.PI, 4 * Math.PI],
      xFormat: function (v) { var k = Math.round(v / Math.PI); return k === 0 ? '0' : (k === 1 ? 'π' : k + 'π'); },
      legend: true, series: []
    });
    function st() {
      var r = +rS.value, th = +thS.value * Math.PI / 180, n = Math.round(r * r);
      return { r: r, th: th, n: n };
    }
    // classical amplitude (in x) and phase
    function classical(S) { return mode === 'coh' ? SQ2 * S.r : Math.sqrt(2 * S.n + 1); }
    function drawPhase() {
      var S = st(), P = phaseFrame(phase, 3.8); if (!P) return;
      var g = P.g, ang = S.th - t;
      var Rc = classical(S) / SQ2; // classical orbit radius in quadrature units
      if (mode === 'coh') {
        dashedCircle(P, S.r, 'muted');
        var X = S.r * Math.cos(ang), Y = S.r * Math.sin(ang);
        g.strokeStyle = col('accent2'); g.setLineDash([3, 4]); g.lineWidth = 1.2;
        g.beginPath(); g.moveTo(P.X(X), P.Y(Y)); g.lineTo(P.X(X), P.cy); g.moveTo(P.X(X), P.Y(Y)); g.lineTo(P.cx, P.Y(Y)); g.stroke(); g.setLineDash([]);
        ball(P, X, Y, 'accent', 0.28);
      } else {
        // ring of radius sqrt(n+1/2), thickness about the ground-state spread
        var Rr = Math.sqrt(S.n + 0.5);
        g.strokeStyle = col('accent'); g.globalAlpha = 0.22; g.lineWidth = P.s * 0.9;
        g.beginPath(); g.arc(P.cx, P.cy, Rr * P.s, 0, TAU); g.stroke();
        g.globalAlpha = 1; g.lineWidth = 1.5;
        g.beginPath(); g.arc(P.cx, P.cy, Rr * P.s, 0, TAU); g.stroke();
      }
      // classical point (orange)
      g.fillStyle = col('accent2');
      g.beginPath(); g.arc(P.X(Rc * Math.cos(ang)), P.Y(Rc * Math.sin(ang)), 4.5, 0, TAU); g.fill();
    }
    watch(phase, drawPhase);
    function update() {
      var S = st(), A = classical(S);
      var xc = A * Math.cos(t - S.th);               // classical position
      var xq = mode === 'coh' ? xc : 0;              // quantum <x>
      var pq = mode === 'coh' ? SQ2 * S.r * Math.sin(S.th - t) : 0;
      var densF = mode === 'coh'
        ? function (x) { return Math.exp(-(x - xq) * (x - xq)) / Math.sqrt(Math.PI); }
        : function (x) { var v = psiN(x, S.n); return v * v; };
      pD.set({
        series: [
          { f: function (x) { return VK * x * x / 2; }, color: 'muted', width: 1.4, dash: [4, 4] },
          { f: densF, color: 'accent', width: 2.4, fill: true, samples: 360 }
        ],
        vlines: mode === 'coh' ? [{ x: xq, color: 'accent', dash: [2, 3] }] : [{ x: 0, color: 'accent', dash: [2, 3] }],
        points: [{ x: xc, y: VK * xc * xc / 2, r: 6, color: 'accent2' }]
      });
      pT.set({
        series: [
          { f: function (tt) { return mode === 'coh' ? SQ2 * S.r * Math.cos(tt - S.th) : 0; }, color: 'accent', width: 2.4, label: '⟨x⟩ quantum' },
          { f: function (tt) { return A * Math.cos(tt - S.th); }, color: 'accent2', width: 2, dash: [6, 4], label: 'classical' }
        ],
        vlines: [{ x: t % (4 * Math.PI), color: 'muted' }]
      });
      drawPhase();
      $('cs-lab-r-o').textContent = S.r.toFixed(2);
      $('cs-lab-th-o').textContent = nice(Math.round(S.th * 180 / Math.PI)) + '°';
      $('cs-lab-t-o').textContent = t.toFixed(2);
      tS.value = t;
      if (mode === 'coh') {
        $('cs-lab-n').textContent = fx(S.r * S.r, 2);
        $('cs-lab-dn').textContent = fx(S.r, 2);
        $('cs-lab-unc').textContent = '0.50';
        var ang = S.th - t;
        $('cs-lab-note').textContent = S.r === 0
          ? 'α = 0 is the ground state |0⟩: the ball sits still at the origin and the packet rests at the bottom of the parabola, with width Δx = 0.707.'
          : 'α(t) = ' + S.r.toFixed(2) + '·exp[i(θ − ωt)]: Re α(t) = ' + fx(S.r * Math.cos(ang), 2) + ', Im α(t) = ' + fx(S.r * Math.sin(ang), 2) +
          '. ⟨x⟩ = √2·Re α(t), ⟨p⟩ = √2·Im α(t). The ball turns clockwise and keeps its size; the packet keeps its width Δx = 0.707.';
      } else {
        $('cs-lab-n').textContent = S.n;
        $('cs-lab-dn').textContent = '0';
        $('cs-lab-unc').textContent = fx(S.n + 0.5, 2);
        $('cs-lab-note').textContent = 'Number state |' + S.n + '⟩ (n = nearest whole number to |α|²). Energy ' + (S.n + 0.5) + ' ħω, exactly like a classical ball with amplitude ' + fx(A, 2) +
          ', but nothing moves: ⟨x⟩ = ⟨p⟩ = 0 forever, and the density has ' + (S.n === 0 ? 'no zeros.' : S.n + (S.n === 1 ? ' zero.' : ' zeros.'));
      }
      $('cs-lab-x').textContent = fx(xq, 2);
      $('cs-lab-p').textContent = fx(pq, 2);
    }
    var anim = animator(function (dtt) { t = (t + 1.2 * dtt) % (4 * Math.PI); update(); });
    var playB = $('cs-lab-play');
    playB.addEventListener('click', function () {
      if (anim.running()) { anim.stop(); playB.textContent = 'Play'; } else { anim.start(); playB.textContent = 'Pause'; }
    });
    $('cs-lab-reset').addEventListener('click', function () { t = 0; update(); });
    tS.addEventListener('input', function () { t = +this.value; update(); });
    rS.addEventListener('input', update);
    thS.addEventListener('input', update);
    var grp = $('cs-lab-mode');
    grp.addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b) return;
      mode = b.getAttribute('data-m');
      pressGroup(grp, function (x) { return x === b; });
      update();
    });
    update();
  }

  /* ======================================================
     5. Phase-space clock game
     ====================================================== */
  function gcd(a, b) { a = Math.abs(a); b = Math.abs(b); while (b) { var t = a % b; a = b; b = t; } return a || 1; }
  function piTex(deg) { // angle in degrees (multiple of 15) as a LaTeX fraction of pi
    var num = Math.round(deg / 15), den = 12, g = gcd(num, den);
    num /= g; den /= g;
    if (num === 0) return '0';
    var sign = num < 0 ? '-' : '';
    num = Math.abs(num);
    var top = (num === 1 ? '' : num) + '\\pi';
    return sign + (den === 1 ? top : '\\tfrac{' + top + '}{' + den + '}');
  }
  function expTex(deg) { // e^{i angle} with the sign written in front of i
    if (deg === 0) return '';
    return '\\,e^{' + (deg < 0 ? '-' : '') + 'i' + piTex(Math.abs(deg)) + '}';
  }
  function normDeg(d) { d = ((d % 360) + 360) % 360; return d > 180 ? d - 360 : d; }
  function initGame() {
    var cv = $('cs-game-canvas');
    if (!cv) return;
    var R = 3.2, ROUNDS = 5;
    var RADII = [1, 1.5, 2, 2.5], STEPS = [30, 45, 60, 90, 120, 135, 180, 270];
    var round, score, hits, cur, guess, done;
    function newRound() {
      cur = {
        r: RADII[Math.floor(Math.random() * RADII.length)],
        th: 30 * Math.floor(Math.random() * 12),
        wt: STEPS[Math.floor(Math.random() * STEPS.length)]
      };
      guess = null;
      var thT = normDeg(cur.th);
      tex($('cs-game-prompt'), '\\alpha = ' + (cur.r === 1 && thT !== 0 ? '' : cur.r) + expTex(thT).replace(/^\\,/, cur.r === 1 ? '' : '\\,') + ',\\qquad \\omega t = ' + piTex(cur.wt), false);
      $('cs-game-answer').innerHTML = '';
      $('cs-game-note').textContent = 'Click on the plane where the centre of the ball will be. The faded ball shows the start.';
      $('cs-game-next').disabled = true;
      paint();
      stats();
    }
    function stats() {
      $('cs-game-round').textContent = Math.min(round, ROUNDS) + ' / ' + ROUNDS;
      $('cs-game-score').textContent = score;
      $('cs-game-hits').textContent = hits;
    }
    function target(sign) {
      var a = (cur.th - sign * cur.wt) * Math.PI / 180;
      return [cur.r * Math.cos(a), cur.r * Math.sin(a)];
    }
    function paint() {
      var P = phaseFrame(cv, R); if (!P || !cur) return;
      var g = P.g;
      dashedCircle(P, cur.r, 'muted');
      var a0 = cur.th * Math.PI / 180;
      ball(P, cur.r * Math.cos(a0), cur.r * Math.sin(a0), 'muted', 0.15);
      g.fillStyle = col('muted'); g.textAlign = 'left'; g.textBaseline = 'bottom';
      g.fillText('start', P.X(cur.r * Math.cos(a0)) + 0.5 * P.s + 3, P.Y(cur.r * Math.sin(a0)));
      if (guess) {
        var T = target(1);
        // clockwise arc from start to the answer
        g.strokeStyle = col('accent'); g.lineWidth = 2; g.setLineDash([5, 4]);
        g.beginPath(); g.arc(P.cx, P.cy, cur.r * P.s, -a0, -a0 + cur.wt * Math.PI / 180, false); g.stroke(); g.setLineDash([]);
        ball(P, T[0], T[1], 'accent', 0.3);
        var gx = P.X(guess[0]), gy = P.Y(guess[1]);
        g.strokeStyle = col('accent2'); g.lineWidth = 2.5;
        g.beginPath(); g.moveTo(gx - 6, gy - 6); g.lineTo(gx + 6, gy + 6); g.moveTo(gx + 6, gy - 6); g.lineTo(gx - 6, gy + 6); g.stroke();
      }
    }
    watch(cv, paint);
    function place(X, Y) {
      if (done || guess || !cur) return;
      guess = [X, Y];
      var T = target(1), W = target(-1);
      var d = Math.hypot(X - T[0], Y - T[1]), dw = Math.hypot(X - W[0], Y - W[1]);
      var pts = Math.max(0, Math.round(100 - 60 * d));
      var hit = d <= 0.5;
      score += pts; if (hit) hits++;
      var msg = (hit ? 'Hit! Inside the ball. ' : 'Missed by ' + fx(d, 2) + '. ') + '+' + pts + ' points.';
      if (!hit && dw <= 0.5 && cur.wt % 180 !== 0) msg += ' That is where the ball would be if it turned anticlockwise. Remember: α(t) = α·exp(−iωt) turns clockwise.';
      $('cs-game-note').textContent = msg;
      var fin = normDeg(cur.th - cur.wt);
      tex($('cs-game-answer'), '\\alpha(t) = \\alpha e^{-i\\omega t} = ' + (cur.r === 1 && fin !== 0 ? '' : cur.r) + expTex(fin).replace(/^\\,/, cur.r === 1 ? '' : '\\,') + ' \\approx ' + QW.fmt(Math.abs(T[0]) < 0.005 ? 0 : T[0], 2) + (T[1] < -0.005 ? ' - ' : ' + ') + QW.fmt(Math.abs(T[1]) < 0.005 ? 0 : Math.abs(T[1]), 2) + 'i', false);
      if (round >= ROUNDS) {
        done = true;
        $('cs-game-note').textContent = msg + ' Game over: ' + score + ' points, ' + hits + ' of ' + ROUNDS + ' hits. Press “Start again” for a new game.';
      } else {
        $('cs-game-next').disabled = false;
      }
      paint(); stats();
    }
    cv.addEventListener('click', function (e) {
      var rect = cv.getBoundingClientRect();
      var P = { cx: rect.width / 2, cy: rect.height / 2, s: Math.min(rect.width, rect.height) / (2 * R) };
      place((e.clientX - rect.left - P.cx) / P.s, (P.cy - (e.clientY - rect.top)) / P.s);
    });
    $('cs-game-next').addEventListener('click', function () { if (done) return; round++; newRound(); });
    function restart() { round = 1; score = 0; hits = 0; done = false; newRound(); }
    $('cs-game-restart').addEventListener('click', restart);
    // keyboard alternative: inputs for X and P
    var form = document.createElement('div');
    form.className = 'btn-row';
    form.innerHTML = '<label for="cs-game-gx">⟨X⟩</label><input id="cs-game-gx" type="number" step="0.1" style="width:80px">' +
      '<label for="cs-game-gp">⟨P⟩</label><input id="cs-game-gp" type="number" step="0.1" style="width:80px">' +
      '<button type="button" class="btn" id="cs-game-place">Place guess</button>';
    cv.parentNode.insertBefore(form, cv.nextSibling);
    $('cs-game-place').addEventListener('click', function () {
      var X = parseFloat($('cs-game-gx').value), Y = parseFloat($('cs-game-gp').value);
      if (isFinite(X) && isFinite(Y)) place(X, Y);
      else $('cs-game-note').textContent = 'Type both coordinates first (or click on the plane).';
    });
    restart();
  }

  function init() {
    if (!window.QW || !QW.plot) return;
    initBH(); initSup(); initPoi(); initLab(); initGame();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
