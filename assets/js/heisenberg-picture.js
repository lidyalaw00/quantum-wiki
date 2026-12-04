/* ==========================================================
   Quantum Wiki · Chapter 2.4 · Schrödinger and Heisenberg pictures
   Widgets:
     hp-tr        Move the packet, or move the ruler (approach 1 vs 2)
     hp-ps        Picture switch: spin in H = ω S_z, two pictures side by side
     hp-sh        Phase-space shear of a free packet (ħ = m = 1)
     hp-fig-gauss Static figure: Gaussian with σ = 1 and σ = 2
     hp-sp        Spreading lab (ħ = 1)
     hp-rw        Spreading calculator (SI units)
     hp-eh        Ehrenfest tracker (split-operator Schrödinger solver, ħ = m = 1)
     hp-bk        Rotate the vector or rotate the axes (H = ω S_y, real ket space)
     hp-so        Picture sorter game (16 cards)
   ========================================================== */
(function () {
  'use strict';

  var TAU = 2 * Math.PI;

  /* ---------- small helpers ---------- */
  function $(id) { return document.getElementById(id); }
  function col(name) { return window.QW && QW.color ? QW.color(name) : '#888'; }
  function nice(s) { return String(s).replace(/-/g, '−'); }
  function fx(v, d) { return nice(QW.fmt(v, d)); }
  function tex(el, src, display) { if (el) QW.tex(el, src, display); }
  function deg(rad) { return Math.round(rad * 180 / Math.PI); }
  function pressGroup(group, matchFn) {
    if (!group) return;
    Array.prototype.forEach.call(group.querySelectorAll('button'), function (b) {
      b.setAttribute('aria-pressed', matchFn(b) ? 'true' : 'false');
    });
  }
  var SUP = { '0': '⁰', '1': '¹', '2': '²', '3': '³', '4': '⁴', '5': '⁵', '6': '⁶', '7': '⁷', '8': '⁸', '9': '⁹', '-': '⁻' };
  function sci(v, sig) {
    if (v === 0) return '0';
    var e = Math.floor(Math.log10(Math.abs(v)));
    var m = v / Math.pow(10, e);
    if (Math.abs(m) >= 9.995) { m /= 10; e += 1; }
    if (e >= -2 && e <= 3) return nice(String(Number(v.toPrecision(sig || 3))));
    var es = String(e).split('').map(function (c) { return SUP[c] || c; }).join('');
    return m.toFixed((sig || 3) - 1) + '×10' + es;
  }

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

  function arrow(g, x0, y0, x1, y1, color, width, head) {
    var dx = x1 - x0, dy = y1 - y0, L = Math.sqrt(dx * dx + dy * dy);
    g.strokeStyle = color; g.fillStyle = color; g.lineWidth = width || 2; g.lineCap = 'round';
    if (L < 0.5) { g.beginPath(); g.arc(x0, y0, 3, 0, TAU); g.fill(); return; }
    head = Math.min(head || 9, L * 0.6);
    var ux = dx / L, uy = dy / L;
    var bx = x1 - ux * head, by = y1 - uy * head;
    g.beginPath(); g.moveTo(x0, y0); g.lineTo(bx, by); g.stroke();
    g.beginPath(); g.moveTo(x1, y1);
    g.lineTo(bx - uy * head * 0.5, by + ux * head * 0.5);
    g.lineTo(bx + uy * head * 0.5, by - ux * head * 0.5);
    g.closePath(); g.fill();
  }

  /* A simple play loop that drives a range input from its value to its max. */
  function player(btn, slider, speed, onTick) {
    var raf = null, last = 0;
    function stop() { if (raf) cancelAnimationFrame(raf); raf = null; btn.textContent = 'Play'; }
    function frame(ts) {
      var dt = last ? Math.min(0.05, (ts - last) / 1000) : 0;
      last = ts;
      var max = parseFloat(slider.max), v = parseFloat(slider.value) + speed * dt;
      if (v >= max) { v = max; slider.value = v; onTick(); stop(); return; }
      slider.value = v; onTick();
      raf = requestAnimationFrame(frame);
    }
    btn.addEventListener('click', function () {
      if (raf) { stop(); return; }
      if (parseFloat(slider.value) >= parseFloat(slider.max) - 1e-9) { slider.value = slider.min; onTick(); }
      last = 0; btn.textContent = 'Pause';
      raf = requestAnimationFrame(frame);
    });
    return { stop: stop, running: function () { return !!raf; } };
  }

  /* =========================================================
     1. hp-tr · Move the packet, or move the ruler
     ========================================================= */
  (function () {
    var cv = $('hp-tr-canvas'); if (!cv) return;
    var seg = $('hp-tr-mode'), sl = $('hp-tr-a'), out = $('hp-tr-a-o');
    var fEl = $('hp-tr-formula'), expEl = $('hp-tr-exp'), note = $('hp-tr-note');
    var mode = 1, X0 = 1, SIG = 0.55, XL = -4, XR = 6.5;

    function draw() {
      var P = prep(cv); if (!P) return;
      var g = P.g, w = P.w, h = P.h;
      var a = parseFloat(sl.value);
      var padL = 14, padR = 14, rulerY = h - 46, top = 16;
      function sx(x) { return padL + (x - XL) / (XR - XL) * (w - padL - padR); }
      var amp = rulerY - top - 10;
      var centre = mode === 1 ? X0 + a : X0;

      // ghost of the original packet (approach 1 only)
      function packet(c, color, alpha, dash) {
        g.beginPath();
        for (var i = 0; i <= 240; i++) {
          var x = XL + (XR - XL) * i / 240;
          var y = rulerY - amp * Math.exp(-(x - c) * (x - c) / (2 * SIG * SIG));
          if (i === 0) g.moveTo(sx(x), y); else g.lineTo(sx(x), y);
        }
        g.strokeStyle = color; g.globalAlpha = alpha; g.lineWidth = 2.2; g.setLineDash(dash || []);
        g.stroke(); g.setLineDash([]);
        if (!dash) { g.lineTo(sx(XR), rulerY); g.lineTo(sx(XL), rulerY); g.closePath(); g.fillStyle = color; g.globalAlpha = 0.16; g.fill(); }
        g.globalAlpha = 1;
      }
      if (mode === 1 && Math.abs(a) > 1e-9) packet(X0, col('muted'), 0.8, [5, 4]);
      packet(centre, col('accent'), 1);

      // the ruler: reading at place p is p (approach 1) or p + a (approach 2)
      var shift = mode === 2 ? a : 0;
      g.strokeStyle = col('accent2'); g.lineWidth = 2;
      g.beginPath(); g.moveTo(sx(XL), rulerY); g.lineTo(sx(XR), rulerY); g.stroke();
      g.fillStyle = col('accent2'); g.textAlign = 'center'; g.textBaseline = 'top';
      var nLo = Math.ceil((XL + shift) * 2) / 2, nHi = Math.floor((XR + shift) * 2) / 2;
      for (var n = nLo; n <= nHi + 1e-9; n += 0.5) {
        var p = n - shift, X = sx(p), major = Math.abs(n - Math.round(n)) < 1e-9;
        g.beginPath(); g.moveTo(X, rulerY); g.lineTo(X, rulerY + (major ? 10 : 5)); g.stroke();
        if (major) g.fillText(nice(String(Math.round(n))), X, rulerY + 13);
      }
      g.fillStyle = col('muted'); g.textAlign = 'right'; g.textBaseline = 'bottom';
      g.fillText(mode === 2 ? 'ruler = x + a' : 'ruler = x', w - padR, h - 2);

      // reading of the centre
      var reading = centre + shift;
      g.strokeStyle = col('ink'); g.setLineDash([4, 4]); g.lineWidth = 1.2;
      g.beginPath(); g.moveTo(sx(centre), top); g.lineTo(sx(centre), rulerY); g.stroke(); g.setLineDash([]);
      g.fillStyle = col('ink'); g.textAlign = 'center'; g.textBaseline = 'top';
      var lx = Math.max(padL + 40, Math.min(w - padR - 40, sx(centre)));
      g.fillText('⟨x⟩ reads ' + fx(reading, 1), lx, 0);
    }

    function update() {
      var a = parseFloat(sl.value);
      out.textContent = fx(a, 1);
      var res = X0 + a;
      expEl.textContent = fx(res, 1) + ' nm';
      var aS = QW.fmt(a, 1), resS = QW.fmt(res, 1);
      if (mode === 1) {
        tex(fEl, "\\langle\\psi'|\\,\\boldsymbol x\\,|\\psi'\\rangle = " + QW.fmt(X0, 0) + (a >= 0 ? ' + ' : ' - ') + QW.fmt(Math.abs(a), 1) + ' = ' + resS);
        note.textContent = 'Approach 1: the packet itself is shifted by ' + fx(a, 1) + ' nm (dashed: where it was). The ruler, that is the operator x, is untouched.';
      } else {
        tex(fEl, '\\langle\\psi|\\,(\\boldsymbol x + ' + (a < 0 ? '(' + aS + ')' : aS) + '\\,\\mathbb I)\\,|\\psi\\rangle = ' + resS);
        note.textContent = 'Approach 2: the packet has not moved. The ruler (the operator x) is replaced by x + a, so every place now reads ' + fx(a, 1) + ' nm more. Same average.';
      }
      draw();
    }
    seg.addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b) return;
      mode = parseInt(b.getAttribute('data-mode'), 10);
      pressGroup(seg, function (x) { return x === b; });
      update();
    });
    sl.addEventListener('input', update);
    watch(cv, draw);
    update();
  })();

  /* =========================================================
     2. hp-ps · Picture switch (H = ω S_z)
     ========================================================= */
  (function () {
    var cs = $('hp-ps-s'), ch = $('hp-ps-h'); if (!cs || !ch) return;
    var st = $('hp-ps-t'), sp = $('hp-ps-phi'), sa = $('hp-ps-al');
    var plotEl = $('hp-ps-plot'), opEl = $('hp-ps-op');
    var plot = QW.plot(plotEl, { x: [0, 4 * Math.PI], y: [-1.15, 1.15], xLabel: 'ωt', yTicks: 4,
      xTicks: [0, Math.PI, 2 * Math.PI, 3 * Math.PI, 4 * Math.PI],
      xFormat: function (v) { return Math.round(v / Math.PI * 180) + '°'; } });

    function vals() {
      return { wt: parseFloat(st.value), phi: parseFloat(sp.value) * Math.PI / 180, al: parseFloat(sa.value) * Math.PI / 180 };
    }

    function dial(c, stateAng, axisAng, title, which) {
      var P = prep(c); if (!P) return;
      var g = P.g, w = P.w, h = P.h;
      var cx = w / 2, cy = h / 2 + 8, R = Math.min(w / 2 - 22, h / 2 - 22);
      g.fillStyle = col('ink'); g.textAlign = 'center'; g.textBaseline = 'top';
      g.font = 'bold 12px ' + getComputedStyle(document.body).fontFamily;
      g.fillText(title, cx, 0);
      g.font = '12px ' + getComputedStyle(document.body).fontFamily;
      // circle and faint x, y axes
      g.strokeStyle = col('line'); g.lineWidth = 1;
      g.beginPath(); g.arc(cx, cy, R, 0, TAU); g.stroke();
      g.beginPath(); g.moveTo(cx - R, cy); g.lineTo(cx + R, cy); g.moveTo(cx, cy - R); g.lineTo(cx, cy + R); g.stroke();
      g.fillStyle = col('muted'); g.textAlign = 'left'; g.textBaseline = 'middle';
      g.fillText('x', cx + R + 4, cy); g.textAlign = 'center'; g.textBaseline = 'bottom'; g.fillText('y', cx, cy - R - 1);
      // measuring axis n̂: a full line, with an arrow at the + end
      var ax = Math.cos(axisAng), ay = -Math.sin(axisAng);
      g.strokeStyle = col('accent2'); g.lineWidth = 1.6; g.setLineDash([5, 4]);
      g.beginPath(); g.moveTo(cx - ax * R, cy - ay * R); g.lineTo(cx, cy); g.stroke(); g.setLineDash([]);
      arrow(g, cx, cy, cx + ax * R, cy + ay * R, col('accent2'), 2.2, 9);
      g.fillStyle = col('accent2'); g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText('n̂', cx + ax * (R + 11), cy + ay * (R + 11));
      // angle arc between axis and state
      var rel = ((stateAng - axisAng) % TAU + TAU) % TAU; if (rel > Math.PI) rel -= TAU;
      g.strokeStyle = col('muted'); g.lineWidth = 1.2;
      g.beginPath();
      var r0 = R * 0.28, a0 = -axisAng, a1 = -(axisAng + rel);
      g.arc(cx, cy, r0, Math.min(a0, a1), Math.max(a0, a1)); g.stroke();
      // the state arrow
      var sx = Math.cos(stateAng), sy = -Math.sin(stateAng);
      arrow(g, cx, cy, cx + sx * R * 0.92, cy + sy * R * 0.92, col('accent'), 3, 11);
      g.fillStyle = col('muted'); g.textAlign = 'center'; g.textBaseline = 'bottom';
      g.fillText(which, cx, h - 1);
    }

    function update() {
      var v = vals();
      $('hp-ps-t-o').textContent = deg(v.wt) + '°';
      $('hp-ps-phi-o').textContent = deg(v.phi) + '°';
      $('hp-ps-al-o').textContent = deg(v.al) + '°';
      // Schrödinger: state at φ0 + ωt, fixed axis at α
      var eS = Math.cos(v.phi + v.wt - v.al);
      // Heisenberg: A(t) = cos(α − ωt) Sx + sin(α − ωt) Sy, frozen ⟨Sx⟩ = cos φ0, ⟨Sy⟩ = sin φ0 (units ħ/2)
      var cx = Math.cos(v.al - v.wt), cy = Math.sin(v.al - v.wt);
      var eH = cx * Math.cos(v.phi) + cy * Math.sin(v.phi);
      $('hp-ps-es').textContent = fx(eS, 3);
      $('hp-ps-eh').textContent = fx(eH, 3);
      var cyS = QW.fmt(Math.abs(cy), 3);
      tex(opEl, '\\boldsymbol A^{(H)}(t) = ' + QW.fmt(cx, 3) + '\\,\\boldsymbol S_x ' + (cy < 0 && cyS !== '0.000' ? '- ' : '+ ') + cyS + '\\,\\boldsymbol S_y');
      dial(cs, v.phi + v.wt, v.al, 'Schrödinger', 'state turns, n̂ fixed');
      dial(ch, v.phi, v.al - v.wt, 'Heisenberg', 'state frozen, n̂ turns');
      plot.set({
        series: [{ f: function (t) { return Math.cos(v.phi + t - v.al); }, color: 'accent', width: 2 }],
        points: [{ x: v.wt, y: eS, r: 5, color: 'accent2' }],
        vlines: [{ x: v.wt, color: 'muted', dash: [3, 4] }]
      });
    }
    var pl = player($('hp-ps-play'), st, 1.2, update);
    $('hp-ps-reset').addEventListener('click', function () { pl.stop(); st.value = 0; update(); });
    [st, sp, sa].forEach(function (s) { s.addEventListener('input', update); });
    st.addEventListener('pointerdown', function () { pl.stop(); });
    watch(cs, update);
    update();
  })();

  /* deterministic pseudo-random numbers (so the cloud looks the same every time) */
  function rng(seed) {
    var s = seed >>> 0;
    return function () {
      s = (s + 0x6D2B79F5) >>> 0;
      var t = s;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  /* =========================================================
     3. hp-sh · Phase-space shear (free particle, ħ = m = 1)
     ========================================================= */
  (function () {
    var cv = $('hp-sh-canvas'); if (!cv) return;
    var st = $('hp-sh-t'), sw = $('hp-sh-w'), note = $('hp-sh-note');
    var N = 500, TMAX = parseFloat(st.max);
    // standard normal samples, then made to have mean 0, variance 1 and no x–p correlation exactly
    var R = rng(12345), u = [], v = [];
    for (var i = 0; i < N; i++) {
      var r1 = Math.max(1e-12, R()), r2 = R();
      var m = Math.sqrt(-2 * Math.log(r1));
      u.push(m * Math.cos(TAU * r2)); v.push(m * Math.sin(TAU * r2));
    }
    function standardise(a) {
      var mean = a.reduce(function (s, x) { return s + x; }, 0) / a.length;
      for (var k = 0; k < a.length; k++) a[k] -= mean;
      var sd = Math.sqrt(a.reduce(function (s, x) { return s + x * x; }, 0) / a.length);
      for (k = 0; k < a.length; k++) a[k] /= sd;
    }
    standardise(u); standardise(v);
    var cov = 0; for (i = 0; i < N; i++) cov += u[i] * v[i]; cov /= N;
    for (i = 0; i < N; i++) v[i] -= cov * u[i];
    standardise(v);

    var plot = QW.plot(cv, { x: [-10, 10], y: [-2, 2], xLabel: 'position x', yLabel: 'momentum p', grid: true });

    function update() {
      var t = parseFloat(st.value), dx0 = parseFloat(sw.value), dp = 1 / (2 * dx0);
      $('hp-sh-t-o').textContent = QW.fmt(t, 2);
      $('hp-sh-w-o').textContent = QW.fmt(dx0, 2);
      // each dot: x(t) = x(0) + p(0) t / m   (m = 1)
      var pts = [], sum = 0, sum2 = 0;
      for (var k = 0; k < N; k++) {
        var x0 = dx0 * u[k], p0 = dp * v[k], x = x0 + p0 * t;
        sum += x; sum2 += x * x;
        pts.push({ x: x, y: p0, r: 2, color: 'accent' });
      }
      var mean = sum / N, dxCloud = Math.sqrt(sum2 / N - mean * mean);
      var dxExact = Math.sqrt(dx0 * dx0 + dp * dp * t * t);
      $('hp-sh-dx').textContent = QW.fmt(dxCloud, 3);
      $('hp-sh-dp').textContent = QW.fmt(dp, 3);
      var XR = Math.max(4, 2.4 * Math.sqrt(dx0 * dx0 + dp * dp * TMAX * TMAX));
      var PR = 3.4 * dp;
      var ell = [];
      for (k = 0; k <= 120; k++) { var th = TAU * k / 120; ell.push([2 * dx0 * Math.cos(th), 2 * dp * Math.sin(th)]); }
      plot.set({
        x: [-XR, XR], y: [-PR, PR],
        series: [{ data: ell, color: 'muted', dash: [5, 4], width: 1.6 }],
        points: pts,
        vlines: [{ x: -dxExact, color: 'accent2', dash: [], width: 2.4 }, { x: dxExact, color: 'accent2', dash: [], width: 2.4 }]
      });
      note.textContent = 'Formula: Δx(t) = √(Δx₀² + (Δp t/m)²) = ' + QW.fmt(dxExact, 3) +
        '. Dots with p > 0 move right, dots with p < 0 move left, so the cloud tilts. Its height (Δp) never changes.';
    }
    var pl = player($('hp-sh-play'), st, 1.6, update);
    $('hp-sh-reset').addEventListener('click', function () { pl.stop(); st.value = 0; update(); });
    st.addEventListener('input', update); sw.addEventListener('input', update);
    st.addEventListener('pointerdown', function () { pl.stop(); });
    update();
  })();

  /* =========================================================
     4. hp-fig-gauss · static figure from the slide
     ========================================================= */
  (function () {
    var cv = $('hp-fig-gauss'); if (!cv) return;
    function gauss(s) { return function (x) { return Math.exp(-x * x / (2 * s * s)) / (Math.sqrt(TAU) * s); }; }
    QW.plot(cv, { x: [-7.5, 7.5], y: [0, 0.45], xTicks: [-5, 0, 5], yTicks: [0, 0.1, 0.2, 0.3, 0.4], xLabel: 'x', legend: true,
      series: [{ f: gauss(1), color: 'accent', fill: true, label: 'early: σ = 1' },
               { f: gauss(2), color: 'accent2', fill: true, label: 'later: σ = 2' }] });
  })();

  /* =========================================================
     5. hp-sp · Spreading lab (ħ = 1)
     ========================================================= */
  (function () {
    var dEl = $('hp-sp-dens'), wEl = $('hp-sp-width'); if (!dEl || !wEl) return;
    var sm = $('hp-sp-m'), sw = $('hp-sp-w'), st = $('hp-sp-t'), note = $('hp-sp-note');
    var TMAX = parseFloat(st.max);
    var pd = QW.plot(dEl, { x: [-10, 10], y: [0, 1.5], xLabel: 'x', yTicks: 3 });
    var pw = QW.plot(wEl, { x: [0, TMAX], y: [0, 5], xLabel: 't', yTicks: 4, legend: true });
    function width(t, m, d0) { return d0 * Math.sqrt(1 + Math.pow(t / (2 * m * d0 * d0), 2)); }
    function gauss(s) { return function (x) { return Math.exp(-x * x / (2 * s * s)) / (Math.sqrt(TAU) * s); }; }
    function update() {
      var m = parseFloat(sm.value), d0 = parseFloat(sw.value), t = parseFloat(st.value);
      $('hp-sp-m-o').textContent = QW.fmt(m, 1);
      $('hp-sp-w-o').textContent = QW.fmt(d0, 2);
      $('hp-sp-t-o').textContent = QW.fmt(t, 2);
      var tau = 2 * m * d0 * d0, dx = width(t, m, d0), bd = t / (2 * m * d0);
      $('hp-sp-dx').textContent = QW.fmt(dx, 3);
      $('hp-sp-bd').textContent = QW.fmt(bd, 3);
      $('hp-sp-tau').textContent = QW.fmt(tau, 2);
      var peak0 = 1 / (Math.sqrt(TAU) * d0);
      pd.set({ y: [0, peak0 * 1.12], series: [
        { f: gauss(d0), color: 'muted', dash: [5, 4], width: 1.6 },
        { f: gauss(dx), color: 'accent', fill: true }
      ] });
      var wmax = Math.max(width(TMAX, m, d0), d0) * 1.1;
      pw.set({ y: [0, wmax], series: [
        { f: function (s) { return width(s, m, d0); }, color: 'accent', label: 'Δx(t)' },
        { f: function (s) { return s / (2 * m * d0); }, color: 'accent2', dash: [5, 4], label: 'bound ħt/2mΔx₀' }
      ], points: [{ x: t, y: dx, r: 5, color: 'accent' }], vlines: tau <= TMAX ? [{ x: tau, color: 'muted', dash: [3, 4], label: 'τ' }] : [] });
      var msg = 'Width now: Δx = ' + QW.fmt(dx, 3) + ' = ' + QW.fmt(dx / d0, 2) + ' × Δx₀. ';
      if (t === 0) msg += 'At t = 0 the bound is zero: nothing stops a packet from being narrow at the start.';
      else if (t < tau) msg += 'Early times (t < τ): the packet has hardly grown yet.';
      else msg += 'Past the spreading time τ: the width grows almost linearly and hugs the bound.';
      note.textContent = msg;
    }
    var pl = player($('hp-sp-play'), st, 2, update);
    $('hp-sp-reset').addEventListener('click', function () { pl.stop(); st.value = 0; update(); });
    [sm, sw, st].forEach(function (s) { s.addEventListener('input', update); });
    st.addEventListener('pointerdown', function () { pl.stop(); });
    update();
  })();

  /* =========================================================
     6. hp-rw · Spreading calculator (SI units)
     ========================================================= */
  (function () {
    var sp = $('hp-rw-part'), sw = $('hp-rw-w'); if (!sp || !sw) return;
    var HBAR = 1.054571817e-34, YEAR = 3.15576e7;
    var TIMES = [['1 fs', 1e-15], ['1 ps', 1e-12], ['1 ns', 1e-9], ['1 µs', 1e-6], ['1 ms', 1e-3], ['1 s', 1], ['1 year', YEAR], ['age of universe', 13.8e9 * YEAR]];
    function len(x) {
      var units = [[1e3, 'km'], [1, 'm'], [1e-3, 'mm'], [1e-6, 'µm'], [1e-9, 'nm'], [1e-10, 'Å']];
      for (var i = 0; i < units.length; i++) {
        if (x >= units[i][0]) {
          var v = x / units[i][0];
          if (units[i][1] === 'km' && v >= 1000) return sci(x, 3) + ' m';
          return (v >= 100 ? v.toFixed(0) : v.toPrecision(3)) + ' ' + units[i][1];
        }
      }
      return sci(x, 3) + ' m';
    }
    function dur(t) {
      if (t >= YEAR) return sci(t, 2) + ' s (' + sci(t / YEAR, 2) + ' years)';
      return sci(t, 2) + ' s';
    }
    function update() {
      var m = parseFloat(sp.value), d0 = parseFloat(sw.value);
      var tau = 2 * m * d0 * d0 / HBAR;
      $('hp-rw-tau').textContent = dur(tau);
      var rows = TIMES.map(function (T) {
        var w = d0 * Math.sqrt(1 + Math.pow(T[1] / tau, 2));
        var grow = w / d0;
        var tag = grow < 1.001 ? 'no visible change' : (grow < 10 ? '× ' + grow.toFixed(grow < 1.1 ? 3 : 2) : '× ' + sci(grow, 2));
        return '<tr><td>' + T[0] + '</td><td>' + len(w) + '<br><span class="muted" style="font-size:13px">' + tag + '</span></td></tr>';
      });
      $('hp-rw-body').innerHTML = rows.join('');
    }
    sp.addEventListener('change', update); sw.addEventListener('change', update);
    sp.addEventListener('input', update); sw.addEventListener('input', update);
    update();
  })();

  /* =========================================================
     7. hp-eh · Ehrenfest tracker
        Split-operator FFT solution of i dψ/dt = (p²/2 + V) ψ, ħ = m = 1.
     ========================================================= */
  function fft(re, im, inv) {
    var n = re.length, i, j, k, len, tr, ti;
    for (i = 1, j = 0; i < n; i++) {
      var bit = n >> 1;
      for (; j & bit; bit >>= 1) j ^= bit;
      j ^= bit;
      if (i < j) { tr = re[i]; re[i] = re[j]; re[j] = tr; ti = im[i]; im[i] = im[j]; im[j] = ti; }
    }
    for (len = 2; len <= n; len <<= 1) {
      var ang = (inv ? 2 : -2) * Math.PI / len, wr = Math.cos(ang), wi = Math.sin(ang);
      for (i = 0; i < n; i += len) {
        var cr = 1, ci = 0;
        for (k = 0; k < len / 2; k++) {
          var a = i + k, b = a + len / 2;
          var xr = re[b] * cr - im[b] * ci, xi = re[b] * ci + im[b] * cr;
          re[b] = re[a] - xr; im[b] = im[a] - xi; re[a] += xr; im[a] += xi;
          var nr = cr * wr - ci * wi; ci = cr * wi + ci * wr; cr = nr;
        }
      }
    }
    if (inv) for (i = 0; i < n; i++) { re[i] /= n; im[i] /= n; }
  }

  (function () {
    var stage = $('hp-eh-stage'), plotEl = $('hp-eh-plot'); if (!stage || !plotEl) return;
    var seg = $('hp-eh-pot'), sx0 = $('hp-eh-x0'), sw = $('hp-eh-w');
    var vtext = $('hp-eh-vtext'), note = $('hp-eh-note'), playBtn = $('hp-eh-play');
    var POTS = {
      harm:  { V: function (x) { return 0.5 * x * x; }, dV: function (x) { return x; },
               tex: 'V(x) = \\tfrac12 x^2 \\ (\\omega = 1)', T: 25, vmax: 9 },
      quart: { V: function (x) { return 0.05 * x * x * x * x; }, dV: function (x) { return 0.2 * x * x * x; },
               tex: 'V(x) = 0.05\\,x^4', T: 40, vmax: 13 },
      dwell: { V: function (x) { return 0.1 * (x * x - 4) * (x * x - 4); }, dV: function (x) { return 0.4 * x * (x * x - 4); },
               tex: 'V(x) = 0.1\\,(x^2 - 4)^2 \\ \\text{(barrier top } 1.6 \\text{ at } x = 0)', T: 40, vmax: 6 }
    };
    var pot = 'harm';
    var N = 512, L = 14, dx = 2 * L / N, DT = 0.01, SAVE = 5;   // save every 0.05 time units
    var xs = new Float64Array(N), ks = new Float64Array(N);
    for (var i = 0; i < N; i++) {
      xs[i] = -L + i * dx;
      var kk = i < N / 2 ? i : i - N;
      ks[i] = TAU * kk / (2 * L);
    }
    var VIEW = 5;
    var run = null, frame = 0, raf = null, lastTs = 0, timer = null;

    function simulate() {
      var P = POTS[pot], x0 = parseFloat(sx0.value), s0 = parseFloat(sw.value);
      var re = new Float64Array(N), im = new Float64Array(N);
      var norm = 0;
      for (var j = 0; j < N; j++) { re[j] = Math.exp(-(xs[j] - x0) * (xs[j] - x0) / (4 * s0 * s0)); norm += re[j] * re[j] * dx; }
      norm = Math.sqrt(norm);
      for (j = 0; j < N; j++) re[j] /= norm;
      // half-step potential phases and full-step kinetic phases
      var vc = new Float64Array(N), vs = new Float64Array(N), kc = new Float64Array(N), ksn = new Float64Array(N);
      for (j = 0; j < N; j++) {
        var ph = -P.V(xs[j]) * DT / 2; vc[j] = Math.cos(ph); vs[j] = Math.sin(ph);
        var pk = -ks[j] * ks[j] / 2 * DT; kc[j] = Math.cos(pk); ksn[j] = Math.sin(pk);
      }
      function mulV() { for (var q = 0; q < N; q++) { var a = re[q], b = im[q]; re[q] = a * vc[q] - b * vs[q]; im[q] = a * vs[q] + b * vc[q]; } }
      function mulK() { for (var q = 0; q < N; q++) { var a = re[q], b = im[q]; re[q] = a * kc[q] - b * ksn[q]; im[q] = a * ksn[q] + b * kc[q]; } }
      var steps = Math.round(P.T / DT);
      var out = { t: [], x: [], xc: [], f: [], fc: [], dens: [], T: P.T };
      // classical particle (velocity Verlet with the same step)
      var xc = x0, vcl = 0, ac = -P.dV(xc);
      function record(t) {
        var mx = 0, mf = 0, d = new Float32Array(N);
        for (var q = 0; q < N; q++) { var pr = re[q] * re[q] + im[q] * im[q]; d[q] = pr; mx += xs[q] * pr * dx; mf += P.dV(xs[q]) * pr * dx; }
        out.t.push(t); out.x.push(mx); out.xc.push(xc); out.f.push(-mf); out.fc.push(-P.dV(mx)); out.dens.push(d);
      }
      record(0);
      for (var s = 1; s <= steps; s++) {
        mulV(); fft(re, im, false); mulK(); fft(re, im, true); mulV();
        xc += vcl * DT + 0.5 * ac * DT * DT;
        var an = -P.dV(xc); vcl += 0.5 * (ac + an) * DT; ac = an;
        if (s % SAVE === 0) record(s * DT);
      }
      return out;
    }

    function drawStage() {
      var Pc = prep(stage); if (!Pc || !run) return;
      var g = Pc.g, w = Pc.w, h = Pc.h, P = POTS[pot];
      var padL = 10, padR = 10, padT = 8, padB = 18;
      function sx(x) { return padL + (x + VIEW) / (2 * VIEW) * (w - padL - padR); }
      var base = h - padB, H = base - padT;
      function sV(v) { return base - Math.min(1.05, v / P.vmax) * H; }
      // potential
      g.strokeStyle = col('muted'); g.lineWidth = 1.8; g.beginPath();
      for (var q = 0; q <= 200; q++) { var x = -VIEW + 2 * VIEW * q / 200, y = sV(P.V(x)); if (q === 0) g.moveTo(sx(x), y); else g.lineTo(sx(x), y); }
      g.stroke();
      // density (scaled to the height at t = 0)
      var d = run.dens[frame], d0 = run.dens[0], peak = 0;
      for (q = 0; q < N; q++) if (d0[q] > peak) peak = d0[q];
      g.beginPath(); g.moveTo(sx(-VIEW), base);
      for (q = 0; q < N; q++) { if (xs[q] < -VIEW || xs[q] > VIEW) continue; g.lineTo(sx(xs[q]), base - 0.85 * H * d[q] / peak); }
      g.lineTo(sx(VIEW), base); g.closePath();
      g.fillStyle = col('accent'); g.globalAlpha = 0.22; g.fill(); g.globalAlpha = 1;
      g.strokeStyle = col('accent'); g.lineWidth = 2; g.stroke();
      // axis
      g.strokeStyle = col('line'); g.lineWidth = 1; g.beginPath(); g.moveTo(padL, base); g.lineTo(w - padR, base); g.stroke();
      g.fillStyle = col('muted'); g.textAlign = 'center'; g.textBaseline = 'top';
      for (var n = -4; n <= 4; n += 2) g.fillText(nice(String(n)), sx(n), base + 3);
      // ⟨x⟩ line and classical particle
      var mx = run.x[frame], xc = run.xc[frame];
      g.strokeStyle = col('accent'); g.setLineDash([4, 3]); g.lineWidth = 1.5;
      g.beginPath(); g.moveTo(sx(mx), padT); g.lineTo(sx(mx), base); g.stroke(); g.setLineDash([]);
      g.fillStyle = col('accent2'); g.beginPath(); g.arc(sx(xc), sV(P.V(xc)), 6, 0, TAU); g.fill();
      g.fillStyle = col('accent'); g.textAlign = 'left'; g.textBaseline = 'top';
      g.fillText('⟨x⟩', Math.min(w - 30, sx(mx) + 4), padT);
    }

    var plot = QW.plot(plotEl, { x: [0, 25], y: [-4, 4], xLabel: 't', legend: true });
    function drawPlot() {
      if (!run) return;
      var q = [], c = [];
      for (var j = 0; j <= frame; j++) { q.push([run.t[j], run.x[j]]); c.push([run.t[j], run.xc[j]]); }
      var x0 = parseFloat(sx0.value), lim = Math.max(1.5, x0 * 1.15);
      plot.set({ x: [0, run.T], y: [-lim, lim], series: [
        { data: c, color: 'accent2', width: 2.2, dash: [6, 4], label: 'classical x(t)' },
        { data: q, color: 'accent', width: 2.4, label: '⟨x⟩(t), quantum' }
      ] });
    }
    function readouts() {
      if (!run) return;
      $('hp-eh-t').textContent = QW.fmt(run.t[frame], 2);
      $('hp-eh-x').textContent = fx(run.x[frame], 2);
      $('hp-eh-xc').textContent = fx(run.xc[frame], 2);
      $('hp-eh-f').textContent = fx(run.f[frame], 3);
      $('hp-eh-fc').textContent = fx(run.fc[frame], 3);
      var gap = Math.abs(run.x[frame] - run.xc[frame]);
      var msg;
      if (pot === 'harm') msg = 'Harmonic: the force is linear in x, so the average force equals the force at the average position. ⟨x⟩ follows the classical path exactly (difference now ' + QW.fmt(gap, 3) + ').';
      else if (frame === 0) msg = 'Press Play. The two force readouts already differ at t = 0, because the force is not linear in x.';
      else msg = 'Difference between ⟨x⟩ and the classical x now: ' + QW.fmt(gap, 2) + '. ' + (gap < 0.1 ? 'Still close.' : 'The packet no longer follows the classical path.');
      note.textContent = msg;
    }
    function show() { drawStage(); drawPlot(); readouts(); }

    function stop() { if (raf) cancelAnimationFrame(raf); raf = null; playBtn.textContent = 'Play'; }
    function step(ts) {
      var dt = lastTs ? Math.min(0.05, (ts - lastTs) / 1000) : 0; lastTs = ts;
      var adv = Math.max(0, Math.round(dt * 3 / 0.05));        // about 3 time units per second
      frame = Math.min(run.t.length - 1, frame + (adv || 1));
      show();
      if (frame >= run.t.length - 1) { stop(); return; }
      raf = requestAnimationFrame(step);
    }
    playBtn.addEventListener('click', function () {
      if (raf) { stop(); return; }
      if (!run) recompute();
      if (frame >= run.t.length - 1) frame = 0;
      lastTs = 0; playBtn.textContent = 'Pause';
      raf = requestAnimationFrame(step);
    });
    $('hp-eh-reset').addEventListener('click', function () { stop(); frame = 0; show(); });

    function recompute() { run = simulate(); frame = 0; show(); }
    function schedule() {
      stop();
      $('hp-eh-x0-o').textContent = QW.fmt(parseFloat(sx0.value), 1);
      $('hp-eh-w-o').textContent = QW.fmt(parseFloat(sw.value), 2);
      if (timer) clearTimeout(timer);
      timer = setTimeout(function () { timer = null; recompute(); }, 120);
    }
    seg.addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b) return;
      pot = b.getAttribute('data-pot');
      pressGroup(seg, function (x) { return x === b; });
      tex(vtext, POTS[pot].tex);
      schedule();
    });
    sx0.addEventListener('input', schedule); sw.addEventListener('input', schedule);
    watch(stage, drawStage);
    tex(vtext, POTS[pot].tex);
    $('hp-eh-x0-o').textContent = QW.fmt(parseFloat(sx0.value), 1);
    $('hp-eh-w-o').textContent = QW.fmt(parseFloat(sw.value), 2);
    recompute();
  })();

  /* =========================================================
     8. hp-bk · Rotate the vector, or rotate the axes
        H = ω S_y:  U(t) = [[cos θ, −sin θ], [sin θ, cos θ]], θ = ωt/2
     ========================================================= */
  (function () {
    var cv = $('hp-bk-canvas'); if (!cv) return;
    var seg = $('hp-bk-mode'), st = $('hp-bk-t'), sb = $('hp-bk-b');
    var rowsEl = $('hp-bk-rows'), fEl = $('hp-bk-formula'), note = $('hp-bk-note');
    var mode = 'S';

    function state() {
      var th = parseFloat(st.value) / 2, b = parseFloat(sb.value) * Math.PI / 180;
      var c = Math.cos(th), s = Math.sin(th);
      var psi0 = [Math.cos(b), Math.sin(b)];
      // Schrödinger: fixed base kets, moving state U|ψ(0)⟩
      var psiS = [c * psi0[0] - s * psi0[1], s * psi0[0] + c * psi0[1]];
      // Heisenberg: frozen state, moving base kets U†|+⟩ = (c, −s), U†|−⟩ = (s, c)
      var plusH = [c, -s], minusH = [s, c];
      return {
        th: th, b: b, psi0: psi0, psiS: psiS, plusH: plusH, minusH: minusH,
        cS: [psiS[0], psiS[1]],
        cH: [plusH[0] * psi0[0] + plusH[1] * psi0[1], minusH[0] * psi0[0] + minusH[1] * psi0[1]]
      };
    }

    function draw() {
      var P = prep(cv); if (!P) return;
      var g = P.g, w = P.w, h = P.h, S = state();
      var cx = w / 2, cy = h / 2, R = Math.min(w, h) / 2 - 26;
      function X(v) { return cx + v[0] * R; }
      function Y(v) { return cy - v[1] * R; }
      g.strokeStyle = col('line'); g.lineWidth = 1;
      g.beginPath(); g.arc(cx, cy, R, 0, TAU); g.stroke();
      var e1, e2, psi, lab1, lab2;
      if (mode === 'S') { e1 = [1, 0]; e2 = [0, 1]; psi = S.psiS; lab1 = '|+⟩'; lab2 = '|−⟩'; }
      else {
        e1 = S.plusH; e2 = S.minusH; psi = S.psi0; lab1 = '|+(t)⟩'; lab2 = '|−(t)⟩';
        // faint original axes
        g.strokeStyle = col('muted'); g.globalAlpha = 0.45; g.setLineDash([3, 4]);
        g.beginPath(); g.moveTo(cx - R, cy); g.lineTo(cx + R, cy); g.moveTo(cx, cy - R); g.lineTo(cx, cy + R); g.stroke();
        g.setLineDash([]); g.globalAlpha = 1;
      }
      // axes (full lines, arrow on + end)
      [[e1, lab1], [e2, lab2]].forEach(function (A) {
        var e = A[0];
        g.strokeStyle = col('accent2'); g.lineWidth = 1.4;
        g.beginPath(); g.moveTo(cx - e[0] * R, cy + e[1] * R); g.lineTo(cx, cy); g.stroke();
        arrow(g, cx, cy, X(e), Y(e), col('accent2'), 2, 9);
        g.fillStyle = col('accent2'); g.textAlign = 'center'; g.textBaseline = 'middle';
        g.fillText(A[1], cx + e[0] * (R + 16), cy - e[1] * (R + 14));
      });
      // projections of the state onto the two axes
      var c1 = psi[0] * e1[0] + psi[1] * e1[1], c2 = psi[0] * e2[0] + psi[1] * e2[1];
      g.strokeStyle = col('muted'); g.setLineDash([3, 3]); g.lineWidth = 1.2;
      g.beginPath();
      g.moveTo(X(psi), Y(psi)); g.lineTo(X([c1 * e1[0], c1 * e1[1]]), Y([c1 * e1[0], c1 * e1[1]]));
      g.moveTo(X(psi), Y(psi)); g.lineTo(X([c2 * e2[0], c2 * e2[1]]), Y([c2 * e2[0], c2 * e2[1]]));
      g.stroke(); g.setLineDash([]);
      arrow(g, cx, cy, X(psi), Y(psi), col('accent'), 3, 11);
      g.fillStyle = col('accent'); g.textAlign = 'left'; g.textBaseline = 'bottom';
      g.fillText(mode === 'S' ? '|ψ(t)⟩' : '|ψ(0)⟩', X(psi) + 5, Y(psi) - 2);
    }

    function update() {
      var S = state();
      $('hp-bk-t-o').textContent = deg(parseFloat(st.value)) + '°';
      $('hp-bk-b-o').textContent = deg(S.b) + '°';
      var cc = mode === 'S' ? S.cS : S.cH;
      rowsEl.innerHTML = ['+', '−'].map(function (lab, k) {
        var v = cc[k], pct = Math.round(v * v * 100);
        return '<div class="state-row"><span>c<sub>' + lab + '</sub></span>' +
          '<div class="bar-bg" title="probability ' + pct + '%"><div class="bar-fill" style="width:' + pct + '%"></div></div><output>' + fx(v, 3) + '</output></div>';
      }).join('') + '<p class="widget-note" style="margin-top:2px">Bar length = probability |c|²: now ' +
        Math.round(cc[0] * cc[0] * 100) + '% for |+⟩ and ' + Math.round(cc[1] * cc[1] * 100) + '% for |−⟩.</p>';
      var thd = deg(S.th);
      if (mode === 'S') {
        tex(fEl, 'c_\\pm(t) = \\langle\\pm|\\cdot\\big(\\mathcal U|\\psi(0)\\rangle\\big),\\quad \\theta = \\tfrac{\\omega t}{2} = ' + thd + '^\\circ');
        note.textContent = 'Schrödinger: the base kets |+⟩, |−⟩ stay put and the state turns by θ = ' + thd + '° (anticlockwise).';
      } else {
        tex(fEl, 'c_\\pm(t) = \\big(\\langle\\pm|\\,\\mathcal U\\big)\\cdot|\\psi(0)\\rangle,\\quad |\\pm(t)\\rangle_H = \\mathcal U^\\dagger|\\pm\\rangle');
        note.textContent = 'Heisenberg: the state is frozen and the base kets turn by ' + thd + '° the other way (clockwise; dashed: where they started). The components are the same numbers.';
      }
      draw();
    }
    seg.addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b) return;
      mode = b.getAttribute('data-mode');
      pressGroup(seg, function (x) { return x === b; });
      update();
    });
    var pl = player($('hp-bk-play'), st, 1.2, update);
    $('hp-bk-reset').addEventListener('click', function () { pl.stop(); st.value = 0; update(); });
    st.addEventListener('input', update); sb.addEventListener('input', update);
    st.addEventListener('pointerdown', function () { pl.stop(); });
    watch(cv, draw);
    update();
  })();

  /* =========================================================
     9. hp-so · Picture sorter game
     ========================================================= */
  (function () {
    var card = $('hp-so-card'); if (!card) return;
    var fb = $('hp-so-fb'), nextBtn = $('hp-so-next');
    var btns = { S: $('hp-so-s'), H: $('hp-so-h'), B: $('hp-so-b') };
    var NAME = { S: 'only Schrödinger', H: 'only Heisenberg', B: 'same in both' };
    var CARDS = [
      ['The state ket moves: \\(|\\psi(t)\\rangle = \\mathcal U(t)|\\psi(0)\\rangle\\).', 'S', 'In the Schrödinger picture the state carries all the time dependence.'],
      ['The state ket stays \\(|\\psi(0)\\rangle\\) for all time.', 'H', 'The Heisenberg state is frozen.'],
      ['Observables such as \\(\\boldsymbol x\\) and \\(\\boldsymbol p\\) never change in time.', 'S', 'Schrödinger operators are fixed; Heisenberg operators move.'],
      ['Observables move: \\(\\boldsymbol A(t) = \\mathcal U^\\dagger\\boldsymbol A\\,\\mathcal U\\).', 'H', 'This is the definition of a Heisenberg-picture operator.'],
      ['Base kets (eigenkets of an observable) move as \\(\\mathcal U^\\dagger|i\\rangle\\).', 'H', 'Heisenberg base kets move “backwards”, opposite to a Schrödinger state ket.'],
      ['Base kets \\(|i\\rangle\\) stay fixed.', 'S', 'The Schrödinger observable does not change, so neither do its eigenkets.'],
      ['The expectation value \\(\\langle\\boldsymbol A\\rangle\\) at time \\(t\\).', 'B', 'Regrouping \\(\\langle\\psi(0)|\\mathcal U^\\dagger\\boldsymbol A\\,\\mathcal U|\\psi(0)\\rangle\\) shows it is the same number.'],
      ['The eigenvalues of an observable (the possible measurement results).', 'B', '\\(\\mathcal U^\\dagger\\boldsymbol A\\,\\mathcal U\\) has the same eigenvalues as \\(\\boldsymbol A\\).'],
      ['The transition amplitude \\(\\langle i|\\,\\mathcal U(t,0)\\,|\\lambda\\rangle\\).', 'B', 'Read it as \\(\\langle i|\\cdot(\\mathcal U|\\lambda\\rangle)\\) or \\((\\langle i|\\,\\mathcal U)\\cdot|\\lambda\\rangle\\): same number.'],
      ['States and operators at \\(t = 0\\).', 'B', 'Because \\(\\mathcal U(0) = \\mathbb I\\), the two pictures agree completely at \\(t = 0\\).'],
      ['The operator itself obeys \\(\\frac{\\mathrm d\\boldsymbol A}{\\mathrm dt} = \\frac{1}{i\\hbar}[\\boldsymbol A, \\boldsymbol H]\\).', 'H', 'This is the Heisenberg equation of motion. In the Schrödinger picture \\(\\boldsymbol A\\) does not move at all.'],
      ['\\(i\\hbar\\,\\frac{\\mathrm d}{\\mathrm dt}|\\psi\\rangle = \\boldsymbol H|\\psi\\rangle\\) describes how the state changes.', 'S', 'The Heisenberg state does not change, so it needs no equation.'],
      ['Base kets obey the wrong-sign equation \\(i\\hbar\\,\\frac{\\mathrm d}{\\mathrm dt}|i(t)\\rangle = -\\boldsymbol H|i(t)\\rangle\\).', 'H', 'They move with \\(\\mathcal U^\\dagger\\), so the sign flips.'],
      ['The operator equation \\(m\\,\\frac{\\mathrm d^2\\vec{\\boldsymbol r}}{\\mathrm dt^2} = -\\nabla\\boldsymbol V(\\vec{\\boldsymbol r})\\) makes sense.', 'H', 'In the Schrödinger picture the operator \\(\\vec{\\boldsymbol r}\\) does not move, so its time derivative is zero.'],
      ['Ehrenfest’s theorem \\(m\\,\\frac{\\mathrm d^2}{\\mathrm dt^2}\\langle\\vec{\\boldsymbol r}\\rangle = -\\langle\\nabla\\boldsymbol V\\rangle\\).', 'B', 'It is about expectation values, which are the same in both pictures.'],
      ['A time-independent Hamiltonian \\(\\boldsymbol H\\).', 'B', '\\(\\mathcal U\\) commutes with \\(\\boldsymbol H\\), so \\(\\mathcal U^\\dagger\\boldsymbol H\\,\\mathcal U = \\boldsymbol H\\): the same operator in both pictures.']
    ];
    var order = [], idx = 0, score = 0, streak = 0, best = 0, answered = false;

    function shuffle() {
      order = CARDS.map(function (_, i) { return i; });
      for (var i = order.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var t = order[i]; order[i] = order[j]; order[j] = t; }
    }
    function setBtns(on) { Object.keys(btns).forEach(function (k) { btns[k].disabled = !on; btns[k].classList.remove('primary'); }); }
    function stats() {
      $('hp-so-n').textContent = Math.min(idx + 1, CARDS.length) + ' / ' + CARDS.length;
      $('hp-so-score').textContent = String(score);
      $('hp-so-streak').textContent = String(streak);
    }
    function render(el, html) { el.innerHTML = html; if (QW.renderMath) QW.renderMath(el); }
    function renderCard(html) { render(card, '<div>' + html + '</div>'); }
    function showCard() {
      answered = false;
      renderCard(CARDS[order[idx]][0]);
      fb.textContent = ''; fb.classList.remove('bad');
      setBtns(true); nextBtn.disabled = true;
      nextBtn.textContent = idx === CARDS.length - 1 ? 'See result' : 'Next card';
      stats();
    }
    function answer(k) {
      if (answered) return;
      answered = true;
      var c = CARDS[order[idx]], ok = k === c[1];
      if (ok) { score++; streak++; best = Math.max(best, streak); } else streak = 0;
      setBtns(false);
      btns[c[1]].classList.add('primary');
      render(fb, (ok ? '✓ Right: ' : '✗ Not quite. It is ' + NAME[c[1]] + '. ') + c[2]);
      fb.classList.toggle('bad', !ok);
      nextBtn.disabled = false;
      stats();
      nextBtn.focus();
    }
    function next() {
      if (!answered) return;
      if (idx < CARDS.length - 1) { idx++; showCard(); return; }
      // finished
      setBtns(false); nextBtn.disabled = true;
      var verdict = score === CARDS.length ? 'Perfect: you have the two pictures sorted.' :
        score >= 12 ? 'Very good. Look again at the cards you missed.' :
        score >= 8 ? 'Good start. Re-read the table above and try again.' : 'Re-read the summary table and the base-ket section, then shuffle again.';
      card.textContent = 'Finished! Score ' + score + ' / ' + CARDS.length + ', best streak ' + best + '.';
      fb.textContent = verdict; fb.classList.remove('bad');
      $('hp-so-n').textContent = CARDS.length + ' / ' + CARDS.length;
    }
    function restart() { shuffle(); idx = 0; score = 0; streak = 0; best = 0; showCard(); }
    btns.S.addEventListener('click', function () { answer('S'); });
    btns.H.addEventListener('click', function () { answer('H'); });
    btns.B.addEventListener('click', function () { answer('B'); });
    nextBtn.addEventListener('click', next);
    $('hp-so-restart').addEventListener('click', restart);
    restart();
  })();
})();
