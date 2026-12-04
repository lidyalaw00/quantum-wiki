/* ==========================================================
   Quantum Wiki · Chapter 2.3 · Time–energy uncertainty
   Widgets (units hbar = 1):
     te-ca  Correlation amplitude explorer (C(t) disc + survival probability)
     te-mt  Mandelstam–Tamm checker for a precessing spin (H = omega S_z, omega = 1)
     te-ql  Beat the speed limit (4 levels, MT and ML bounds, 3 missions)
   ========================================================== */
(function () {
  'use strict';

  var TAU = 2 * Math.PI;
  function $(id) { return document.getElementById(id); }
  function col(name) { return QW.color(name); }
  function nice(s) { return String(s).replace(/-/g, '−'); }
  function fx(v, d) { return nice(QW.fmt(v, d)); }
  function pressGroup(group, fn) {
    Array.prototype.forEach.call(group.querySelectorAll('button'), function (b) {
      b.setAttribute('aria-pressed', fn(b) ? 'true' : 'false');
    });
  }

  /* ---------- physics helpers ---------- */
  // C(t) = sum_k w_k exp(-i E_k t)  (hbar = 1). Returns [re, im].
  function corr(E, w, t) {
    var re = 0, im = 0;
    for (var k = 0; k < E.length; k++) {
      if (!w[k]) continue;
      re += w[k] * Math.cos(E[k] * t);
      im -= w[k] * Math.sin(E[k] * t);
    }
    return [re, im];
  }
  function surv(E, w, t) { var c = corr(E, w, t); return c[0] * c[0] + c[1] * c[1]; }
  function moments(E, w) {
    var m = 0, m2 = 0;
    for (var k = 0; k < E.length; k++) { m += w[k] * E[k]; m2 += w[k] * E[k] * E[k]; }
    return { mean: m, sigma: Math.sqrt(Math.max(0, m2 - m * m)) };
  }
  function normalise(w) {
    var s = w.reduce(function (a, b) { return a + b; }, 0);
    return s > 0 ? w.map(function (x) { return x / s; }) : w.slice();
  }
  // Bound cos^2(sigma t) on [0, pi/(2 sigma)], then 0.
  function boundF(sig) {
    return function (t) {
      if (!(sig > 0)) return 1;
      return sig * t <= Math.PI / 2 ? Math.pow(Math.cos(sig * t), 2) : NaN;
    };
  }

  /* simple seeded random for the slide model */
  var seed = 7;
  function rnd() { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; }

  /* =========================================================
     1. Correlation amplitude explorer
     ========================================================= */
  (function () {
    var root = $('te-ca');
    if (!root) return;
    var presetG = $('te-ca-preset');
    var wS = $('te-ca-w'), gS = $('te-ca-gap'), nS = $('te-ca-n'), sS = $('te-ca-s'), tS = $('te-ca-t');
    var disc = $('te-ca-disc');
    var preset = 'two', E = [], w = [], T = 1, sig = 0, slideW = null;
    var anim = null;

    function rollSlide() {
      slideW = [];
      for (var k = 0; k < 50; k++) slideW.push(rnd());
      slideW = normalise(slideW);
    }
    rollSlide();

    function build() {
      var k;
      E = []; w = [];
      if (preset === 'eig') { E = [1]; w = [1]; T = 4 * Math.PI; }
      else if (preset === 'two') {
        var p = +wS.value, gap = +gS.value;
        E = [0, gap]; w = [p, 1 - p];
        T = 2 * TAU / gap;
      } else if (preset === 'ladder') {
        var n = +nS.value;
        for (k = 0; k < n; k++) { E.push(k); w.push(1 / n); }
        T = 1.15 * TAU;
      } else if (preset === 'gauss') {
        var s = +sS.value, N = 301, Ebar = 2;
        for (k = 0; k < N; k++) {
          var e = Ebar - 5 * s + 10 * s * k / (N - 1);
          E.push(e); w.push(Math.exp(-Math.pow(e - Ebar, 2) / (2 * s * s)));
        }
        w = normalise(w);
        T = 5 / s;
      } else {
        for (k = 1; k <= 50; k++) E.push(k * Math.PI);
        w = slideW.slice();
        T = 2.2;
      }
      sig = moments(E, w).sigma;
      tS.max = T.toFixed(3);
      tS.step = (T / 2000).toFixed(5);
      if (+tS.value > T) tS.value = T;
      $('te-ca-two').hidden = preset !== 'two';
      $('te-ca-ladder').hidden = preset !== 'ladder';
      $('te-ca-gauss').hidden = preset !== 'gauss';
      $('te-ca-slide').hidden = preset !== 'slide';
      $('te-ca-w-o').textContent = fx(+wS.value, 2);
      $('te-ca-gap-o').textContent = fx(+gS.value, 1);
      $('te-ca-n-o').textContent = nS.value;
      $('te-ca-s-o').textContent = fx(+sS.value, 2);
      buildPlotData();
      update();
    }

    var curve = [], reCurve = [];
    function buildPlotData() {
      var n = preset === 'slide' ? 3000 : 800;
      curve = []; reCurve = [];
      for (var i = 0; i <= n; i++) {
        var t = T * i / n, c = corr(E, w, t);
        curve.push([t, c[0] * c[0] + c[1] * c[1]]);
        reCurve.push([t, c[0]]);
      }
    }

    var plot = QW.plot($('te-ca-plot'), { x: [0, 1], y: [0, 1.05], xLabel: 't  (units ħ/ε)', yTicks: 4, legend: true });

    function update() {
      var t = +tS.value;
      $('te-ca-t-o').textContent = fx(t, T > 20 ? 1 : 2);
      var c = corr(E, w, t), p = c[0] * c[0] + c[1] * c[1];
      var series = [{ data: curve, color: 'accent', fill: preset !== 'slide', label: '|C|²' }];
      if (preset === 'slide') series.push({ data: reCurve, color: 'accent2', width: 1.4, label: 'Re C' });
      if (sig > 1e-9) series.push({ f: boundF(sig), color: 'muted', dash: [5, 4], width: 1.6, label: 'bound', samples: 600 });
      var vl = [{ x: t, color: 'ink', dash: [2, 3] }];
      if (sig > 1e-9 && 1 / sig < T) vl.push({ x: 1 / sig, color: 'good', dash: [], width: 1.8 });
      plot.set({ x: [0, T], y: preset === 'slide' ? [-0.5, 1.05] : [0, 1.05], series: series, vlines: vl, points: [{ x: t, y: p, r: 4, color: 'accent' }] });

      $('te-ca-now').textContent = fx(p, 3);
      $('te-ca-sig').textContent = sig > 1e-9 ? fx(sig, 3) : '0';
      $('te-ca-tau').textContent = sig > 1e-9 ? fx(1 / sig, 3) : '∞';
      $('te-ca-qsl').textContent = sig > 1e-9 ? fx(Math.PI / (2 * sig), 3) : '∞';
      var note;
      if (preset === 'eig') note = 'One energy only: σ_H = 0, the arrow just turns and |C|² stays 1. A stationary state never changes.';
      else if (preset === 'two') {
        var a = +wS.value, mn = Math.pow(2 * a - 1, 2);
        if (mn > 1 - 1e-6) note = 'All weight on one level: this is an energy eigenstate, σ_H = 0, and |C|² stays 1.';
        else note = 'Two levels: |C|² swings between 1 and (|c₁|² − |c₂|²)² = ' + fx(mn, 3) + '. ' +
          (mn < 1e-6 ? 'Equal weights: it reaches 0 at t = π/(E₂ − E₁) = ' + fx(Math.PI / +gS.value, 3) + ', exactly the speed limit π/(2σ_H).' : 'Unequal weights: it never becomes orthogonal.');
      } else if (preset === 'ladder') note = 'Equal ladder of ' + nS.value + ' levels: the arrows close into a polygon (|C| = 0) at t = 2π/N = ' + fx(TAU / +nS.value, 3) + ' and all line up again at t = 2π (a revival).';
      else if (preset === 'gauss') note = 'Quasi-continuous Gaussian spread: |C|² = exp(−σ_H² t²) falls to 1/e ≈ 0.368 at t = 1/σ_H = ' + fx(1 / sig, 3) + '. Here |C(1/σ_H)|² = ' + fx(surv(E, w, 1 / sig), 3) + '.';
      else note = 'Slide model: 50 levels E_k = kπ with random weights. Strong cancellation within a few hundredths, irregular wiggles after, and a full revival at t = 2 because the levels are equally spaced.';
      $('te-ca-note').textContent = note;
      drawDisc(t, c);
    }

    function drawDisc(t, c) {
      var W = disc.clientWidth, H = disc.clientHeight;
      if (!W || !H) return;
      var dpr = window.devicePixelRatio || 1;
      if (disc.width !== Math.round(W * dpr) || disc.height !== Math.round(H * dpr)) { disc.width = Math.round(W * dpr); disc.height = Math.round(H * dpr); }
      var g = disc.getContext('2d');
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      g.clearRect(0, 0, W, H);
      var R = Math.min(W, H) / 2 - 16, cx = W / 2, cy = H / 2;
      function X(re) { return cx + R * re; }
      function Y(im) { return cy - R * im; }
      var font = getComputedStyle(document.body).fontFamily;
      g.font = '12px ' + font;
      // axes and unit circle
      g.strokeStyle = col('line'); g.lineWidth = 1;
      g.beginPath(); g.moveTo(cx - R - 8, cy); g.lineTo(cx + R + 8, cy); g.moveTo(cx, cy - R - 8); g.lineTo(cx, cy + R + 8); g.stroke();
      g.strokeStyle = col('muted'); g.lineWidth = 1.2;
      g.beginPath(); g.arc(cx, cy, R, 0, TAU); g.stroke();
      g.fillStyle = col('muted'); g.textAlign = 'left'; g.textBaseline = 'bottom';
      g.fillText('Re', cx + R - 14, cy - 3); g.fillText('Im', cx + 4, cy - R + 4);
      // trajectory so far
      var n = Math.max(2, Math.min(1500, Math.round(600 * t / T) + 2));
      g.strokeStyle = col('accent'); g.globalAlpha = 0.45; g.lineWidth = 1.4;
      g.beginPath();
      for (var i = 0; i <= n; i++) {
        var cc = corr(E, w, t * i / n);
        if (i === 0) g.moveTo(X(cc[0]), Y(cc[1])); else g.lineTo(X(cc[0]), Y(cc[1]));
      }
      g.stroke(); g.globalAlpha = 1;
      // phasor chain
      if (E.length <= 60) {
        var re = 0, im = 0;
        g.lineWidth = 2.4; g.lineCap = 'round';
        for (var k = 0; k < E.length; k++) {
          if (!w[k]) continue;
          var nr = re + w[k] * Math.cos(E[k] * t), ni = im - w[k] * Math.sin(E[k] * t);
          g.strokeStyle = col(k % 2 ? 'accent2' : 'diagram');
          g.beginPath(); g.moveTo(X(re), Y(im)); g.lineTo(X(nr), Y(ni)); g.stroke();
          re = nr; im = ni;
        }
      }
      // resultant
      g.setLineDash([4, 3]); g.strokeStyle = col('ink'); g.lineWidth = 1.3;
      g.beginPath(); g.moveTo(cx, cy); g.lineTo(X(c[0]), Y(c[1])); g.stroke(); g.setLineDash([]);
      g.fillStyle = col('accent');
      g.beginPath(); g.arc(X(c[0]), Y(c[1]), 5, 0, TAU); g.fill();
      g.fillStyle = col('ink'); g.textAlign = 'left'; g.textBaseline = 'top';
      g.fillText('C(t)', Math.min(W - 34, X(c[0]) + 7), Y(c[1]) + 4);
    }
    if (window.ResizeObserver) new ResizeObserver(function () { update(); }).observe(disc);
    if (window.MutationObserver) new MutationObserver(function () { update(); }).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });

    function stop() { if (anim) cancelAnimationFrame(anim); anim = null; $('te-ca-play').textContent = 'Play'; }
    function play() {
      if (anim) { stop(); return; }
      if (+tS.value >= T * 0.999) tS.value = 0;
      $('te-ca-play').textContent = 'Pause';
      var last = null;
      function step(ts) {
        if (last === null) last = ts;
        var dt = (ts - last) / 1000; last = ts;
        var nt = +tS.value + dt * T / 8;
        if (nt >= T) { tS.value = T; update(); stop(); return; }
        tS.value = nt; update();
        anim = requestAnimationFrame(step);
      }
      anim = requestAnimationFrame(step);
    }

    presetG.addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b) return;
      preset = b.getAttribute('data-p');
      pressGroup(presetG, function (x) { return x === b; });
      stop(); tS.value = 0; build();
    });
    [wS, gS, nS, sS].forEach(function (s) { s.addEventListener('input', build); });
    tS.addEventListener('input', function () { stop(); update(); });
    $('te-ca-play').addEventListener('click', play);
    $('te-ca-reset').addEventListener('click', function () { stop(); tS.value = 0; update(); });
    $('te-ca-reroll').addEventListener('click', function () { rollSlide(); build(); });
    build();
  })();

  /* =========================================================
     2. Mandelstam–Tamm checker: H = omega S_z (omega = hbar = 1)
     ========================================================= */
  (function () {
    var root = $('te-mt');
    if (!root) return;
    var thS = $('te-mt-th'), phS = $('te-mt-ph'), alS = $('te-mt-al'), tS = $('te-mt-t'), presetG = $('te-mt-preset');
    var T = 4 * Math.PI, CAP = 4;
    var pAvg = QW.plot($('te-mt-avg'), { x: [0, T], y: [-0.75, 0.8], yTicks: 4, legend: true });
    var pRat = QW.plot($('te-mt-ratio'), { x: [0, T], y: [0, 4.2], yTicks: 4, xLabel: 't  (units 1/ω)' });

    // all quantities in units hbar = omega = 1
    function quant(th, ph, al, t) {
      var st = Math.sin(th), ps = ph + t;
      var r = [st * Math.cos(ps), st * Math.sin(ps), Math.cos(th)];
      var m = [Math.sin(al), 0, Math.cos(al)];
      var f = m[0] * r[0] + m[2] * r[2];
      var zr = [-r[1], r[0], 0];                // z-hat cross r
      var rate = 0.5 * (m[0] * zr[0] + m[1] * zr[1]);
      return { avg: 0.5 * f, sA: 0.5 * Math.sqrt(Math.max(0, 1 - f * f)), rate: rate, sH: 0.5 * st };
    }
    function ratio(q) {
      var ar = Math.abs(q.rate);
      if (ar < 1e-12) return (q.sA * q.sH < 1e-12) ? NaN : Infinity;
      return q.sA * q.sH / (0.5 * ar);
    }

    function update() {
      var th = +thS.value * Math.PI / 180, ph = +phS.value * Math.PI / 180, al = +alS.value * Math.PI / 180, t = +tS.value;
      $('te-mt-th-o').textContent = thS.value + '°';
      $('te-mt-ph-o').textContent = phS.value + '°';
      $('te-mt-al-o').textContent = alS.value + '°';
      $('te-mt-t-o').textContent = fx(t, 2);
      var avg = [], up = [], dn = [], rat = [], N = 600, minR = Infinity;
      for (var i = 0; i <= N; i++) {
        var tt = T * i / N, q = quant(th, ph, al, tt);
        avg.push([tt, q.avg]); up.push([tt, q.avg + q.sA]); dn.push([tt, q.avg - q.sA]);
        var R = ratio(q);
        if (isFinite(R) && R < minR) minR = R;
        rat.push([tt, isFinite(R) ? Math.min(R, CAP) : (R === Infinity ? CAP : NaN)]);
      }
      var q0 = quant(th, ph, al, t), R0 = ratio(q0);
      pAvg.set({ series: [
        { data: up, color: 'accent2', width: 1.3, dash: [4, 3], label: '⟨A⟩ ± σ_A' },
        { data: dn, color: 'accent2', width: 1.3, dash: [4, 3] },
        { data: avg, color: 'accent', label: '⟨A⟩' }
      ], vlines: [{ x: t, color: 'ink', dash: [2, 3] }], points: [{ x: t, y: q0.avg, r: 4, color: 'accent' }] });
      pRat.set({ series: [{ data: rat, color: 'accent' }], hlines: [{ y: 1, color: 'bad', dash: [5, 4], width: 1.6 }], vlines: [{ x: t, color: 'ink', dash: [2, 3] }] });

      $('te-mt-sh').textContent = fx(q0.sH, 3);
      $('te-mt-sa').textContent = fx(q0.sA, 3);
      $('te-mt-rate').textContent = fx(Math.abs(q0.rate), 3);
      var ar = Math.abs(q0.rate);
      $('te-mt-dt').textContent = ar < 1e-12 ? (q0.sA < 1e-12 ? '0/0' : '∞') : fx(q0.sA / ar, 3);
      var big = $('te-mt-big'), note;
      if (q0.sH < 1e-9) { big.textContent = '–'; note = 'σ_H = 0: the spin is an energy eigenstate (along ±z). Nothing changes, so ⟨A⟩ is flat for every A.'; }
      else if (isNaN(R0)) { big.textContent = '0/0'; note = 'At this instant both σ_A and the rate are zero (the spin points along ±m̂). Move t slightly: the ratio is still ≥ 1 nearby.'; }
      else if (!isFinite(R0)) { big.textContent = '∞'; note = 'd⟨A⟩/dt = 0 right now' + (Math.abs(Math.sin(al)) < 1e-9 ? ': A = S_z commutes with H, so ⟨A⟩ never changes (a constant of motion).' : ' (a turning point of ⟨A⟩), so Δt_A is infinite at this instant.'); }
      else {
        big.textContent = fx(R0, 3);
        note = Math.abs(R0 - 1) < 2e-3 ? 'Ratio = 1: the Mandelstam–Tamm bound is saturated right now.' : 'Ratio > 1: ⟨A⟩ moves more slowly than the limit allows.';
      }
      if (isFinite(minR) && q0.sH > 1e-9) note += ' Smallest ratio over the plotted time: ' + fx(minR, 3) + '.';
      $('te-mt-note').textContent = note;
    }

    presetG.addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b) return;
      var p = b.getAttribute('data-p');
      if (p === 'sat') { thS.value = 90; phS.value = 0; alS.value = 90; }
      else if (p === 'tilt') { thS.value = 45; phS.value = 0; alS.value = 90; }
      else { thS.value = 90; phS.value = 0; alS.value = 0; }
      pressGroup(presetG, function (x) { return x === b; });
      update();
    });
    [thS, phS, alS].forEach(function (s) { s.addEventListener('input', function () { pressGroup(presetG, function () { return false; }); update(); }); });
    tS.addEventListener('input', update);
    update();
  })();

  /* =========================================================
     3. Beat the speed limit (levels E = 0,1,2,3)
     ========================================================= */
  (function () {
    var root = $('te-ql');
    if (!root) return;
    var E = [0, 1, 2, 3], T = TAU, THR = 1e-3;
    var sl = [0, 1, 2, 3].map(function (k) { return $('te-ql-w' + k); });
    var presetG = $('te-ql-preset');
    var done = { 1: false, 2: false, 3: false };
    var plot = QW.plot($('te-ql-plot'), { x: [0, T], y: [0, 1.05], yTicks: 4, xLabel: 't  (units ħ/ε)', legend: true });

    // first orthogonal time: first local minimum of p with p < THR, refined by golden-section search
    function firstOrth(w) {
      var N = 4000, prev = surv(E, w, 0), cur = surv(E, w, T / N);
      for (var i = 1; i < N; i++) {
        var nxt = surv(E, w, T * (i + 1) / N);
        if (cur <= prev && cur <= nxt && cur < 0.05) {
          var a = T * (i - 1) / N, b = T * (i + 1) / N, gr = (Math.sqrt(5) - 1) / 2;
          for (var j = 0; j < 60; j++) {
            var c1 = b - gr * (b - a), c2 = a + gr * (b - a);
            if (surv(E, w, c1) < surv(E, w, c2)) b = c2; else a = c1;
          }
          var tm = (a + b) / 2, pm = surv(E, w, tm);
          if (pm < THR) return { t: tm, p: pm };
        }
        prev = cur; cur = nxt;
      }
      return null;
    }

    function update() {
      var raw = sl.map(function (s, k) { $('te-ql-w' + k + '-o').textContent = fx(+s.value, 2); return +s.value; });
      var sum = raw.reduce(function (a, b) { return a + b; }, 0);
      if (sum <= 0) {
        plot.set({ series: [], vlines: [] });
        ['sig', 'mt', 'ml', 'tp'].forEach(function (id) { $('te-ql-' + id).textContent = '–'; });
        $('te-ql-score').textContent = '–'; $('te-ql-bar').style.width = '0%';
        $('te-ql-note').textContent = 'All weights are zero: give at least one level some weight.';
        return;
      }
      var w = normalise(raw), mo = moments(E, w), sig = mo.sigma;
      var E0 = 0; for (var k = 0; k < 4; k++) { if (w[k] > 0) { E0 = E[k]; break; } }
      var gapML = mo.mean - E0;
      var mt = sig > 1e-9 ? Math.PI / (2 * sig) : Infinity;
      var ml = gapML > 1e-9 ? Math.PI / (2 * gapML) : Infinity;
      var orth = sig > 1e-9 ? firstOrth(w) : null;

      var series = [{ f: function (t) { return surv(E, w, t); }, color: 'accent', fill: true, label: 'p(t)', samples: 700 }];
      if (sig > 1e-9) series.push({ f: boundF(sig), color: 'muted', dash: [5, 4], width: 1.6, label: 'cos²(σt)', samples: 400 });
      var vl = [];
      if (isFinite(mt) && mt <= T) vl.push({ x: mt, color: 'bad', dash: [], width: 1.8 });
      if (isFinite(ml) && ml <= T) vl.push({ x: ml, color: 'accent2', dash: [6, 3] });
      if (orth) vl.push({ x: orth.t, color: 'good', dash: [2, 2], width: 2 });
      plot.set({ series: series, vlines: vl, points: orth ? [{ x: orth.t, y: 0, r: 5, color: 'good' }] : [] });

      $('te-ql-sig').textContent = fx(sig, 3);
      $('te-ql-mt').textContent = isFinite(mt) ? fx(mt, 3) : '∞';
      $('te-ql-ml').textContent = isFinite(ml) ? fx(ml, 3) : '∞';
      $('te-ql-tp').textContent = orth ? fx(orth.t, 3) : 'never';
      var note, score = 0;
      if (sig < 1e-9) note = 'Only one level has weight: an energy eigenstate. σ_H = 0, so it never changes at all.';
      else if (!orth) {
        var pmin = 1; for (var i = 0; i <= 2000; i++) pmin = Math.min(pmin, surv(E, w, T * i / 2000));
        note = 'This state never becomes orthogonal to its start (smallest p is ' + fx(pmin, 3) + '). No score.';
      } else {
        score = Math.min(1, mt / orth.t);
        note = 'Orthogonal at t⊥ = ' + fx(orth.t, 3) + '. Mandelstam–Tamm needs t⊥ ≥ ' + fx(mt, 3) + ', Margolus–Levitin needs t⊥ ≥ ' + fx(ml, 3) + '. ' +
          (ml > mt + 1e-6 ? 'Here Margolus–Levitin is the tighter bound.' : (Math.abs(ml - mt) < 1e-6 ? 'Both bounds are equal here.' : 'Here Mandelstam–Tamm is the tighter bound.'));
        if (score > 0.99) note += ' You are at the speed limit!';
      }
      $('te-ql-score').textContent = orth ? Math.round(score * 100) + '%' : '–';
      $('te-ql-bar').style.width = (score * 100).toFixed(1) + '%';
      $('te-ql-note').textContent = note;

      if (orth) done[1] = true;
      if (orth && score >= 0.99) done[2] = true;
      if (orth && ml > mt + 1e-6) done[3] = true;
      Array.prototype.forEach.call($('te-ql-missions').querySelectorAll('li'), function (li) {
        var m = li.getAttribute('data-m');
        li.classList.toggle('done', done[m]);
        li.querySelector('.tick').textContent = done[m] ? '✓' : '○';
      });
    }

    presetG.addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b) return;
      var ws = b.getAttribute('data-w').split(',').map(Number);
      sl.forEach(function (s, k) { s.value = ws[k]; });
      pressGroup(presetG, function (x) { return x === b; });
      update();
    });
    sl.forEach(function (s) { s.addEventListener('input', function () { pressGroup(presetG, function () { return false; }); update(); }); });
    $('te-ql-restart').addEventListener('click', function () {
      done = { 1: false, 2: false, 3: false };
      [0.5, 0.3, 0.2, 0].forEach(function (v, k) { sl[k].value = v; });
      pressGroup(presetG, function () { return false; });
      update();
    });
    update();
  })();
})();
