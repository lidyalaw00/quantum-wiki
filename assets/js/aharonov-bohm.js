/* Quantum Wiki — Chapter 2.8: Gauge freedom and Aharonov–Bohm
   Widgets: gauge playground (ab-g), global vs relative phase (ab-p),
   scalar AB cage pulse (ab-s), magnetic AB fringes (ab-m), Flux Hunter game (ab-h). */
(function () {
  'use strict';

  function $(id) { return document.getElementById(id); }
  function fmt(v, d) { return QW.fmt(v, d).replace(/-/g, '−'); }
  function num(el) { return parseFloat(el.value); }
  var PI = Math.PI;

  /* ========== 1. Gauge playground: particle in a box, ħ = m = 1, L = 1 ========== */
  (function () {
    var v0El = $('ab-g-v0'), tEl = $('ab-g-t');
    if (!v0El) return;
    var E1 = PI * PI / 2, E2 = 2 * PI * PI;
    var SQ2 = Math.SQRT2;
    var reP = QW.plot($('ab-g-re'), { x: [0, 1], y: [-2.2, 2.2], xTicks: 5, yTicks: 4, legend: true });
    var rhoP = QW.plot($('ab-g-rho'), { x: [0, 1], y: [0, 4.2], xTicks: 5, yTicks: 4, legend: true });
    var playing = false, last = 0, raf = 0;

    // psi(x,t) for V0 = 0, returned as [re, im]
    function psi(x, t) {
      var p1 = SQ2 * Math.sin(PI * x), p2 = SQ2 * Math.sin(2 * PI * x);
      return [(p1 * Math.cos(E1 * t) + p2 * Math.cos(E2 * t)) / SQ2,
              (-p1 * Math.sin(E1 * t) - p2 * Math.sin(E2 * t)) / SQ2];
    }
    function shifted(x, t, v0) { // multiply by e^{-i V0 t}
      var p = psi(x, t), c = Math.cos(v0 * t), s = -Math.sin(v0 * t);
      return [p[0] * c - p[1] * s, p[0] * s + p[1] * c];
    }
    function meanX(f) { // numerical <x> with the midpoint rule
      var n = 400, sum = 0, norm = 0;
      for (var i = 0; i < n; i++) {
        var x = (i + 0.5) / n, p = f(x), r = p[0] * p[0] + p[1] * p[1];
        sum += x * r; norm += r;
      }
      return sum / norm;
    }
    function draw() {
      var v0 = num(v0El), t = num(tEl);
      $('ab-g-v0-o').textContent = fmt(v0, 1);
      $('ab-g-t-o').textContent = fmt(t, 3);
      var xa = meanX(function (x) { return psi(x, t); });
      var xb = meanX(function (x) { return shifted(x, t, v0); });
      reP.set({
        series: [
          { f: function (x) { return psi(x, t)[0]; }, color: 'muted', dash: [5, 4], width: 2, label: 'Re ψ (V₀ = 0)' },
          { f: function (x) { return shifted(x, t, v0)[0]; }, color: 'accent', label: 'Re ψ̃ (shifted)' }
        ]
      });
      rhoP.set({
        series: [
          { f: function (x) { var p = psi(x, t); return p[0] * p[0] + p[1] * p[1]; }, color: 'accent', fill: true, label: '|ψ|²' },
          { f: function (x) { var p = shifted(x, t, v0); return p[0] * p[0] + p[1] * p[1]; }, color: 'accent2', dash: [6, 5], width: 2, label: '|ψ̃|²' }
        ],
        vlines: [{ x: xb, color: 'diagram', dash: [3, 3] }]
      });
      var ph = -v0 * t;
      var phw = Math.atan2(Math.sin(ph), Math.cos(ph));
      $('ab-g-ph').textContent = fmt(ph, 2);
      $('ab-g-x').textContent = fmt(xb, 3);
      $('ab-g-e').textContent = fmt(E1 + v0, 1) + ', ' + fmt(E2 + v0, 1);
      $('ab-g-w').textContent = fmt(E2 - E1, 2);
      $('ab-g-note').textContent = v0 === 0
        ? 'With V₀ = 0 the two copies are the same state. Move V₀ to give copy 2 an extra phase.'
        : 'Copy 2 has the extra phase −V₀t = ' + fmt(ph, 2) + ' rad (that is ' + fmt(phw, 2) + ' rad on the circle). Re ψ̃ looks different, but |ψ̃|² lies exactly on |ψ|², and ⟨x⟩ = ' +
          fmt(xa, 3) + ' for copy 1 and ' + fmt(xb, 3) + ' for copy 2.';
    }
    function step(ts) {
      if (!playing) return;
      if (last) {
        var t = num(tEl) + (ts - last) / 1000 * 0.08;
        if (t > 1) t -= 1;
        tEl.value = t.toFixed(3);
        draw();
      }
      last = ts;
      raf = requestAnimationFrame(step);
    }
    $('ab-g-play').addEventListener('click', function () {
      playing = !playing;
      this.textContent = playing ? 'Pause' : 'Play';
      last = 0;
      if (playing) raf = requestAnimationFrame(step); else cancelAnimationFrame(raf);
    });
    $('ab-g-zero').addEventListener('click', function () { v0El.value = 0; draw(); });
    v0El.addEventListener('input', draw);
    tEl.addEventListener('input', draw);
    draw();
  })();

  /* ========== 2. Global vs relative phase ========== */
  (function () {
    var aEl = $('ab-p-a'), canvas = $('ab-p-c');
    if (!aEl) return;
    var mode = 'one';
    var btns = $('ab-p-mode').querySelectorAll('button');
    function arrow(g, x0, y0, x1, y1, col, w) {
      g.strokeStyle = col; g.fillStyle = col; g.lineWidth = w;
      g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke();
      var a = Math.atan2(y1 - y0, x1 - x0), L = Math.hypot(x1 - x0, y1 - y0);
      if (L < 4) return;
      var h = Math.min(10, L * 0.4);
      g.beginPath(); g.moveTo(x1, y1);
      g.lineTo(x1 - h * Math.cos(a - 0.4), y1 - h * Math.sin(a - 0.4));
      g.lineTo(x1 - h * Math.cos(a + 0.4), y1 - h * Math.sin(a + 0.4));
      g.closePath(); g.fill();
    }
    function draw() {
      var a = num(aEl) * PI / 180;
      var p1 = a, p2 = mode === 'both' ? a : 0;
      var d = p1 - p2;
      var I = Math.pow(Math.cos(d / 2), 2);
      $('ab-p-a-o').textContent = Math.round(num(aEl)) + '°';
      $('ab-p-d').textContent = Math.round(d * 180 / PI) + '°';
      $('ab-p-i').textContent = fmt(I, 2);
      $('ab-p-bar').style.width = (I * 100).toFixed(1) + '%';
      $('ab-p-note').textContent = mode === 'both'
        ? 'Both arrows turn together by α. Their sum turns too, but its length (and so the intensity) never changes: a global phase is invisible.'
        : 'Only arrow 1 turns. The arrows now point in different directions, so the sum gets shorter: a relative phase shows up as ' + (I < 0.005 ? 'a dark output.' : 'a change in intensity, I/Imax = cos²(Δφ/2) = ' + fmt(I, 2) + '.');
      // canvas
      var w = canvas.clientWidth, h = canvas.clientHeight;
      if (!w || !h) return;
      var dpr = window.devicePixelRatio || 1;
      canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
      var g = canvas.getContext('2d');
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      g.clearRect(0, 0, w, h);
      var R = Math.min(w, h) / 2 - 22, cx = w / 2, cy = h / 2;
      g.strokeStyle = QW.color('line'); g.lineWidth = 1;
      g.beginPath(); g.moveTo(cx - R - 10, cy); g.lineTo(cx + R + 10, cy); g.moveTo(cx, cy - R - 10); g.lineTo(cx, cy + R + 10); g.stroke();
      g.setLineDash([4, 4]); g.strokeStyle = QW.color('muted');
      g.beginPath(); g.arc(cx, cy, R, 0, 2 * PI); g.stroke(); g.setLineDash([]);
      var s = R / 2; // each arrow has length 1/2 of the circle radius
      var x1 = cx + s * Math.cos(p1), y1 = cy - s * Math.sin(p1);
      var x2 = x1 + s * Math.cos(p2), y2 = y1 - s * Math.sin(p2);
      arrow(g, cx, cy, x2, y2, QW.color('accent2'), 3.2);
      arrow(g, cx, cy, x1, y1, QW.color('accent'), 2.2);
      arrow(g, x1, y1, x2, y2, QW.color('ink'), 2.2);
      var font = getComputedStyle(document.body).fontFamily;
      g.font = '12px ' + font; g.textBaseline = 'top';
      g.fillStyle = QW.color('accent'); g.fillText('path 1', 8, 8);
      g.fillStyle = QW.color('ink'); g.fillText('path 2', 8, 24);
      g.fillStyle = QW.color('accent2'); g.fillText('sum', 8, 40);
      g.fillStyle = QW.color('muted'); g.textAlign = 'right'; g.fillText('circle: brightest sum', w - 8, 8); g.textAlign = 'left';
    }
    Array.prototype.forEach.call(btns, function (b) {
      b.addEventListener('click', function () {
        mode = b.getAttribute('data-m');
        Array.prototype.forEach.call(btns, function (x) { x.setAttribute('aria-pressed', x === b ? 'true' : 'false'); });
        draw();
      });
    });
    aEl.addEventListener('input', draw);
    if (window.ResizeObserver) new ResizeObserver(draw).observe(canvas);
    if (window.MutationObserver) new MutationObserver(draw).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    draw();
  })();

  /* ========== 3. Scalar AB: Phase Pilot ========== */
  (function () {
    var v1El = $('ab-s-v1'), v2El = $('ab-s-v2'), tiEl = $('ab-s-ti'), tfEl = $('ab-s-tf');
    if (!v1El) return;
    var HBAR = 0.6582119569; // μeV·ns
    var IN0 = 2, IN1 = 8;     // both packets fully inside the cages for 2 ns < t < 8 ns
    var plot = QW.plot($('ab-s-plot'), {
      x: [0, 10], y: [-2.6, 2.6], xTicks: 10, yTicks: 4, xLabel: 't (ns)', yLabel: 'V (μeV)', legend: true
    });
    var shiftNote = '';
    function stepData(V, ti, tf) {
      if (!(tf > ti)) return [[0, 0], [10, 0]];
      return [[0, 0], [ti, 0], [ti, V], [tf, V], [tf, 0], [10, 0]];
    }
    function draw() {
      var V1 = num(v1El), V2 = num(v2El), ti = num(tiEl), tf = num(tfEl);
      $('ab-s-v1-o').textContent = fmt(V1, 2);
      $('ab-s-v2-o').textContent = fmt(V2, 2);
      $('ab-s-ti-o').textContent = fmt(ti, 2);
      $('ab-s-tf-o').textContent = fmt(tf, 2);
      plot.set({
        bars: [
          { x: 5, w: 6, y: 2.6, color: 'good', alpha: 0.13 }, { x: 5, w: 6, y: -2.6, color: 'good', alpha: 0.13 },
          { x: 1.5, w: 1, y: 2.6, color: 'bad', alpha: 0.15 }, { x: 1.5, w: 1, y: -2.6, color: 'bad', alpha: 0.15 },
          { x: 8.5, w: 1, y: 2.6, color: 'bad', alpha: 0.15 }, { x: 8.5, w: 1, y: -2.6, color: 'bad', alpha: 0.15 }
        ],
        series: [
          { data: stepData(V1, ti, tf), color: 'accent', width: 2.6, label: 'V₁ (cage 1)' },
          { data: stepData(V2, ti, tf), color: 'accent2', width: 2.2, dash: [6, 4], label: 'V₂ (cage 2)' }
        ]
      });
      var dt = Math.max(0, tf - ti);
      var inside = Math.max(0, Math.min(tf, IN1) - Math.max(ti, IN0));
      var outside = dt - inside;
      var dphi = (V2 - V1) * inside / HBAR;
      var I = Math.pow(Math.cos(dphi / 2), 2);
      var illegal = outside > 1e-9 && (V1 !== 0 || V2 !== 0);
      $('ab-s-d').textContent = fmt(dphi, 2);
      $('ab-s-i').textContent = fmt(I, 2);
      $('ab-s-bar').style.width = (I * 100).toFixed(1) + '%';
      var f = $('ab-s-f');
      f.textContent = illegal ? '≠ 0 !' : '0';
      f.style.color = illegal ? 'var(--bad)' : '';
      var st = $('ab-s-status'), msg, cls = '';
      if (!(tf > ti)) {
        msg = 'The pulse is off (t_f must be later than t_i), so no phase is added. Both halves arrive in step: bright output.';
      } else if (illegal) {
        msg = 'Careful: for ' + fmt(outside, 2) + ' ns a potential is on while the packets are crossing a wall or outside the cages. There is an electric field there and a real force. That part is not a pure phase and is not counted here. Keep the pulse inside the green window.';
        cls = 'bad';
      } else if (I < 0.01) {
        msg = 'Dark! Δφ = ' + fmt(dphi, 3) + ' rad ≈ π (mod 2π). No force ever acted on either half, yet the output is dark.';
        cls = 'good';
      } else {
        msg = 'Δφ = (V₂ − V₁)(t_f − t_i)/ħ = (' + fmt(V2 - V1, 2) + ' μeV)(' + fmt(dt, 2) + ' ns)/(0.658 μeV·ns) = ' + fmt(dphi, 2) + ' rad. Each half moved freely the whole time.';
      }
      if (shiftNote) { msg = shiftNote + ' ' + msg; shiftNote = ''; }
      st.textContent = msg;
      st.className = 'ab-status' + (cls ? ' ' + cls : '');
    }
    $('ab-s-both').addEventListener('click', function () {
      var V1 = num(v1El), V2 = num(v2El);
      var opts = [0.5, -0.5, -1, 1, -1.5, 1.5], d = null;
      for (var i = 0; i < opts.length; i++) {
        if (Math.max(V1, V2) + opts[i] <= 2 + 1e-9 && Math.min(V1, V2) + opts[i] >= -2 - 1e-9) { d = opts[i]; break; }
      }
      if (d === null) { shiftNote = 'No room on the sliders to shift both cages.'; draw(); return; }
      v1El.value = (V1 + d).toFixed(2); v2El.value = (V2 + d).toFixed(2);
      shiftNote = 'Both cages shifted by ' + (d > 0 ? '+' : '−') + Math.abs(d) + ' μeV: the difference, and so Δφ, did not change.';
      draw();
    });
    $('ab-s-reset').addEventListener('click', function () {
      v1El.value = 0; v2El.value = 1; tiEl.value = 3; tfEl.value = 4; draw();
    });
    [v1El, v2El, tiEl, tfEl].forEach(function (el) { el.addEventListener('input', draw); });
    draw();
  })();

  /* ========== shared: fringe pattern ========== */
  function intensity(y, f) { // f = flux in units of h/e; peaks at y = f + k
    var c = Math.cos(PI * (y - f));
    return Math.exp(-y * y / 12) * c * c;
  }
  function sampleHits(n, f) {
    var out = [];
    while (out.length < n) {
      var y = -3 + 6 * Math.random();
      if (Math.random() < intensity(y, f)) out.push({ x: y, y: 0.08 + 0.84 * Math.random(), r: 1.7, color: 'accent' });
    }
    return out;
  }
  var DOT_OPTS = { x: [-3, 3], y: [0, 1], xTicks: 6, yTicks: [], grid: false };

  /* ========== 4. Magnetic AB fringes ========== */
  (function () {
    var fEl = $('ab-m-f');
    if (!fEl) return;
    var PHI0 = 4.135667696e-15; // h/e in Wb
    var plot = QW.plot($('ab-m-plot'), { x: [-3, 3], y: [0, 1.08], xTicks: 6, yTicks: 2, xLabel: 'position on screen y (fringe spacings Δy)', legend: true });
    var dots = QW.plot($('ab-m-dots'), DOT_OPTS);
    var hits = [], raf = 0, toSend = 0;
    function draw() {
      var f = num(fEl);
      $('ab-m-f-o').textContent = fmt(f, 2);
      var series = [];
      if ($('ab-m-ref').checked) series.push({ f: function (y) { return intensity(y, 0); }, color: 'muted', dash: [5, 4], width: 1.6, label: 'Φ = 0' });
      series.push({ f: function (y) { return intensity(y, f); }, color: 'accent', fill: true, label: 'Φ = ' + fmt(f, 2) + ' h/e' });
      plot.set({ series: series });
      dots.set({ points: hits });
      $('ab-m-d').textContent = fmt(2 * PI * f, 2);
      var w = f * PHI0;
      $('ab-m-w').textContent = f === 0 ? '0' : w.toExponential(2).replace(/-/g, '−');
      $('ab-m-s').textContent = fmt(f, 2);
      var fr = f - Math.round(f);
      $('ab-m-note').textContent = Math.abs(fr) < 0.005
        ? 'The flux is a whole number of h/e: Δφ is a multiple of 2π, and the pattern looks exactly like the zero-flux pattern.'
        : 'The bright fringes moved by ' + fmt(f, 2) + ' fringe spacings. B is zero on both paths; only the enclosed flux (through ∮A·dl) matters.';
    }
    function pump() {
      if (toSend <= 0) { raf = 0; return; }
      var k = Math.min(40, toSend);
      hits = hits.concat(sampleHits(k, num(fEl)));
      toSend -= k;
      dots.set({ points: hits });
      $('ab-m-note').textContent = hits.length + ' electrons so far. Each lands at one spot; the stripes appear only after many.';
      if (toSend > 0) raf = requestAnimationFrame(pump); else raf = 0;
    }
    $('ab-m-send').addEventListener('click', function () {
      toSend += 400;
      if (!raf) raf = requestAnimationFrame(pump);
    });
    $('ab-m-clear').addEventListener('click', function () { hits = []; toSend = 0; draw(); });
    fEl.addEventListener('input', function () { hits = []; toSend = 0; draw(); });
    $('ab-m-ref').addEventListener('change', draw);
    draw();
  })();

  /* ========== 5. Flux Hunter game ========== */
  (function () {
    var gEl = $('ab-h-g');
    if (!gEl) return;
    var dots = QW.plot($('ab-h-dots'), DOT_OPTS);
    var n = 1500, secret = 0, hits = [], round = 1, score = 0, checked = false;
    var lvl = $('ab-h-lvl').querySelectorAll('button');
    function newSolenoid() {
      secret = Math.round(Math.random() * 300) / 100; // 0.00 … 3.00 in units of h/e
      hits = sampleHits(n, secret);
      checked = false;
      $('ab-h-check').disabled = false;
      $('ab-h-status').textContent = 'New solenoid. Move the guess slider until the solid lines sit on the dense stripes.';
      $('ab-h-status').className = 'ab-status';
      draw();
    }
    function draw() {
      var g = num(gEl);
      $('ab-h-g-o').textContent = fmt(g, 2);
      var v = [];
      for (var k = -3; k <= 3; k++) {
        v.push({ x: k, color: 'muted', dash: [3, 4], width: 1 });
        v.push({ x: k + g, color: 'accent2', dash: [], width: 1.6 });
      }
      dots.set({ points: hits, vlines: v });
      $('ab-h-round').textContent = round;
      $('ab-h-score').textContent = score;
    }
    $('ab-h-check').addEventListener('click', function () {
      if (checked) return;
      var g = num(gEl), frac = secret - Math.floor(secret);
      var err = Math.abs(frac - g); err = Math.min(err, 1 - err);
      var pts = Math.max(0, Math.round(100 - 400 * err));
      score += pts; checked = true;
      this.disabled = true;
      var st = $('ab-h-status');
      st.textContent = 'The secret flux was ' + fmt(secret, 2) + ' h/e (fraction part ' + fmt(frac, 2) + '). Your guess ' + fmt(g, 2) +
        ' is off by ' + fmt(err, 2) + ': +' + pts + ' points. A flux of ' + fmt(frac, 2) + ', ' + fmt(frac + 1, 2) + ' or ' + fmt(frac + 2, 2) +
        ' h/e gives exactly the same pattern, because Δφ = 2πΦ/(h/e) only matters modulo 2π.';
      st.className = 'ab-status ' + (pts >= 60 ? 'good' : 'bad');
      draw();
    });
    $('ab-h-new').addEventListener('click', function () { round++; newSolenoid(); });
    Array.prototype.forEach.call(lvl, function (b) {
      b.addEventListener('click', function () {
        n = parseInt(b.getAttribute('data-n'), 10);
        Array.prototype.forEach.call(lvl, function (x) { x.setAttribute('aria-pressed', x === b ? 'true' : 'false'); });
        if (checked) round++;
        newSolenoid(); // a new difficulty starts a new solenoid, so it cannot be used to peek
      });
    });
    gEl.addEventListener('input', draw);
    newSolenoid();
  })();
})();
