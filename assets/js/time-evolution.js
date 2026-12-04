/* ==========================================================
   Quantum Wiki · Chapter 2.1 · Time evolution
   Widgets (all with hbar = 1):
     te-comp  Composition checker: U(t2,t1)U(t1,0) vs U(t2,0)
     te-norm  Norm keeper: Hermitian vs non-Hermitian generator
     te-cmp   Compound it: (1 - i theta/N)^N and the power series
     te-two   Two-level evolution: phasors, probabilities, norm
     te-dys   Dyson explorer: truncated Dyson series vs exact
   2x2 complex matrices are flat arrays
   [aRe, aIm, bRe, bIm, cRe, cIm, dRe, dIm] for ((a, b), (c, d)).
   ========================================================== */
(function () {
  'use strict';

  /* ---------- small helpers ---------- */
  function $(id) { return document.getElementById(id); }
  function col(name) { return window.QW && QW.color ? QW.color(name) : '#888'; }
  function nice(s) { return String(s).replace(/-/g, '−'); }
  function fx(v, d) { return nice(QW.fmt(v, d)); }
  function pressGroup(group, fn) {
    Array.prototype.forEach.call(group.querySelectorAll('button'), function (b) {
      b.setAttribute('aria-pressed', fn(b) ? 'true' : 'false');
    });
  }
  function onSeg(group, attr, cb) {
    group.addEventListener('click', function (e) {
      var b = e.target.closest('button');
      if (!b || !group.contains(b)) return;
      var v = b.getAttribute(attr);
      pressGroup(group, function (x) { return x === b; });
      cb(v);
    });
  }
  function slider(id, digits, cb) {
    var el = $(id), out = $(id + '-o');
    function show() { if (out) out.textContent = digits < 0 ? String(el.value) : fx(+el.value, digits); }
    el.addEventListener('input', function () { show(); cb(); });
    show();
    return { get: function () { return +el.value; }, set: function (v) { el.value = v; show(); } };
  }
  function prep(canvas) {
    var w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return null;
    var dpr = window.devicePixelRatio || 1;
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
      canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
    }
    var ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    return { ctx: ctx, w: w, h: h };
  }
  var redrawers = [];
  function watch(canvas, fn) {
    redrawers.push(fn);
    if (window.ResizeObserver) new ResizeObserver(function () { fn(); }).observe(canvas);
  }

  /* ---------- complex 2x2 linear algebra ---------- */
  function I2() { return [1, 0, 0, 0, 0, 0, 1, 0]; }
  function Z2() { return [0, 0, 0, 0, 0, 0, 0, 0]; }
  function mmul(A, B) {
    var C = new Array(8);
    for (var i = 0; i < 2; i++) for (var j = 0; j < 2; j++) {
      var re = 0, im = 0;
      for (var k = 0; k < 2; k++) {
        var p = (2 * i + k) * 2, q = (2 * k + j) * 2;
        re += A[p] * B[q] - A[p + 1] * B[q + 1];
        im += A[p] * B[q + 1] + A[p + 1] * B[q];
      }
      C[(2 * i + j) * 2] = re; C[(2 * i + j) * 2 + 1] = im;
    }
    return C;
  }
  function madd(A, B, s) { s = s == null ? 1 : s; var C = new Array(8); for (var i = 0; i < 8; i++) C[i] = A[i] + s * B[i]; return C; }
  function mscale(A, s) { var C = new Array(8); for (var i = 0; i < 8; i++) C[i] = A[i] * s; return C; }
  function mMinusI(A) { /* multiply by -i: (x + iy)(-i) = y - ix */
    var C = new Array(8); for (var i = 0; i < 8; i += 2) { C[i] = A[i + 1]; C[i + 1] = -A[i]; } return C;
  }
  function mdag(A) { return [A[0], -A[1], A[4], -A[5], A[2], -A[3], A[6], -A[7]]; }
  function maxdiff(A, B) {
    var m = 0;
    for (var i = 0; i < 8; i += 2) m = Math.max(m, Math.hypot(A[i] - B[i], A[i + 1] - B[i + 1]));
    return m;
  }
  function col0(A) { return [A[0], A[1], A[4], A[5]]; }
  /* H = h0 I + h . sigma as a matrix */
  function hmat(h) { return [h[2], 0, h[0], -h[1], h[0], h[1], -h[2], 0]; }
  /* exp(-i (h . sigma) dt) */
  function expP(h, dt) {
    var r = Math.hypot(h[0], h[1], h[2]);
    if (r * Math.abs(dt) < 1e-15) return I2();
    var c = Math.cos(r * dt), s = Math.sin(r * dt);
    var nx = h[0] / r, ny = h[1] / r, nz = h[2] / r;
    return [c, -s * nz, -s * ny, -s * nx, s * ny, -s * nx, c, s * nz];
  }
  function bloch(v) {
    var a = v[0], ai = v[1], b = v[2], bi = v[3];
    var re = a * b + ai * bi, im = a * bi - ai * b;   /* conj(a) * b */
    return { x: 2 * re, y: 2 * im, z: a * a + ai * ai - b * b - bi * bi, n: a * a + ai * ai + b * b + bi * bi };
  }
  function cfmt(re, im, d) {
    d = d == null ? 2 : d;
    var eps = 0.5 * Math.pow(10, -d);
    if (Math.abs(im) < eps) return fx(re, d);
    if (Math.abs(re) < eps) return fx(im, d) + 'i';
    return fx(re, d) + (im < 0 ? ' − ' : ' + ') + QW.fmt(Math.abs(im), d) + 'i';
  }
  function texNum(re, im) {
    var s = cfmt(re, im, 2).replace(/−/g, '-');
    return s;
  }
  function texMat(A) {
    return '\\begin{pmatrix}' + texNum(A[0], A[1]) + ' & ' + texNum(A[2], A[3]) + ' \\\\ ' +
      texNum(A[4], A[5]) + ' & ' + texNum(A[6], A[7]) + '\\end{pmatrix}';
  }

  /* ======================================================
     1. Composition checker
     ====================================================== */
  function initComp() {
    var root = $('te-comp'); if (!root) return;
    var mode = 'const';
    var TH = Math.PI / 3;
    function h(t) {
      if (mode === 'const') return [0.5 * Math.sin(TH), 0, 0.5 * Math.cos(TH)];
      return [0.5 * Math.cos(t), 0.5 * Math.sin(t), 0];
    }
    /* U(ta, tb): evolve from tb to ta (ta may be earlier: backwards) */
    function U(ta, tb) {
      if (mode === 'const') return expP(h(0), ta - tb);
      var n = Math.max(1, Math.ceil(Math.abs(ta - tb) / 0.002));
      var dt = (ta - tb) / n, M = I2();
      for (var k = 0; k < n; k++) M = mmul(expP(h(tb + (k + 0.5) * dt), dt), M);
      return M;
    }
    var plot = QW.plot($('te-comp-plot'), { x: [0, 8], y: [0, 1], xLabel: 't', yLabel: 'P(up)', xTicks: 8, yTicks: 2, grid: true, series: [] });
    var s1 = slider('te-comp-t1', 2, update), s2 = slider('te-comp-t2', 2, update);
    var curve = [];
    function makeCurve() {
      curve = [];
      var M = I2(), N = 400, dt = 8 / N;
      for (var k = 0; k <= N; k++) {
        var v = col0(M);
        curve.push([k * dt, v[0] * v[0] + v[1] * v[1]]);
        if (k < N) M = mmul(mode === 'const' ? expP(h(0), dt) : U((k + 1) * dt, k * dt), M);
      }
    }
    function update() {
      var t1 = s1.get(), t2 = s2.get();
      var A = mmul(U(t2, t1), U(t1, 0));
      var B = U(t2, 0);
      QW.tex($('te-comp-m1'), texMat(A), true);
      QW.tex($('te-comp-m2'), texMat(B), true);
      $('te-comp-diff').textContent = fx(maxdiff(A, B), 4);
      $('te-comp-unit').textContent = fx(maxdiff(mmul(mdag(B), B), I2()), 4);
      var sd = maxdiff(U(t2 - t1, 0), U(t2, t1));
      var msg;
      if (mode === 'const') msg = 'Yes (difference ' + fx(sd, 4) + '). A constant H gives the same step whenever it happens.';
      else if (sd < 5e-4) msg = 'Yes here (difference ' + fx(sd, 4) + '), but only because ' + (Math.abs(t2 - t1) < 1e-9 ? 't₂ = t₁, so both are 𝕀.' : 't₁ = 0, so both are the same step.') + ' Move t₁ away from 0 and they differ.';
      else msg = 'No: they differ by up to ' + fx(sd, 3) + '. The field points elsewhere at time t₁ than at time 0, so a step of the same length does something different.';
      $('te-comp-shift').textContent = msg;
      if (Math.abs(t2) < 1e-9) $('te-comp-shift').textContent += ' With t₂ = 0 the two-step product is 𝕀: going back undoes going forward.';
      plot.set({
        series: [{ data: curve, color: 'accent', width: 2.2 }],
        vlines: [{ x: t1, color: 'accent2', dash: [5, 4], label: 't₁' }, { x: t2, color: 'diagram', dash: [5, 4], label: 't₂' }]
      });
    }
    function setDesc() {
      $('te-comp-hdesc').textContent = mode === 'const'
        ? 'H = ½(sin60° σx + cos60° σz): a field tilted 60° away from z, never changing.'
        : 'H(t) = ½(cos t σx + sin t σy): a field that turns around in the xy-plane.';
    }
    onSeg($('te-comp-h'), 'data-h', function (v) { mode = v; setDesc(); makeCurve(); update(); });
    setDesc(); makeCurve(); update();
  }

  /* ======================================================
     2. Norm keeper
     ====================================================== */
  function initNorm() {
    var root = $('te-norm'); if (!root) return;
    var sa = slider('te-norm-a', 2, update), sd = slider('te-norm-d', 2, update), sb = slider('te-norm-b', 2, update);
    var sg = slider('te-norm-g', 2, update), sk = slider('te-norm-k', 2, update);
    var plot = QW.plot($('te-norm-plot'), { x: [0, 10], y: [0, 1.2], xLabel: 't', yLabel: '', xTicks: 5, yTicks: 4, grid: true, series: [] });
    function update() {
      var a = sa.get(), d = sd.get(), b = sb.get(), g = sg.get(), k = sk.get();
      var Om = [a, -g, b, 0, b + k, 0, d, 0];
      var dt = 0.01;
      var X = mscale(mMinusI(Om), dt);           /* -i Omega dt */
      var X2 = mmul(X, X), X3 = mmul(X2, X), X4 = mmul(X3, X);
      var R = madd(madd(madd(madd(I2(), X), X2, 0.5), X3, 1 / 6), X4, 1 / 24);  /* one RK4 step */
      var v = [1, 0, 0, 0], nS = [], p1 = [], p2 = [], maxN = 1, minN = 1;
      for (var s = 0; s <= 1000; s++) {
        var q1 = v[0] * v[0] + v[1] * v[1], q2 = v[2] * v[2] + v[3] * v[3];
        if (s % 5 === 0) { nS.push([s * dt, q1 + q2]); p1.push([s * dt, q1]); p2.push([s * dt, q2]); }
        maxN = Math.max(maxN, q1 + q2); minN = Math.min(minN, q1 + q2);
        if (s < 1000) {
          v = [R[0] * v[0] - R[1] * v[1] + R[2] * v[2] - R[3] * v[3],
               R[0] * v[1] + R[1] * v[0] + R[2] * v[3] + R[3] * v[2],
               R[4] * v[0] - R[5] * v[1] + R[6] * v[2] - R[7] * v[3],
               R[4] * v[1] + R[5] * v[0] + R[6] * v[3] + R[7] * v[2]];
        }
      }
      var endN = nS[nS.length - 1][1];
      var top = Math.min(4, Math.max(1.2, maxN * 1.05));
      plot.set({
        y: [0, top],
        series: [
          { data: p1, color: 'accent2', width: 1.8 },
          { data: p2, color: 'diagram', width: 1.8 },
          { data: nS, color: 'accent', width: 3 }
        ],
        hlines: [{ y: 1, color: 'muted', dash: [4, 4] }]
      });
      var herm = Math.abs(g) < 1e-9 && Math.abs(k) < 1e-9;
      $('te-norm-herm').textContent = herm ? 'yes' : 'no';
      $('te-norm-end').textContent = endN > 999 ? endN.toExponential(2) : fx(endN, 3);
      var note = $('te-norm-note');
      if (herm) {
        note.className = 'widget-note';
        note.textContent = 'Ω is Hermitian, so Ω† − Ω = 0 and the norm stays exactly 1. The single probabilities |c₁|² and |c₂|² still move: only their sum is fixed.';
      } else {
        note.className = 'widget-note bad';
        var how = (maxN - 1 < 0.005 && 1 - minN < 0.005) ? 'stays 1 here only because this Ω never moves |1⟩ (its lower-left entry b + κ is 0); other start states would change length'
          : (maxN - 1 > 0.005 && 1 - minN > 0.005) ? 'swings up and down (between ' + fx(minN, 2) + ' and ' + fx(maxN, 2) + ')'
          : (maxN - 1 > 1 - minN ? 'grows' : 'leaks away');
        note.textContent = 'Ω† − Ω ≠ 0, so 𝕀 − iΩ dt is not unitary: the total probability ' + how + ' (norm ' + (endN > 999 ? endN.toExponential(2) : fx(endN, 3)) + ' at t = 10). Such an Ω cannot be a generator of time evolution.';
      }
    }
    $('te-norm-fix').addEventListener('click', function () { sg.set(0); sk.set(0); update(); });
    update();
  }

  /* ======================================================
     3. Compound it
     ====================================================== */
  function initCompound() {
    var cv = $('te-cmp-canvas'); if (!cv) return;
    var mode = 'steps';
    var sth = slider('te-cmp-th', 2, draw), sn = slider('te-cmp-n', -1, draw), sk = slider('te-cmp-k', -1, draw);
    function path() {
      var th = sth.get(), pts = [[1, 0]];
      if (mode === 'steps') {
        var N = sn.get(), re = 1, im = 0, sr = 1, si = -th / N;
        for (var k = 0; k < N; k++) {
          var nr = re * sr - im * si, ni = re * si + im * sr; re = nr; im = ni; pts.push([re, im]);
        }
      } else {
        var K = sk.get(), tr = 1, ti = 0, Sr = 1, Si = 0;
        for (var j = 1; j <= K; j++) {
          /* term *= (-i th) / j */
          var r2 = (ti * th) / j, i2 = (-tr * th) / j; tr = r2; ti = i2;
          Sr += tr; Si += ti; pts.push([Sr, Si]);
        }
      }
      return pts;
    }
    function draw() {
      $('te-cmp-nrow').hidden = mode !== 'steps';
      $('te-cmp-krow').hidden = mode === 'steps';
      var th = sth.get(), pts = path(), end = pts[pts.length - 1];
      var er = Math.cos(th), ei = -Math.sin(th);
      var err = Math.hypot(end[0] - er, end[1] - ei), mod = Math.hypot(end[0], end[1]);
      $('te-cmp-val').textContent = cfmt(end[0], end[1], 3);
      $('te-cmp-mod').textContent = mod > 999 ? mod.toExponential(2) : fx(mod, 4);
      $('te-cmp-err').textContent = err > 999 ? err.toExponential(2) : fx(err, 4);
      $('te-cmp-formula').textContent = mode === 'steps'
        ? 'Multiply N = ' + sn.get() + ' equal steps (1 − iθ/N). Each step has length √(1 + θ²/N²) = ' + fx(Math.sqrt(1 + th * th / (sn.get() * sn.get())), 4) + '.'
        : 'Add the terms (−iθ)ᵏ/k! for k = 0 … ' + sk.get() + '.';
      var note = $('te-cmp-note');
      note.textContent = err < 0.01 ? 'Within 0.01 of the exact point e^{−iθ}: the limit is (almost) reached.'
        : (mode === 'steps' ? 'Too few steps: the path spirals outwards, off the unit circle. Increase N.' : 'Too few terms: the partial sums have not settled yet. Increase K.');
      note.textContent = note.textContent.replace('e^{−iθ}', 'e^(−iθ)');

      var g = prep(cv); if (!g) return;
      var ctx = g.ctx, w = g.w, h = g.h;
      var R = 1.25;
      pts.forEach(function (p) { R = Math.max(R, Math.abs(p[0]) * 1.08, Math.abs(p[1]) * 1.08); });
      var cx = w / 2, cy = h / 2, sc = (Math.min(w, h) / 2 - 14) / R;
      function X(x) { return cx + x * sc; } function Y(y) { return cy - y * sc; }
      ctx.lineWidth = 1; ctx.strokeStyle = col('line');
      ctx.beginPath(); ctx.moveTo(8, cy); ctx.lineTo(w - 8, cy); ctx.moveTo(cx, 6); ctx.lineTo(cx, h - 6); ctx.stroke();
      ctx.fillStyle = col('muted'); ctx.font = '12px system-ui, sans-serif';
      ctx.fillText('Re', w - 26, cy - 6); ctx.fillText('Im', cx + 6, 16);
      ctx.strokeStyle = col('muted'); ctx.setLineDash([4, 4]);
      ctx.beginPath(); ctx.arc(cx, cy, sc, 0, 2 * Math.PI); ctx.stroke(); ctx.setLineDash([]);
      /* exact arc from 1 to e^{-i th} (clockwise) */
      ctx.strokeStyle = col('accent'); ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(cx, cy, sc, 0, th, false); ctx.stroke();
      /* path */
      ctx.strokeStyle = col('accent2'); ctx.lineWidth = 1.8;
      ctx.beginPath(); pts.forEach(function (p, i) { if (i) ctx.lineTo(X(p[0]), Y(p[1])); else ctx.moveTo(X(p[0]), Y(p[1])); }); ctx.stroke();
      ctx.fillStyle = col('accent2');
      if (pts.length < 220) pts.forEach(function (p) { ctx.beginPath(); ctx.arc(X(p[0]), Y(p[1]), 2.4, 0, 2 * Math.PI); ctx.fill(); });
      ctx.beginPath(); ctx.arc(X(end[0]), Y(end[1]), 5.5, 0, 2 * Math.PI); ctx.fill();
      ctx.fillStyle = col('accent');
      ctx.beginPath(); ctx.arc(X(er), Y(ei), 6, 0, 2 * Math.PI); ctx.fill();
      ctx.font = '13px system-ui, sans-serif';
      var lx = X(er) + (er >= 0 ? 9 : -62), ly = Y(ei) + (ei >= 0 ? -9 : 18);
      ctx.fillText('e^(−iθ)', lx, ly);
    }
    onSeg($('te-cmp-mode'), 'data-m', function (v) { mode = v; draw(); });
    watch(cv, draw);
    draw();
  }

  /* ======================================================
     4. Two-level evolution
     ====================================================== */
  function initTwo() {
    var root = $('te-two'); if (!root) return;
    var start = 'one', t = 0, playing = false, last = 0, raf = 0;
    var se = slider('te-two-e', 2, function () { stop(); refresh(); });
    var sdl = slider('te-two-d', 2, function () { stop(); refresh(); });
    var st = slider('te-two-t', 2, function () { t = st.get(); show(); });
    var TMAX = 12.57;
    var plot = QW.plot($('te-two-plot'), { x: [0, TMAX], y: [0, 1], xLabel: 't', yLabel: '|c₁|²', xTicks: 6, yTicks: 2, grid: true, series: [] });
    var dials = $('te-two-dials');
    var sys = null;
    function system() {
      var e = se.get(), d = sdl.get(), R = Math.hypot(e, d);
      var up, dn;
      if (R < 1e-12) { up = [1, 0]; dn = [0, 1]; }
      else { var ph = Math.atan2(d, e); up = [Math.cos(ph / 2), Math.sin(ph / 2)]; dn = [-Math.sin(ph / 2), Math.cos(ph / 2)]; }
      var psi0;
      if (start === 'one') psi0 = [1, 0, 0, 0];
      else if (start === 'sup') psi0 = [Math.SQRT1_2, 0, Math.SQRT1_2, 0];
      else psi0 = [dn[0], 0, dn[1], 0];
      /* energy amplitudes a_pm = <pm|psi0> (eigenvectors are real) */
      var ap = [up[0] * psi0[0] + up[1] * psi0[2], up[0] * psi0[1] + up[1] * psi0[3]];
      var am = [dn[0] * psi0[0] + dn[1] * psi0[2], dn[0] * psi0[1] + dn[1] * psi0[3]];
      return { e: e, d: d, R: R, up: up, dn: dn, ap: ap, am: am };
    }
    function state(tt) {
      var s = sys, c = Math.cos(s.R * tt), sn = Math.sin(s.R * tt);
      /* a+(t) = a+ e^{-iRt}, a-(t) = a- e^{+iRt} */
      var apt = [s.ap[0] * c + s.ap[1] * sn, s.ap[1] * c - s.ap[0] * sn];
      var amt = [s.am[0] * c - s.am[1] * sn, s.am[1] * c + s.am[0] * sn];
      var c1 = [apt[0] * s.up[0] + amt[0] * s.dn[0], apt[1] * s.up[0] + amt[1] * s.dn[0]];
      var c2 = [apt[0] * s.up[1] + amt[0] * s.dn[1], apt[1] * s.up[1] + amt[1] * s.dn[1]];
      return { c1: c1, c2: c2, ap: apt, am: amt };
    }
    var curve = [];
    function refresh() {
      sys = system();
      curve = [];
      for (var k = 0; k <= 500; k++) { var tt = TMAX * k / 500, z = state(tt); curve.push([tt, z.c1[0] * z.c1[0] + z.c1[1] * z.c1[1]]); }
      $('te-two-en').textContent = '±' + QW.fmt(sys.R, 2);
      $('te-two-per').textContent = sys.R > 1e-9 ? fx(Math.PI / sys.R, 2) : '∞';
      var note = $('te-two-note');
      if (sys.R < 1e-9) note.textContent = 'H = 0: nothing at all happens.';
      else if (start === 'eig') note.textContent = 'An energy eigenket: only one energy arrow is non-zero and it just turns. Every probability stays fixed — a stationary state.';
      else if (sys.d < 1e-9) note.textContent = 'Δ = 0: |1⟩ and |2⟩ are themselves energy eigenkets, so only phases turn and no probability moves.';
      else note.textContent = 'The energy arrows keep their lengths and only turn, at speeds E₊ and E₋. Their changing relative phase moves probability between |1⟩ and |2⟩, repeating every 2π/(E₊ − E₋) = ' + fx(Math.PI / sys.R, 2) + '.';
      show();
    }
    function dial(ctx, x0, y0, r, z, label, color) {
      ctx.strokeStyle = col('line'); ctx.lineWidth = 1;
      ctx.beginPath(); ctx.arc(x0, y0, r, 0, 2 * Math.PI); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(x0 - r, y0); ctx.lineTo(x0 + r, y0); ctx.moveTo(x0, y0 - r); ctx.lineTo(x0, y0 + r); ctx.stroke();
      var ex = x0 + z[0] * r, ey = y0 - z[1] * r, L = Math.hypot(ex - x0, ey - y0);
      ctx.strokeStyle = col(color); ctx.fillStyle = col(color); ctx.lineWidth = 2.6;
      ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(ex, ey); ctx.stroke();
      if (L > 4) {
        var ang = Math.atan2(ey - y0, ex - x0), hs = Math.min(8, L * 0.5);
        ctx.beginPath(); ctx.moveTo(ex, ey);
        ctx.lineTo(ex - hs * Math.cos(ang - 0.45), ey - hs * Math.sin(ang - 0.45));
        ctx.lineTo(ex - hs * Math.cos(ang + 0.45), ey - hs * Math.sin(ang + 0.45));
        ctx.closePath(); ctx.fill();
      }
      ctx.fillStyle = col('ink'); ctx.font = '12px system-ui, sans-serif'; ctx.textAlign = 'center';
      ctx.fillText(label, x0, y0 + r + 15); ctx.textAlign = 'left';
    }
    function drawDials() {
      if (!sys) return;
      var g = prep(dials); if (!g) return;
      var z = state(t), ctx = g.ctx;
      var r = Math.max(14, Math.min(g.w / 8 - 6, (g.h - 40) / 2));
      var y0 = 8 + r;
      var xs = [g.w / 8, 3 * g.w / 8, 5 * g.w / 8, 7 * g.w / 8];
      dial(ctx, xs[0], y0, r, z.c1, 'c₁', 'accent2');
      dial(ctx, xs[1], y0, r, z.c2, 'c₂', 'diagram');
      dial(ctx, xs[2], y0, r, z.am, 'a₋ (E₋)', 'accent');
      dial(ctx, xs[3], y0, r, z.ap, 'a₊ (E₊)', 'accent');
      ctx.strokeStyle = col('line'); ctx.beginPath(); ctx.moveTo(g.w / 2, 4); ctx.lineTo(g.w / 2, g.h - 4); ctx.stroke();
    }
    function show() {
      if (!sys) return;
      var z = state(t);
      var p1 = z.c1[0] * z.c1[0] + z.c1[1] * z.c1[1], p2 = z.c2[0] * z.c2[0] + z.c2[1] * z.c2[1];
      $('te-two-p1').textContent = QW.fmt(p1, 2); $('te-two-p2').textContent = QW.fmt(p2, 2);
      $('te-two-b1').style.width = (100 * p1).toFixed(1) + '%'; $('te-two-b2').style.width = (100 * p2).toFixed(1) + '%';
      $('te-two-norm').textContent = QW.fmt(p1 + p2, 3);
      st.set(t);
      plot.set({ series: [{ data: curve, color: 'accent2', width: 2.2 }], vlines: [{ x: t, color: 'muted', dash: [4, 4] }], points: [{ x: t, y: p1, r: 4.5, color: 'accent2' }] });
      drawDials();
    }
    function frame(ts) {
      if (!playing) return;
      var dt = last ? Math.min(0.05, (ts - last) / 1000) : 0; last = ts;
      t += dt * 1.2;
      if (t >= TMAX) { t = TMAX; stop(); }
      show();
      if (playing) raf = requestAnimationFrame(frame);
    }
    function stop() { playing = false; last = 0; if (raf) cancelAnimationFrame(raf); raf = 0; $('te-two-play').textContent = 'Play'; }
    $('te-two-play').addEventListener('click', function () {
      if (playing) { stop(); return; }
      if (t >= TMAX - 1e-6) t = 0;
      playing = true; last = 0; this.textContent = 'Pause'; raf = requestAnimationFrame(frame);
    });
    $('te-two-reset').addEventListener('click', function () { stop(); t = 0; show(); });
    onSeg($('te-two-start'), 'data-s', function (v) { start = v; stop(); t = 0; refresh(); });
    watch(dials, drawDials);
    refresh();
  }

  /* ======================================================
     5. Dyson explorer
     ====================================================== */
  function initDyson() {
    var root = $('te-dys'); if (!root) return;
    var preset = 'xy', NMAX = 8, M = 800;
    var sw = slider('te-dys-w', 2, compute), sT = slider('te-dys-T', 2, compute), sn = slider('te-dys-n', -1, show);
    var plot = QW.plot($('te-dys-plot'), { x: [0, 2], y: [-1.2, 1.2], xLabel: 't', yLabel: '⟨σz⟩', xTicks: 4, yTicks: 4, grid: true, series: [] });
    var DESC = {
      xy: 'Field along x for the first half, then along y. Each half turns the spin by ωT/2.',
      yx: 'Field along y for the first half, then along x.',
      rot: 'Field of fixed strength that turns from x to y: angle πt/T in the xy-plane.',
      ramp: 'Field always along x, strength growing steadily from 0 to 2ω (case 2).'
    };
    function hvec(t, w, T) {
      var a = w / 2;
      if (preset === 'xy') return t < T / 2 ? [a, 0, 0] : [0, a, 0];
      if (preset === 'yx') return t < T / 2 ? [0, a, 0] : [a, 0, 0];
      if (preset === 'rot') { var f = Math.PI * t / T; return [a * Math.cos(f), a * Math.sin(f), 0]; }
      return [w * t / T, 0, 0];
    }
    var res = null;
    function compute() {
      var w = sw.get(), T = sT.get(), dt = T / M;
      var hm = [];
      for (var k = 0; k < M; k++) hm.push(hvec((k + 0.5) * dt, w, T));
      /* exact: product of midpoint exponentials (exact for piecewise-constant fields) */
      var Ue = [I2()];
      for (k = 0; k < M; k++) Ue.push(mmul(expP(hm[k], dt), Ue[k]));
      /* naive: exp(-i * integral of H) */
      var Un = [I2()], acc = [0, 0, 0];
      for (k = 0; k < M; k++) { acc = [acc[0] + hm[k][0] * dt, acc[1] + hm[k][1] * dt, acc[2] + hm[k][2] * dt]; Un.push(expP(acc, 1)); }
      /* Dyson terms: T_n(t) = -i * integral_0^t H(t1) T_{n-1}(t1) dt1 */
      var terms = [], prev = [];
      for (k = 0; k <= M; k++) prev.push(I2());
      terms.push(prev);
      var Hm = hm.map(hmat);
      for (var n = 1; n <= NMAX; n++) {
        var cur = [Z2()];
        for (k = 0; k < M; k++) {
          var avg = mscale(madd(prev[k], prev[k + 1]), 0.5);
          cur.push(madd(cur[k], mMinusI(mmul(Hm[k], avg)), dt));
        }
        terms.push(cur); prev = cur;
      }
      var sums = [terms[0]];
      for (n = 1; n <= NMAX; n++) {
        var s = [];
        for (k = 0; k <= M; k++) s.push(madd(sums[n - 1][k], terms[n][k]));
        sums.push(s);
      }
      res = { w: w, T: T, dt: dt, Ue: Ue, Un: Un, sums: sums };
      show();
    }
    function zcurve(list) {
      var out = [], step = M / 200;
      for (var k = 0; k <= M; k += step) { var b = bloch(col0(list[k])); out.push([k * res.dt, Math.max(-1.6, Math.min(1.6, b.z))]); }
      return out;
    }
    function row(label, b, cls) {
      return '<tr' + (cls ? ' class="' + cls + '"' : '') + '><td>' + label + '</td><td>' + fx(b.x, 3) + '</td><td>' + fx(b.y, 3) + '</td><td>' + fx(b.z, 3) + '</td><td>' + fx(b.n, 3) + '</td></tr>';
    }
    function show() {
      if (!res) return;
      var n = sn.get(), Uex = res.Ue[M];
      $('te-dys-desc').textContent = DESC[preset];
      var html = '', errs = [];
      for (var m = 0; m <= NMAX; m++) errs.push(maxdiff(res.sums[m][M], Uex));
      var big = Math.max.apply(null, errs.concat([1e-9]));
      for (m = 0; m <= NMAX; m++) {
        var e = errs[m];
        var wpc = Math.max(0.5, 100 * Math.min(1, e / big));
        html += '<tr' + (m === n ? ' class="te-on"' : '') + '><td>order ' + m + (m === 0 ? ' (just 𝕀)' : '') + '</td><td>' + (e < 1e-4 ? e.toExponential(1) : fx(e, 4)) + '</td><td style="width:40%"><div class="te-bar" style="width:' + wpc.toFixed(1) + '%"></div></td></tr>';
      }
      var en = maxdiff(res.Un[M], Uex);
      html += '<tr><td>naive  e^(−i∫H)</td><td>' + (en < 1e-4 ? en.toExponential(1) : fx(en, 4)) + '</td><td></td></tr>';
      $('te-dys-table').querySelector('tbody').innerHTML = html;
      var be = bloch(col0(Uex)), bn = bloch(col0(res.sums[n][M])), bv = bloch(col0(res.Un[M]));
      $('te-dys-bloch').querySelector('tbody').innerHTML = row('exact', be) + row('order ' + n, bn, 'te-on') + row('naive', bv);
      var note = $('te-dys-note');
      if (preset === 'ramp') note.textContent = 'All H(t) point along x, so they commute: the naive exponential is exact here (error ' + (en < 1e-4 ? en.toExponential(1) : fx(en, 4)) + ').';
      else if (en > 0.01) note.textContent = 'The H(t) do not commute, so the naive exponential is wrong (error ' + fx(en, 3) + '). The time-ordered Dyson series converges to the exact answer as the order grows.';
      else note.textContent = 'The field is too weak or too short for the ordering to matter much here; raise ω or T.';
      plot.set({
        x: [0, res.T],
        series: [
          { data: zcurve(res.Un), color: 'muted', width: 1.8, dash: [5, 4] },
          { data: zcurve(res.sums[n]), color: 'accent2', width: 2 },
          { data: zcurve(res.Ue), color: 'accent', width: 2.6 }
        ]
      });
    }
    onSeg($('te-dys-p'), 'data-p', function (v) { preset = v; compute(); });
    compute();
  }

  function redrawAll() { redrawers.forEach(function (f) { f(); }); }

  function init() {
    if (!window.QW || !QW.plot) return;
    initComp(); initNorm(); initCompound(); initTwo(); initDyson();
    if (window.MutationObserver) new MutationObserver(redrawAll).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    if (window.matchMedia) {
      var mq = window.matchMedia('(prefers-color-scheme: dark)');
      if (mq.addEventListener) mq.addEventListener('change', redrawAll);
    }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
