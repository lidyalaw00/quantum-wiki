/* CHSH Bell Test page: correlator plot, S calculator, S(theta) plot, repeated-experiment histogram. */
(function () {
  'use strict';

  var RAD = Math.PI / 180;
  function $(id) { return document.getElementById(id); }
  function fmt3(x) {
    if (Math.abs(x) < 0.0005) return '0.000';
    return x.toFixed(3).replace('-', '−');
  }
  function deg(x) { return (x < 0 ? '−' + Math.abs(x) : String(x)) + '°'; }
  function wrap(d) { // angle difference into [-180, 180]
    d = ((d + 180) % 360 + 360) % 360 - 180;
    return d;
  }
  function eQ(a, b) { return -Math.cos((a - b) * RAD); }
  function eC(a, b) { return -1 + 2 * Math.abs(wrap(a - b)) / 180; }
  function setPressed(group, btn) {
    Array.prototype.forEach.call(group.querySelectorAll('button'), function (b) {
      b.setAttribute('aria-pressed', b === btn ? 'true' : 'false');
    });
  }

  /* ---------- 1. Correlator plot ---------- */
  function initEPlot() {
    var slider = $('ch-d'), canvas = $('ch-eplot');
    if (!slider || !canvas || !window.QW) return;
    var p = QW.plot(canvas, {
      x: [-180, 180], y: [-1.1, 1.1], xLabel: 'a − b (degrees)', yLabel: 'E',
      xTicks: [-180, -135, -90, -45, 0, 45, 90, 135, 180], yTicks: [-1, -0.5, 0, 0.5, 1], grid: true, legend: true
    });
    function update() {
      var d = Number(slider.value);
      var q = eQ(d, 0), c = eC(d, 0);
      $('ch-d-out').textContent = deg(d);
      $('ch-eq').textContent = fmt3(q);
      $('ch-ec').textContent = fmt3(c);
      $('ch-psame-bar').style.width = ((1 + q) / 2 * 100).toFixed(1) + '%';
      var gap = Math.abs(q - c);
      $('ch-e-note').textContent = 'P(same) = ' + ((1 + q) / 2 * 100).toFixed(1) + '%, P(different) = ' + ((1 - q) / 2 * 100).toFixed(1) +
        '%. Gap between the curves: ' + gap.toFixed(3) + (gap > 0.2 ? ' (near the biggest gap, about 0.21, at roughly ±40° and ±140°).' : '.');
      p.set({
        series: [
          { f: function (x) { return eQ(x, 0); }, color: 'accent', width: 2.4, label: 'quantum −cos(a−b)', samples: 361 },
          { f: function (x) { return eC(x, 0); }, color: 'accent2', width: 2, dash: [6, 4], label: 'classical line', samples: 361 }
        ],
        points: [{ x: d, y: q, r: 5, color: 'accent' }, { x: d, y: c, r: 5, color: 'accent2' }],
        vlines: [{ x: d, color: 'muted', dash: [3, 4] }]
      });
    }
    slider.addEventListener('input', update);
    update();
  }

  /* ---------- 2. S calculator ---------- */
  function initCalc() {
    var keys = ['a0', 'a1', 'b0', 'b1'];
    var sl = {};
    keys.forEach(function (k) { sl[k] = $('ch-' + k); });
    if (!sl.a0) return;
    var model = 'q';
    var modelGroup = $('ch-model');
    function update() {
      var v = {};
      keys.forEach(function (k) { v[k] = Number(sl[k].value); $('ch-' + k + '-out').textContent = deg(v[k]); });
      var E = model === 'q' ? eQ : eC;
      var e00 = E(v.a0, v.b0), e01 = E(v.a0, v.b1), e10 = E(v.a1, v.b0), e11 = E(v.a1, v.b1);
      var S = Math.abs(e00 + e01 + e10 - e11);
      $('ch-e00').textContent = fmt3(e00);
      $('ch-e01').textContent = fmt3(e01);
      $('ch-e10').textContent = fmt3(e10);
      $('ch-e11').textContent = fmt3(e11);
      $('ch-s').textContent = S.toFixed(3);
      var fill = $('ch-s-fill');
      fill.style.width = Math.min(S / 4 * 100, 100).toFixed(1) + '%';
      fill.classList.toggle('over', S > 2.001);
      var note = $('ch-s-note');
      if (S > 2.001) {
        note.textContent = 'S is above 2: no local hidden-variable model can give this. ' +
          (S > 2.8275 ? 'This is the largest quantum value, 2√2.' : 'The quantum maximum is 2√2 ≈ 2.828.');
        note.className = 'widget-note bad';
      } else {
        note.textContent = model === 'c'
          ? 'The classical line model never passes 2, whatever the angles. Try to beat it!'
          : 'S is within the classical bound (S ≤ 2) for these angles.';
        note.className = 'widget-note';
      }
    }
    keys.forEach(function (k) { sl[k].addEventListener('input', update); });
    function setAll(a) { keys.forEach(function (k, i) { sl[k].value = a[i]; }); update(); }
    $('ch-opt').addEventListener('click', function () { setAll([0, 90, 45, -45]); });
    $('ch-zero').addEventListener('click', function () { setAll([0, 0, 0, 0]); });
    $('ch-rand').addEventListener('click', function () {
      setAll(keys.map(function () { return Math.round(Math.random() * 360 - 180); }));
    });
    modelGroup.addEventListener('click', function (ev) {
      var b = ev.target.closest('button');
      if (!b) return;
      model = b.getAttribute('data-model');
      setPressed(modelGroup, b);
      update();
    });
    update();
  }

  /* ---------- 3. S(theta) plot ---------- */
  function sFamily(th, E) { return Math.abs(E(0, th) + E(0, -th) + E(2 * th, th) - E(2 * th, -th)); }
  function initSPlot() {
    var slider = $('ch-th'), canvas = $('ch-splot');
    if (!slider || !canvas || !window.QW) return;
    var p = QW.plot(canvas, {
      x: [0, 90], y: [0, 3], xLabel: 'θ (degrees)', yLabel: 'S',
      xTicks: [0, 15, 30, 45, 60, 75, 90], yTicks: [0, 1, 2, 3], grid: true, legend: true,
      series: [
        { f: function (t) { return sFamily(t, eQ); }, color: 'accent', width: 2.4, label: 'quantum', samples: 361 },
        { f: function (t) { return sFamily(t, eC); }, color: 'accent2', width: 2, dash: [6, 4], label: 'classical line', samples: 361 }
      ],
      hlines: [{ y: 2, color: 'muted', dash: [4, 4] }, { y: 2 * Math.SQRT2, color: 'muted', dash: [2, 3] }]
    });
    function update() {
      var t = Number(slider.value);
      var q = sFamily(t, eQ), c = sFamily(t, eC);
      $('ch-th-out').textContent = deg(t);
      p.set({ points: [{ x: t, y: q, r: 5, color: 'accent' }, { x: t, y: c, r: 5, color: 'accent2' }] });
      $('ch-th-note').textContent = 'θ = ' + t + '° → angles A₀ = 0°, A₁ = ' + (2 * t) + '°, B₀ = ' + t + '°, B₁ = ' + deg(-t) +
        '. Quantum S = ' + q.toFixed(3) + ', classical line S = ' + c.toFixed(3) + '. Dashed lines: 2 and 2√2.';
    }
    slider.addEventListener('input', update);
    update();
  }

  /* ---------- 4. Repeated experiments ---------- */
  function initHist() {
    var canvas = $('ch-hist');
    if (!canvas || !window.QW) return;
    var N = 100, model = 'q', results = [];
    var ANG = [[0, 45], [0, -45], [90, 45], [90, -45]];
    var p = QW.plot(canvas, {
      x: [0, 4], y: [0, 1], xLabel: 'S', yLabel: 'share of runs', xTicks: [0, 1, 2, 2.83, 4], yTicks: 4, grid: true,
      vlines: [{ x: 2, color: 'bad', dash: [4, 4], label: '2' }, { x: 2 * Math.SQRT2, color: 'muted', dash: [2, 3], label: '2√2' }]
    });
    function oneRun() {
      var E = model === 'q' ? eQ : eC;
      var tot = [0, 0, 0, 0], sum = [0, 0, 0, 0];
      var ps = ANG.map(function (ab) { return (1 + E(ab[0], ab[1])) / 2; });
      for (var k = 0; k < N; k++) {
        var i = Math.floor(Math.random() * 4);
        var a = Math.random() < 0.5 ? 1 : -1;
        var b = Math.random() < ps[i] ? a : -a;
        tot[i] += 1; sum[i] += a * b;
      }
      var e = tot.map(function (t, i) { return t ? sum[i] / t : E(ANG[i][0], ANG[i][1]); }); // same fallback as the game
      return Math.abs(e[0] + e[1] + e[2] - e[3]);
    }
    function draw() {
      var n = results.length;
      // Zoom the S axis to the data (always showing 2 and 2√2), with bins whose edges fall exactly on 2.
      var lo = 1.5, hi = 3.5;
      results.forEach(function (s) { lo = Math.min(lo, s); hi = Math.max(hi, s); });
      lo = Math.max(0, Math.floor(lo * 4) / 4); hi = Math.min(4, Math.ceil(hi * 4) / 4);
      var span = hi - lo, w = [0.01, 0.02, 0.025, 0.05, 0.1].filter(function (x) { return span / x <= 70; })[0] || 0.1;
      var start = 2 - Math.ceil((2 - lo) / w) * w, nb = Math.ceil((hi - start) / w);
      var bins = new Array(nb).fill(0);
      // bin i covers (start + i w, start + (i+1) w], so S = 2 exactly falls in the last bin below 2
      results.forEach(function (s) { bins[Math.max(0, Math.min(nb - 1, Math.ceil((s - start) / w - 1e-9) - 1))] += 1; });
      var bars = [], maxShare = 0;
      bins.forEach(function (c, i) {
        if (!c) return;
        var share = c / n;
        maxShare = Math.max(maxShare, share);
        bars.push({ x: start + (i + 0.5) * w, y: share, w: w * 0.9, color: start + i * w >= 2 - 1e-9 ? 'accent' : 'accent2' });
      });
      var ticks = [lo, 2, 2.83, hi].filter(function (t, i, a) { return a.indexOf(t) === i; });
      p.set({ bars: bars, x: [lo, hi], xTicks: ticks, y: [0, maxShare > 0 ? Math.min(1, maxShare * 1.15) : 1] });
      $('ch-h-count').textContent = n;
      if (!n) {
        ['ch-h-last', 'ch-h-mean', 'ch-h-sd'].forEach(function (id) { $(id).textContent = '–'; });
        $('ch-h-note').textContent = 'Predicted spread for N = ' + N + ': about √(8/N) = ' + Math.sqrt(8 / N).toFixed(3) + ' (quantum model).';
        return;
      }
      var mean = results.reduce(function (a, b) { return a + b; }, 0) / n;
      var sd = n > 1 ? Math.sqrt(results.reduce(function (a, b) { return a + (b - mean) * (b - mean); }, 0) / (n - 1)) : 0;
      var below = results.filter(function (s) { return s <= 2.001; }).length;
      $('ch-h-last').textContent = results[n - 1].toFixed(3);
      $('ch-h-mean').textContent = mean.toFixed(3);
      $('ch-h-sd').textContent = n > 1 ? sd.toFixed(3) : '–';
      $('ch-h-note').textContent = 'Runs with no violation (S ≤ 2): ' + below + ' of ' + n + ' (' + (below / n * 100).toFixed(1) + '%). ' +
        (model === 'q' ? 'Predicted spread √(8/N) = ' + Math.sqrt(8 / N).toFixed(3) + '.' :
          'The true value for the classical line model is exactly S = 2; runs above 2 are pure luck (the absolute value pushes the mean slightly above 2 for small N).');
    }
    function run(k) { for (var j = 0; j < k; j++) results.push(oneRun()); draw(); }
    function groupHandler(group, fn) {
      group.addEventListener('click', function (ev) {
        var b = ev.target.closest('button');
        if (!b) return;
        setPressed(group, b);
        fn(b);
        results = [];
        draw();
      });
    }
    groupHandler($('ch-n'), function (b) { N = Number(b.getAttribute('data-n')); });
    groupHandler($('ch-hmodel'), function (b) { model = b.getAttribute('data-model'); });
    $('ch-run1').addEventListener('click', function () { run(1); });
    $('ch-run200').addEventListener('click', function () { run(200); });
    $('ch-clear').addEventListener('click', function () { results = []; draw(); });
    draw();
  }

  function init() { initEPlot(); initCalc(); initSPlot(); initHist(); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
