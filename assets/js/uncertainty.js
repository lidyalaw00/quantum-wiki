/* ==========================================================
   Quantum Wiki — Chapter 1.9 "Variance and uncertainty"
   Widgets:
     1. Measurement sampler      (#unc-s-…)  sample variance → ⟨(ΔA)²⟩
     2. Uncertainty meter        (#unc-m-…)  spin ½, Robertson and
                                             Robertson–Schrödinger
     3. Wave-packet widths       (#unc-w-…)  σx σp ≥ ħ/2 (ħ = 1)
     4. Proof builder (game)     (#unc-p-…)  order the proof steps
   Plain JavaScript, no libraries. Uses QW.plot / QW.tex / QW.fmt /
   QW.color (plot.js) when they are there.
   ========================================================== */
(function () {
  'use strict';

  var SVGNS = 'http://www.w3.org/2000/svg';
  var DEG = Math.PI / 180;
  var EPS = 0.002;           // tolerance for "equal" in the meter (units ħ⁴/16)

  function $(id) { return document.getElementById(id); }
  function fmt(x, d) {
    if (window.QW && QW.fmt) return QW.fmt(x, d);
    var s = x.toFixed(d);
    return s === '-' + (0).toFixed(d) ? (0).toFixed(d) : s;
  }
  function tex(el, src) {
    if (!el) return;
    if (window.QW && QW.tex) QW.tex(el, src, false);
    else el.textContent = src;
  }
  function pressOnly(group, btn) {
    group.querySelectorAll('button').forEach(function (b) {
      b.setAttribute('aria-pressed', b === btn ? 'true' : 'false');
    });
  }
  function svgEl(tag, attrs, parent) {
    var e = document.createElementNS(SVGNS, tag);
    for (var k in attrs) if (Object.prototype.hasOwnProperty.call(attrs, k)) e.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(e);
    return e;
  }
  function dot(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }

  /* ========================================================
     1. Measurement sampler
     Spin ½ with Bloch vector (sin θ, 0, cos θ). Measure S_z or S_x.
     Results ±½ (units of ħ).  ⟨S_z⟩ = ½cos θ, ⟨S_x⟩ = ½sin θ,
     variance = ¼ − ⟨A⟩²  (because A² = ¼ 𝕀).
     ======================================================== */
  function initSampler() {
    var thS = $('unc-s-theta');
    if (!thS || !window.QW || !QW.plot) return;
    var thOut = $('unc-s-theta-out'), seg = $('unc-s-axis');
    var axis = 'z';
    var nPlus = 0, nMinus = 0, hist = [], last = [];

    var plot = QW.plot($('unc-s-plot'), {
      x: [0, 10], y: [0, 0.27], yTicks: [0, 0.05, 0.1, 0.15, 0.2, 0.25],
      xLabel: 'number of shots N', yLabel: 's²  (ħ²)', legend: true, series: []
    });

    function theory() {
      var t = thS.value * DEG;
      var m = axis === 'z' ? 0.5 * Math.cos(t) : 0.5 * Math.sin(t);
      if (Math.abs(m) < 1e-12) m = 0;
      return { pPlus: 0.5 + m, mean: m, vr: Math.max(0, 0.25 - m * m) };
    }

    function stats() {
      var n = nPlus + nMinus;
      if (!n) return null;
      var mean = 0.5 * (nPlus - nMinus) / n;
      // way 1: average of (x − x̄)²
      var w1 = (nPlus * (0.5 - mean) * (0.5 - mean) + nMinus * (-0.5 - mean) * (-0.5 - mean)) / n;
      // way 2: mean of x² minus square of the mean (x² = ¼ for every shot)
      var w2 = 0.25 - mean * mean;
      return { n: n, mean: mean, w1: Math.max(0, w1), w2: Math.max(0, w2) };
    }

    function shoot(k) {
      var th = theory();
      for (var i = 0; i < k; i++) {
        var up = Math.random() < th.pPlus;
        if (up) nPlus++; else nMinus++;
        last.push(up ? '+' : '−');
        var n = nPlus + nMinus, m = 0.5 * (nPlus - nMinus) / n;
        hist.push([n, Math.max(0, 0.25 - m * m)]);
      }
      if (last.length > 16) last = last.slice(last.length - 16);
      paint();
    }

    function reset() {
      nPlus = 0; nMinus = 0; hist = []; last = [];
      paint();
    }

    function withUnit(v, d, unit) { return fmt(v, d) + '<small> ' + unit + '</small>'; }

    function paint() {
      var th = theory(), st = stats();
      thOut.textContent = thS.value + '°';
      $('unc-s-tmean').innerHTML = withUnit(th.mean, 3, 'ħ');
      $('unc-s-tvar').innerHTML = withUnit(th.vr, 4, 'ħ²');
      var n = st ? st.n : 0;
      $('unc-s-n').textContent = String(n);
      $('unc-s-cplus').textContent = String(nPlus);
      $('unc-s-cminus').textContent = String(nMinus);
      $('unc-s-fplus').style.width = (n ? 100 * nPlus / n : 0) + '%';
      $('unc-s-fminus').style.width = (n ? 100 * nMinus / n : 0) + '%';
      $('unc-s-last').textContent = last.length ? last.join(' ') : 'none yet';
      var note = $('unc-s-note');
      if (!st) {
        $('unc-s-mean').textContent = '–';
        $('unc-s-var').textContent = '–';
        $('unc-s-way1').textContent = '–';
        $('unc-s-way2').textContent = '–';
        note.textContent = 'Press a button to measure. Probability of +ħ/2 in this state: ' + fmt(th.pPlus, 3) + '.';
      } else {
        $('unc-s-mean').innerHTML = withUnit(st.mean, 3, 'ħ');
        $('unc-s-var').innerHTML = withUnit(st.w2, 4, 'ħ²');
        $('unc-s-way1').textContent = fmt(st.w1, 4) + ' ħ²';
        $('unc-s-way2').textContent = fmt(st.w2, 4) + ' ħ²';
        if (th.vr < 1e-9) {
          note.textContent = 'Sharp case: the state is an eigenstate of this observable, so every result is the same and the sample variance is exactly 0.';
        } else if (th.pPlus > 1 - 1e-9 || th.pPlus < 1e-9) {
          note.textContent = '';
        } else {
          var err = Math.abs(st.w2 - th.vr);
          note.textContent = 'After ' + n + (n === 1 ? ' shot' : ' shots') + ' the sample variance is ' + fmt(err, 4) +
            ' ħ² away from the formula. The typical error shrinks like 1/√N, so 100 times more shots gives about 10 times less error.';
        }
      }
      // plot (downsample long histories)
      var data = hist;
      if (hist.length > 800) {
        var stride = Math.ceil(hist.length / 800);
        data = [];
        for (var i = 0; i < hist.length; i += stride) data.push(hist[i]);
        data.push(hist[hist.length - 1]);
      }
      var xMax = Math.max(10, n);
      plot.set({
        x: [0, xMax],
        series: [
          { data: [[0, th.vr], [xMax, th.vr]], color: 'accent2', dash: [6, 4], width: 2, label: 'formula ⟨(ΔA)²⟩' },
          { data: data, color: 'accent', width: 2, label: 'sample s²' }
        ]
      });
    }

    thS.addEventListener('input', reset);
    seg.addEventListener('click', function (e) {
      var b = e.target.closest('button[data-axis]');
      if (!b) return;
      axis = b.getAttribute('data-axis');
      pressOnly(seg, b);
      reset();
    });
    [['unc-s-b1', 1], ['unc-s-b10', 10], ['unc-s-b100', 100], ['unc-s-b1000', 1000]].forEach(function (p) {
      var b = $(p[0]);
      if (b) b.addEventListener('click', function () { shoot(p[1]); });
    });
    $('unc-s-reset').addEventListener('click', reset);
    paint();
  }

  /* ========================================================
     2. Uncertainty meter (spin ½)
     State: Bloch vector r = L (sinθ cosφ, sinθ sinφ, cosθ); L = |r|.
     A = â·S, B = b̂·S.  In units of ħ²/4:  Var A = 1 − (â·r)².
     In units of ħ⁴/16:  product = (1−α²)(1−β²),
       Robertson = ((â×b̂)·r)²,  extra = (â·b̂ − αβ)².
     ======================================================== */
  var PAIRS = {
    xy: { a: [1, 0, 0], b: [0, 1, 0], c: 2, A: 'S_x', B: 'S_y', C: 'S_z', names: ['x', 'y', 'z'] },
    yz: { a: [0, 1, 0], b: [0, 0, 1], c: 0, A: 'S_y', B: 'S_z', C: 'S_x', names: ['y', 'z', 'x'] },
    zx: { a: [0, 0, 1], b: [1, 0, 0], c: 1, A: 'S_z', B: 'S_x', C: 'S_y', names: ['z', 'x', 'y'] }
  };

  /* Simple projected Bloch sphere (view from azimuth 30°, elevation 20°). */
  var VIEW_AZ = 30 * DEG, VIEW_EL = 20 * DEG, SPH_R = 92;
  function project(v) {
    var ca = Math.cos(VIEW_AZ), sa = Math.sin(VIEW_AZ), ce = Math.cos(VIEW_EL), se = Math.sin(VIEW_EL);
    var X = -v[0] * sa + v[1] * ca;
    var Y = -v[0] * se * ca - v[1] * se * sa + v[2] * ce;
    var depth = v[0] * ce * ca + v[1] * ce * sa + v[2] * se;
    return { x: SPH_R * X, y: -SPH_R * Y, d: depth };
  }

  function drawSphere(svg, r, P) {
    while (svg.firstChild) svg.removeChild(svg.firstChild);
    svgEl('circle', { cx: 0, cy: 0, r: SPH_R, 'class': 'outline' }, svg);
    var pts = [];
    for (var i = 0; i <= 72; i++) {
      var t = i * 5 * DEG, q = project([Math.cos(t), Math.sin(t), 0]);
      pts.push((i ? 'L' : 'M') + q.x.toFixed(1) + ' ' + q.y.toFixed(1));
    }
    svgEl('path', { d: pts.join(' '), 'class': 'equator' }, svg);
    var axes = { x: [1, 0, 0], y: [0, 1, 0], z: [0, 0, 1] };
    ['x', 'y', 'z'].forEach(function (k) {
      var u = axes[k], role = k === P.names[0] || k === P.names[1] ? 'm' : 'c';
      var p1 = project(u), p0 = project([-u[0], -u[1], -u[2]]), pl = project([1.2 * u[0], 1.2 * u[1], 1.2 * u[2]]);
      var line = svgEl('line', { x1: p0.x.toFixed(1), y1: p0.y.toFixed(1), x2: p1.x.toFixed(1), y2: p1.y.toFixed(1) }, svg);
      var label = k;
      if (role === 'm') {
        line.setAttribute('stroke', 'var(--accent)');
        line.setAttribute('stroke-width', '2.2');
        label = k + (k === P.names[0] ? ' (A)' : ' (B)');
      } else {
        line.setAttribute('stroke', 'var(--diagram)');
        line.setAttribute('stroke-width', '1.8');
        line.setAttribute('stroke-dasharray', '5 4');
      }
      var tx = svgEl('text', { x: pl.x.toFixed(1), y: (pl.y + 4).toFixed(1), 'text-anchor': 'middle' }, svg);
      tx.textContent = label;
      tx.style.fill = role === 'm' ? 'var(--accent)' : 'var(--diagram)';
      tx.style.fontWeight = '700';
    });
    // shadow of the state on the third axis: its length is ⟨S_C⟩ / (ħ/2)
    var cu = axes[P.names[2]], rc = r[P.c];
    var pc = project([rc * cu[0], rc * cu[1], rc * cu[2]]), pt = project(r), o = project([0, 0, 0]);
    svgEl('line', { x1: pt.x.toFixed(1), y1: pt.y.toFixed(1), x2: pc.x.toFixed(1), y2: pc.y.toFixed(1), 'class': 'shadow-line' }, svg);
    svgEl('circle', { cx: pc.x.toFixed(1), cy: pc.y.toFixed(1), r: 4.5, fill: 'var(--diagram)' }, svg);
    svgEl('line', { x1: o.x, y1: o.y, x2: pt.x.toFixed(1), y2: pt.y.toFixed(1), 'class': 'vec' }, svg);
    svgEl('circle', { cx: pt.x.toFixed(1), cy: pt.y.toFixed(1), r: 5.5, 'class': 'tip' }, svg);
  }

  function initMeter() {
    var thS = $('unc-m-theta');
    if (!thS) return;
    var phS = $('unc-m-phi'), lenS = $('unc-m-len');
    var pairSeg = $('unc-m-pair'), presets = $('unc-m-presets'), svg = $('unc-m-sphere');
    var pair = 'xy';
    var record = {};
    Object.keys(PAIRS).forEach(function (k) { record[k] = { ch1: false, ch2: false, ch3: false, minGap: Infinity }; });

    function bar(id, v) { $(id).style.width = Math.max(0, Math.min(1, v)) * 100 + '%'; }
    function mark(id, ok, textOk) {
      var el = $(id);
      el.textContent = ok ? (textOk || '✓ done') : '…';
      el.className = ok ? 'ok' : '';
    }

    function update() {
      var P = PAIRS[pair];
      var t = thS.value * DEG, p = phS.value * DEG, L = lenS.value / 100;
      $('unc-m-theta-out').textContent = thS.value + '°';
      $('unc-m-phi-out').textContent = phS.value + '°';
      $('unc-m-len-out').textContent = fmt(L, 2);
      var r = [L * Math.sin(t) * Math.cos(p), L * Math.sin(t) * Math.sin(p), L * Math.cos(t)];
      r = r.map(function (v) { return Math.abs(v) < 1e-12 ? 0 : v; });
      var al = dot(P.a, r), be = dot(P.b, r), rc = r[P.c];
      var vA = Math.max(0, 1 - al * al), vB = Math.max(0, 1 - be * be);     // units ħ²/4
      var lhs = vA * vB;                                                    // units ħ⁴/16
      var rob = rc * rc;
      var sch = Math.pow(dot(P.a, P.b) - al * be, 2);
      var rs = rob + sch;

      tex($('unc-m-la'), '\\text{Spread }\\sigma_{' + P.A + '}');
      tex($('unc-m-lb'), '\\text{Spread }\\sigma_{' + P.B + '}');
      $('unc-m-sa').innerHTML = fmt(0.5 * Math.sqrt(vA), 3) + '<small> ħ</small>';
      $('unc-m-sb').innerHTML = fmt(0.5 * Math.sqrt(vB), 3) + '<small> ħ</small>';

      $('unc-m-vlhs').textContent = fmt(lhs, 3);
      $('unc-m-vrob').textContent = fmt(rob, 3);
      $('unc-m-vsch').textContent = fmt(sch, 3);
      $('unc-m-vrs').textContent = fmt(rs, 3);
      bar('unc-m-blhs', lhs);
      bar('unc-m-brob', rob);
      bar('unc-m-bsch', sch);
      bar('unc-m-brs1', rob);
      bar('unc-m-brs2', Math.min(sch, 1 - Math.min(1, rob)));
      $('unc-m-mark').style.left = Math.min(1, rob) * 100 + '%';

      tex($('unc-m-std'), '\\sigma_{' + P.A + '}\\,\\sigma_{' + P.B + '} = ' + fmt(0.25 * Math.sqrt(lhs), 3) +
        '\\,\\hbar^2 \\;\\ge\\; \\tfrac{\\hbar}{2}\\,|\\langle ' + P.C + '\\rangle| = ' + fmt(0.25 * Math.abs(rc), 3) + '\\,\\hbar^2');

      var st = $('unc-m-status'), gap = lhs - rob, pure = L > 0.999;
      if (lhs < EPS && rob < EPS) {
        st.textContent = 'Both sides are 0: ' + (vA < vB ? 'A' : 'B') + ' is sharp in this state (the arrow lies along its axis), and the average of the commutator is 0. The relation reads 0 ≥ 0.';
        st.className = 'unc-status ok';
      } else if (gap < EPS) {
        st.textContent = 'Saturated: the product of the variances equals the Robertson bound. The spreads cannot be squeezed any further.';
        st.className = 'unc-status ok';
      } else if (pure && lhs - rs < EPS) {
        st.textContent = 'Pure state: product = Robertson bound + extra term, so the full Robertson–Schrödinger relation is an equality. The Robertson bound alone lies ' + fmt(gap, 3) + ' below the product.';
        st.className = 'unc-status warm';
      } else {
        st.textContent = 'Mixed state (|r| < 1): the product is larger than bound + extra term by ' + fmt(lhs - rs, 3) + ' = 1 − |r|². Both inequalities are strict.';
        st.className = 'unc-status';
      }

      var rec = record[pair];
      if (lhs < EPS) rec.ch1 = true;
      if (Math.abs(gap) < EPS && rob > 0.05) rec.ch2 = true;
      if (pure && gap > 0.1) rec.ch3 = true;
      rec.minGap = Math.min(rec.minGap, gap);
      mark('unc-m-ch1', rec.ch1);
      mark('unc-m-ch2', rec.ch2);
      mark('unc-m-ch3', rec.ch3);
      var c4 = $('unc-m-ch4');
      if (rec.minGap < EPS) { c4.textContent = '✗ impossible'; c4.className = 'no'; }
      else { c4.textContent = '…'; c4.className = ''; }
      $('unc-m-gap').textContent = 'Lowest value of product − Robertson bound you have reached for this pair: ' +
        fmt(Math.max(0, rec.minGap), 3) + '. It can touch 0 but never go below it.';

      if (svg) drawSphere(svg, r, P);
    }

    [thS, phS, lenS].forEach(function (s) { s.addEventListener('input', update); });
    pairSeg.addEventListener('click', function (e) {
      var b = e.target.closest('button[data-pair]');
      if (!b) return;
      pair = b.getAttribute('data-pair');
      pressOnly(pairSeg, b);
      update();
    });
    presets.addEventListener('click', function (e) {
      var b = e.target.closest('button[data-t]');
      if (!b) return;
      thS.value = b.getAttribute('data-t');
      phS.value = b.getAttribute('data-p');
      lenS.value = 100;
      update();
    });
    update();
  }

  /* ========================================================
     3. Wave-packet widths (ħ = 1)
     One bump:  ψ ∝ e^{−x²/4s²}            σx = s, σp = 1/(2s)
     Two bumps: ψ ∝ g(x−d) + g(x+d),  φ ∝ cos(pd) e^{−p²s²}
       q = e^{−d²/2s²},  σx² = s² + d²/(1+q),
       σp² = 1/(4s²) − q d²/(4s⁴(1+q))
     ======================================================== */
  function initWave() {
    var sS = $('unc-w-s');
    if (!sS || !window.QW || !QW.plot) return;
    var dS = $('unc-w-d'), seg = $('unc-w-shape');
    var shape = 'one';
    var xPlot = QW.plot($('unc-w-xplot'), { x: [-8, 8], y: [0, 1], xLabel: 'position x', yLabel: '|ψ(x)|²', series: [] });
    var pPlot = QW.plot($('unc-w-pplot'), { x: [-6, 6], y: [0, 1], xLabel: 'momentum p', yLabel: '|φ(p)|²', series: [] });

    function peak(f, lo, hi) {
      var m = 0;
      for (var i = 0; i <= 600; i++) m = Math.max(m, f(lo + (hi - lo) * i / 600));
      return m;
    }

    function update() {
      var s = +sS.value, two = shape === 'two', d = two ? +dS.value : 0;
      $('unc-w-s-out').textContent = fmt(s, 2);
      $('unc-w-d-out').textContent = fmt(+dS.value, 1);
      dS.disabled = !two;
      dS.parentNode.style.opacity = two ? '' : '0.5';
      var q = Math.exp(-d * d / (2 * s * s));
      var Nx = Math.sqrt(2 * Math.PI) * s * (2 + 2 * q);
      var Np = 0.5 * Math.sqrt(Math.PI / (2 * s * s)) * (1 + q);
      var fx = function (x) {
        var g1 = Math.exp(-(x - d) * (x - d) / (4 * s * s)), g2 = Math.exp(-(x + d) * (x + d) / (4 * s * s));
        return (g1 + g2) * (g1 + g2) / Nx;
      };
      var fp = function (p) { var c = Math.cos(p * d); return c * c * Math.exp(-2 * p * p * s * s) / Np; };
      var sx = Math.sqrt(s * s + d * d / (1 + q));
      var sp = Math.sqrt(Math.max(0, 1 / (4 * s * s) - q * d * d / (4 * s * s * s * s * (1 + q))));
      var prod = sx * sp;

      xPlot.set({
        y: [0, 1.15 * peak(fx, -8, 8)],
        series: [{ f: fx, color: 'accent', fill: true, samples: 500 }],
        vlines: [{ x: -sx, color: 'muted' }, { x: sx, color: 'muted' }]
      });
      pPlot.set({
        y: [0, 1.15 * peak(fp, -6, 6)],
        series: [{ f: fp, color: 'diagram', fill: true, samples: 500 }],
        vlines: [{ x: -sp, color: 'muted' }, { x: sp, color: 'muted' }]
      });

      $('unc-w-sx').textContent = fmt(sx, 3);
      $('unc-w-sp').textContent = fmt(sp, 3);
      $('unc-w-prod').textContent = fmt(prod, 3);
      tex($('unc-w-formula'), two
        ? '\\psi(x) \\propto e^{-(x-d)^2/4s^2} + e^{-(x+d)^2/4s^2}'
        : '\\psi(x) \\propto e^{-x^2/4s^2}');
      var note = $('unc-w-note');
      if (Math.abs(prod - 0.5) < 5e-4) {
        note.textContent = 'σx · σp = 0.500 = ħ/2 exactly. A single bell curve reaches the bound for every width: squeeze it in x and it spreads in p by the same factor.';
        note.className = 'widget-note';
      } else {
        note.textContent = 'σx · σp = ' + fmt(prod, 3) + ', which is ' + fmt(100 * (prod / 0.5 - 1), 1) +
          '% above the minimum ħ/2 = 0.5. Two bumps widen x more than they narrow p (p mostly gets fringes), so the product rises above the minimum.';
        note.className = 'widget-note bad';
      }
    }

    seg.addEventListener('click', function (e) {
      var b = e.target.closest('button[data-shape]');
      if (!b) return;
      shape = b.getAttribute('data-shape');
      pressOnly(seg, b);
      update();
    });
    sS.addEventListener('input', update);
    dS.addEventListener('input', update);
    update();
  }

  /* ========================================================
     4. Proof builder (mini-game)
     Click the shuffled steps in order. data-rank gives the order;
     two cards share rank 3 (either may come first).
     ======================================================== */
  function initProof() {
    var box = $('unc-p-cards');
    if (!box) return;
    var built = $('unc-p-built'), msg = $('unc-p-msg'), doneEl = $('unc-p-done'), missEl = $('unc-p-miss');
    var cards = Array.prototype.slice.call(box.querySelectorAll('.unc-card'));
    var total = cards.length;
    var placed = [], miss = 0;
    var HINTS = {
      1: 'Start with Fact 1: Cauchy–Schwarz applied to the two kets ΔA|ψ⟩ and ΔB|ψ⟩.',
      2: 'Next, split the product ΔA ΔB into a commutator half and an anticommutator half.',
      3: 'Next, decide which half has a real average and which has an imaginary one (Facts 2 and 3).',
      4: 'Now use |x + iy|² = x² + y² for the complex number ⟨ΔA ΔB⟩.',
      5: 'Last, rewrite the anticommutator term with ⟨A⟩ and ⟨B⟩ and put everything together.'
    };
    function rank(c) { return +c.getAttribute('data-rank'); }
    function nextRank() {
      var m = Infinity;
      cards.forEach(function (c) { if (!c.hidden) m = Math.min(m, rank(c)); });
      return m;
    }
    function shuffle() {
      var order = cards.slice();
      for (var tries = 0; tries < 10; tries++) {
        for (var i = order.length - 1; i > 0; i--) {
          var j = Math.floor(Math.random() * (i + 1)), tmp = order[i];
          order[i] = order[j]; order[j] = tmp;
        }
        var sorted = order.every(function (c, k) { return k === 0 || rank(order[k - 1]) <= rank(c); });
        if (!sorted) break;
      }
      order.forEach(function (c) { box.appendChild(c); });
    }
    function paint() {
      doneEl.textContent = placed.length + ' / ' + total;
      missEl.textContent = String(miss);
    }
    function reset() {
      placed.forEach(function (pl) {
        while (pl.p.firstChild) pl.card.appendChild(pl.p.firstChild);
        pl.card.hidden = false;
      });
      placed = []; miss = 0;
      built.innerHTML = '';
      shuffle();
      msg.textContent = 'Start with the step that uses Fact 1.';
      msg.className = 'widget-note';
      paint();
    }
    cards.forEach(function (c) {
      c.addEventListener('click', function () {
        if (c.hidden) return;
        cards.forEach(function (x) { x.classList.remove('wrong'); });
        var need = nextRank();
        if (rank(c) === need) {
          var li = document.createElement('li'), p = document.createElement('p');
          while (c.firstChild) p.appendChild(c.firstChild);
          li.appendChild(p);
          built.appendChild(li);
          c.hidden = true;
          placed.push({ card: c, p: p });
          if (placed.length === total) {
            msg.textContent = 'Proof complete' + (miss ? ' with ' + miss + (miss === 1 ? ' wrong click' : ' wrong clicks') : ' with no wrong clicks') +
              '. Cauchy–Schwarz → split into commutator and anticommutator → imaginary and real parts → tidy up. ∎';
            msg.className = 'widget-note';
            msg.style.color = 'var(--good)';
          } else {
            msg.textContent = 'Right. ' + HINTS[nextRank()];
            msg.className = 'widget-note';
            msg.style.color = '';
          }
        } else {
          miss++;
          c.classList.remove('wrong');
          void c.offsetWidth;           // restart the shake animation
          c.classList.add('wrong');
          msg.textContent = 'Not yet. ' + HINTS[need];
          msg.className = 'widget-note bad';
          msg.style.color = '';
        }
        paint();
      });
      c.addEventListener('animationend', function () { c.classList.remove('wrong'); });
    });
    $('unc-p-reset').addEventListener('click', function () { msg.style.color = ''; reset(); });
    shuffle();
    paint();
  }

  function init() {
    initSampler();
    initMeter();
    initWave();
    initProof();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
