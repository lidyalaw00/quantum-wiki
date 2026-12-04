/* ==========================================================
   Quantum Wiki · Chapter 2.2 · Stationary states and spin precession
   Widgets:
     ss-pc  Phasor clock (up to 3 energy levels, hbar = 1)
     ss-sp  Spin precession lab (electron spin, omega = eB/m_e)
     ss-tp  Ket clock: omega t from 0 to 4 pi, start in |+>
     ss-cf  Catch the flip (5-round timing challenge)
   ========================================================== */
(function () {
  'use strict';

  var TAU = 2 * Math.PI;
  var E_OVER_M = 1.75882001e11;      // e/m_e in C/kg = rad s^-1 per tesla
  var HBAR_EV = 6.582119569e-16;     // hbar in eV s
  var W_PER_PS = E_OVER_M * 1e-12;   // omega in rad/ps per tesla (about 0.1759)

  /* ---------- small helpers ---------- */
  function $(id) { return document.getElementById(id); }
  function col(name) { return window.QW && QW.color ? QW.color(name) : '#888'; }
  function nice(s) { return String(s).replace(/-/g, '−'); }
  function fx(v, d) { return nice(QW.fmt(v, d)); }
  function tex(el, src, display) { if (el) QW.tex(el, src, display); }
  function texNum(v, d) { return QW.fmt(v, d); }
  var SUP = { '0': '⁰', '1': '¹', '2': '²', '3': '³', '4': '⁴', '5': '⁵', '6': '⁶', '7': '⁷', '8': '⁸', '9': '⁹', '-': '⁻' };
  function sci(v, sig) {
    if (v === 0) return '0';
    var e = Math.floor(Math.log10(Math.abs(v)));
    var m = v / Math.pow(10, e);
    if (Math.abs(m) >= 9.995) { m /= 10; e += 1; }
    var es = String(e).split('').map(function (c) { return SUP[c] || c; }).join('');
    return m.toFixed((sig || 3) - 1) + '×10' + es;
  }
  function pressGroup(group, matchFn) {
    if (!group) return;
    Array.prototype.forEach.call(group.querySelectorAll('button'), function (b) {
      b.setAttribute('aria-pressed', matchFn(b) ? 'true' : 'false');
    });
  }

  /* canvas: size it from CSS (with device pixel ratio) and clear it */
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

  /* One complex-plane dial: circle of radius R = modulus 1, arrow for z = re + i im */
  function dial(g, cx, cy, R, re, im, color, top, bottom) {
    g.strokeStyle = col('line'); g.lineWidth = 1;
    g.beginPath(); g.arc(cx, cy, R, 0, TAU); g.stroke();
    g.beginPath(); g.moveTo(cx - R - 4, cy); g.lineTo(cx + R + 4, cy); g.moveTo(cx, cy - R - 4); g.lineTo(cx, cy + R + 4); g.stroke();
    var m = Math.sqrt(re * re + im * im);
    if (m > 1e-6) {
      // dashed guide circle at the arrow's length (it never changes)
      g.setLineDash([3, 3]); g.strokeStyle = color; g.globalAlpha = 0.45;
      g.beginPath(); g.arc(cx, cy, R * m, 0, TAU); g.stroke();
      g.setLineDash([]); g.globalAlpha = 1;
      arrow(g, cx, cy, cx + R * re, cy - R * im, color, 2.6, 9);
    } else {
      g.fillStyle = col('muted'); g.beginPath(); g.arc(cx, cy, 2.5, 0, TAU); g.fill();
    }
    g.fillStyle = col('ink'); g.textAlign = 'center';
    if (top) { g.textBaseline = 'bottom'; g.fillText(top, cx, cy - R - 6); }
    if (bottom) { g.fillStyle = col('muted'); g.textBaseline = 'top'; g.fillText(bottom, cx, cy + R + 6); }
  }

  /* requestAnimationFrame loop that stops itself; step(dt) returns false to stop */
  function Player(step, onState) {
    var running = false, last = 0;
    function frame(ts) {
      if (!running) return;
      var dt = last ? Math.min(0.1, (ts - last) / 1000) : 0;
      last = ts;
      if (step(dt) === false) { stop(); return; }
      requestAnimationFrame(frame);
    }
    function start() { if (running) return; running = true; last = 0; onState(true); requestAnimationFrame(frame); }
    function stop() { if (!running) return; running = false; onState(false); }
    return { start: start, stop: stop, toggle: function () { if (running) stop(); else start(); }, get running() { return running; } };
  }
  function pauseWhenHidden(el, player) {
    if (!el || !window.IntersectionObserver) return;
    new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (!e.isIntersecting) player.stop(); });
    }).observe(el);
  }
  function stateRow(label) {
    var row = document.createElement('div'); row.className = 'state-row';
    var lab = document.createElement('span'); lab.textContent = label;
    var track = document.createElement('div'); track.className = 'state-track';
    var fill = document.createElement('div'); fill.className = 'state-fill'; track.appendChild(fill);
    var out = document.createElement('output');
    row.appendChild(lab); row.appendChild(track); row.appendChild(out);
    return { row: row, fill: fill, out: out, label: lab };
  }

  /* ==========================================================
     1. Phasor clock
     ========================================================== */
  function initPhasor() {
    var root = $('ss-pc'); if (!root) return;
    var N = 3, TMAX = 25, SPEED = 2;
    var E = [], Wt = [], st = { obs: 'A', t: 0 };
    var eIn = [], eOut = [], wIn = [], wOut = [];
    for (var i = 0; i < N; i++) {
      eIn.push($('ss-pc-e' + (i + 1))); eOut.push($('ss-pc-e' + (i + 1) + '-o'));
      wIn.push($('ss-pc-w' + (i + 1))); wOut.push($('ss-pc-w' + (i + 1) + '-o'));
    }
    var tIn = $('ss-pc-t'), tOut = $('ss-pc-t-o'), playBtn = $('ss-pc-play');
    var dials = $('ss-pc-dials'), plotC = $('ss-pc-plot');
    var nowEl = $('ss-pc-now'), bohrEl = $('ss-pc-bohr'), note = $('ss-pc-note');
    var presetG = $('ss-pc-preset'), obsG = $('ss-pc-obs'), label = $('ss-pc-plot-label');
    var bars = [], barBox = $('ss-pc-bars');
    for (i = 0; i < N; i++) { var r = stateRow('|' + (i + 1) + '⟩'); barBox.appendChild(r.row); bars.push(r); }

    function read() {
      for (var k = 0; k < N; k++) { E[k] = parseFloat(eIn[k].value); Wt[k] = parseFloat(wIn[k].value); }
    }
    function probs() {
      var s = Wt[0] + Wt[1] + Wt[2];
      if (s <= 0) return [1, 0, 0];
      return Wt.map(function (w) { return w / s; });
    }
    function avgA(p, t) {           // <A> for A = sum_{i != j} |i><j|
      var v = 0;
      for (var a = 0; a < N; a++) for (var b = a + 1; b < N; b++) v += 2 * Math.sqrt(p[a] * p[b]) * Math.cos((E[a] - E[b]) * t);
      return v;
    }
    function avgH(p) { return p[0] * E[0] + p[1] * E[1] + p[2] * E[2]; }

    var plot = QW.plot(plotC, { x: [0, TMAX], y: [-1.1, 1.1], xLabel: 't (units of ħ/ε)', yLabel: '⟨A⟩', xTicks: 5, yTicks: 4 });

    function drawDials() {
      var P = prep(dials); if (!P) return;
      var g = P.g, p = probs();
      var cw = P.w / N, R = Math.max(18, Math.min(cw / 2 - 12, (P.h - 44) / 2));
      var colors = ['accent', 'accent2', 'diagram'];
      for (var k = 0; k < N; k++) {
        var a = Math.sqrt(p[k]), ph = -E[k] * st.t;
        dial(g, cw * (k + 0.5), P.h / 2, R, a * Math.cos(ph), a * Math.sin(ph), col(colors[k]),
          'c' + '₁₂₃'[k] + '(t)', 'E' + '₁₂₃'[k] + ' = ' + fx(E[k], 1));
      }
    }

    function update(full) {
      read();
      var p = probs(), t = st.t;
      tOut.textContent = fx(t, 2);
      if (full) {
        for (var k = 0; k < N; k++) {
          eOut[k].textContent = fx(E[k], 1);
          wOut[k].textContent = fx(Wt[k], 2);
          bars[k].fill.style.width = (100 * p[k]).toFixed(1) + '%';
          bars[k].out.textContent = fx(p[k], 2);
        }
        var occ = p.filter(function (x) { return x > 1e-9; }).length;
        pressGroup(presetG, function (b) { return +b.getAttribute('data-p') === occ; });
        // Bohr frequencies between occupied pairs
        var bf = [];
        var SUB = '₁₂₃';
        for (var a = 0; a < N; a++) for (var b = a + 1; b < N; b++) if (p[a] > 1e-9 && p[b] > 1e-9) bf.push('ω' + SUB[a] + SUB[b] + ' = ' + fx(Math.abs(E[a] - E[b]), 1));
        bohrEl.textContent = bf.length ? bf.join(', ') : 'none';
        var bound = 0;
        for (a = 0; a < N; a++) for (b = a + 1; b < N; b++) bound += 2 * Math.sqrt(p[a] * p[b]);
        var opts;
        if (st.obs === 'H') {
          opts = { y: [-3.3, 3.3], yLabel: '⟨H⟩', series: [{ f: function () { return avgH(p); }, color: 'accent', width: 2.4 }] };
        } else {
          var m = Math.max(0.5, bound) * 1.1;
          opts = { y: [-m, m], yLabel: '⟨A⟩', series: [{ f: function (x) { return avgA(p, x); }, color: 'accent', width: 2.2 }] };
        }
        plot.set(opts, true);
        // note
        var nz = [], allSame = true;
        for (k = 0; k < N; k++) if (p[k] > 1e-9) nz.push(k);
        for (k = 1; k < nz.length; k++) if (Math.abs(E[nz[k]] - E[nz[0]]) > 1e-9) allSame = false;
        var txt;
        if (Wt[0] + Wt[1] + Wt[2] <= 0) txt = 'All weights are zero, so the widget uses level 1 only. Raise at least one weight.';
        else if (nz.length === 1) txt = 'Stationary state: only one arrow, so the whole ket just picks up a global phase. Every average stays fixed.';
        else if (allSame) txt = 'The occupied levels have the same energy (degenerate), so all arrows turn together. The state is still an energy eigenstate: stationary.';
        else if (st.obs === 'H') txt = 'Nonstationary state, yet ⟨H⟩ = Σ|cᵢ|²Eᵢ = ' + fx(avgH(p), 2) + ' stays flat: energy is conserved.';
        else if (nz.length === 2) {
          var w12 = Math.abs(E[nz[0]] - E[nz[1]]);
          txt = 'Nonstationary: ⟨A⟩ is a pure wave at the Bohr frequency ω = ' + fx(w12, 2) + ', period 2π/ω = ' + fx(TAU / w12, 2) + '.';
        } else txt = 'Three Bohr frequencies mix, so ⟨A⟩ is no longer a pure wave: you see beats.';
        note.textContent = txt;
      }
      var val = st.obs === 'H' ? avgH(p) : avgA(p, t);
      nowEl.textContent = fx(val, 3);
      plot.set({ vlines: [{ x: t, color: 'accent2', dash: [4, 4] }], points: [{ x: t, y: val, r: 5, color: 'accent2' }] });
      drawDials();
    }
    function setLabel() {
      label.textContent = 'Average value ';
      var s = document.createElement('span'); label.appendChild(s);
      tex(s, st.obs === 'H' ? '\\langle H\\rangle(t)' : '\\langle A\\rangle(t)');
    }

    var player = Player(function (dt) {
      st.t += dt * SPEED;
      if (st.t >= TMAX) { st.t = TMAX; tIn.value = TMAX; update(false); return false; }
      tIn.value = st.t; update(false);
    }, function (on) { playBtn.textContent = on ? 'Pause' : 'Play'; });
    pauseWhenHidden(root, player);

    playBtn.addEventListener('click', function () {
      if (!player.running && st.t >= TMAX - 1e-6) { st.t = 0; tIn.value = 0; update(false); }
      player.toggle();
    });
    $('ss-pc-reset').addEventListener('click', function () { player.stop(); st.t = 0; tIn.value = 0; update(false); });
    tIn.addEventListener('input', function () { st.t = parseFloat(tIn.value); update(false); });
    eIn.concat(wIn).forEach(function (inp) { inp.addEventListener('input', function () { update(true); }); });
    presetG.addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b) return;
      var n = +b.getAttribute('data-p');
      var w = n === 1 ? [1, 0, 0] : n === 2 ? [0.5, 0.5, 0] : [0.34, 0.33, 0.33];
      for (var k = 0; k < N; k++) wIn[k].value = w[k];
      update(true);
    });
    obsG.addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b) return;
      st.obs = b.getAttribute('data-o');
      pressGroup(obsG, function (x) { return x === b; });
      setLabel(); update(true);
    });
    watch(dials, drawDials);
    setLabel();
    update(true);
  }

  /* ==========================================================
     2. Spin precession lab
     ========================================================== */
  function initPrecession() {
    var root = $('ss-sp'); if (!root) return;
    var TMAX = 100, SPEED = 12;   // ps, ps per second of animation
    var st = { B: 1, tilt: 0, th: 90, ph: 0, t: 0, az: -0.6, el: 0.38 };
    var bIn = $('ss-sp-b'), tiltIn = $('ss-sp-tilt'), thIn = $('ss-sp-th'), phIn = $('ss-sp-ph'), tIn = $('ss-sp-t');
    var playBtn = $('ss-sp-play'), startG = $('ss-sp-start');
    var sphere = $('ss-sp-sphere'), ketEl = $('ss-sp-ket'), note = $('ss-sp-note');
    var probBox = $('ss-sp-probs'), rows = [];
    ['x', 'y', 'z'].forEach(function (a) { var r = stateRow(a); probBox.appendChild(r.row); rows.push(r); });

    function omega() { return W_PER_PS * st.B; }              // rad/ps
    function fieldDir() { var b = st.tilt * Math.PI / 180; return [Math.sin(b), 0, Math.cos(b)]; }
    function startKet() {
      var th = st.th * Math.PI / 180, ph = st.ph * Math.PI / 180;
      return [[Math.cos(th / 2), 0], [Math.sin(th / 2) * Math.cos(ph), Math.sin(th / 2) * Math.sin(ph)]];
    }
    // U = cos(a/2) I - i sin(a/2) n.sigma, with n.sigma = [[nz, nx], [nx, -nz]] (ny = 0)
    function evolve(a) {
      var n = fieldDir(), k = startKet(), c = Math.cos(a / 2), s = Math.sin(a / 2);
      var c0 = k[0], c1 = k[1];
      var m0 = [n[2] * c0[0] + n[0] * c1[0], n[2] * c0[1] + n[0] * c1[1]];   // (n.sigma c)_0
      var m1 = [n[0] * c0[0] - n[2] * c1[0], n[0] * c0[1] - n[2] * c1[1]];   // (n.sigma c)_1
      // -i * s * m = s * (m_im, -m_re)
      return [[c * c0[0] + s * m0[1], c * c0[1] - s * m0[0]], [c * c1[0] + s * m1[1], c * c1[1] - s * m1[0]]];
    }
    function bloch(k) {
      var a = k[0], b = k[1];
      // x = 2 Re(a* b), y = 2 Im(a* b), z = |a|^2 - |b|^2
      return [2 * (a[0] * b[0] + a[1] * b[1]), 2 * (a[0] * b[1] - a[1] * b[0]), a[0] * a[0] + a[1] * a[1] - b[0] * b[0] - b[1] * b[1]];
    }
    function rAt(t) { return bloch(evolve(omega() * t)); }
    function rot(v, n, a) {          // Rodrigues rotation of v about unit n by angle a
      var c = Math.cos(a), s = Math.sin(a), d = v[0] * n[0] + v[1] * n[1] + v[2] * n[2];
      var cx = [n[1] * v[2] - n[2] * v[1], n[2] * v[0] - n[0] * v[2], n[0] * v[1] - n[1] * v[0]];
      return [0, 1, 2].map(function (i) { return v[i] * c + cx[i] * s + n[i] * d * (1 - c); });
    }

    var plot = QW.plot($('ss-sp-plot'), {
      x: [0, TMAX], y: [-1.15, 1.15], xLabel: 't (ps)', yLabel: '⟨S⟩ / (ħ/2)', xTicks: 5, yTicks: 4, legend: true,
      series: []
    });

    function drawSphere() {
      var P = prep(sphere); if (!P) return;
      var g = P.g, w = P.w, h = P.h;
      var R = Math.min(w * 0.36, h * 0.37), cx = w / 2, cy = h / 2 + 8;
      var ca = Math.cos(st.az), sa = Math.sin(st.az), ce = Math.cos(st.el), se = Math.sin(st.el);
      function pr(v) {
        var xr = v[0] * ca - v[1] * sa, yr = v[0] * sa + v[1] * ca;
        return [cx + R * yr, cy - R * (v[2] * ce - xr * se), xr * ce + v[2] * se];
      }
      var ink = col('ink'), muted = col('muted'), line = col('line'), acc = col('accent'), acc2 = col('accent2');
      // sphere outline
      g.strokeStyle = line; g.lineWidth = 1.4;
      g.beginPath(); g.arc(cx, cy, R, 0, TAU); g.stroke();
      // equator: front solid, back dashed
      function curve(fn, n, color, width, frontAlpha, backAlpha, dashBack) {
        var prev = null;
        for (var i = 0; i <= n; i++) {
          var q = pr(fn(i / n));
          if (prev) {
            var front = (prev[2] + q[2]) / 2 >= 0;
            g.strokeStyle = color; g.lineWidth = width; g.globalAlpha = front ? frontAlpha : backAlpha;
            g.setLineDash(!front && dashBack ? [4, 4] : []);
            g.beginPath(); g.moveTo(prev[0], prev[1]); g.lineTo(q[0], q[1]); g.stroke();
          }
          prev = q;
        }
        g.globalAlpha = 1; g.setLineDash([]);
      }
      curve(function (u) { return [Math.cos(TAU * u), Math.sin(TAU * u), 0]; }, 96, muted, 1, 0.6, 0.35, true);
      // axes
      var o = pr([0, 0, 0]);
      [['x', [1, 0, 0]], ['y', [0, 1, 0]], ['z', [0, 0, 1]]].forEach(function (ax) {
        var a = pr(ax[1].map(function (c) { return -1.15 * c; })), b = pr(ax[1].map(function (c) { return 1.18 * c; }));
        g.strokeStyle = muted; g.lineWidth = 1; g.globalAlpha = 0.55; g.setLineDash([3, 3]);
        g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.stroke();
        g.setLineDash([]); g.globalAlpha = 1;
        var L = pr(ax[1].map(function (c) { return 1.3 * c; }));
        g.fillStyle = muted; g.textAlign = 'center'; g.textBaseline = 'middle';
        g.fillText(ax[0], L[0] + (ax[0] === 'z' ? 10 : 0), L[1]);
      });
      var n = fieldDir(), om = omega(), r0 = bloch(startKet()), r = rAt(st.t), alpha = om * st.t;
      var d = r0[0] * n[0] + r0[1] * n[1] + r0[2] * n[2];
      var moving = om > 0 && Math.abs(d) < 0.9995;
      // full orbit (dashed) and swept trail (solid)
      if (moving) {
        curve(function (u) { return rot(r0, n, TAU * u); }, 120, acc, 1.4, 0.55, 0.3, true);
        var sw = Math.min(alpha, TAU);
        if (sw > 0.01) curve(function (u) { return rot(r0, n, sw * u); }, Math.max(8, Math.round(60 * sw / TAU)), acc, 3, 0.55, 0.3, false);
        // cone: centre of the circle on the field axis, and the radius to the tip
        var cc = pr(n.map(function (c) { return c * d; })), tip0 = pr(r);
        g.strokeStyle = acc; g.globalAlpha = 0.5; g.lineWidth = 1; g.setLineDash([2, 3]);
        g.beginPath(); g.moveTo(cc[0], cc[1]); g.lineTo(tip0[0], tip0[1]); g.stroke();
        g.setLineDash([]); g.globalAlpha = 1;
      }
      // start marker
      var s0 = pr(r0);
      g.strokeStyle = acc; g.lineWidth = 1.6; g.beginPath(); g.arc(s0[0], s0[1], 5, 0, TAU); g.stroke();
      // field arrow
      var fb = pr(n.map(function (c) { return 1.32 * c; }));
      g.globalAlpha = st.B > 0 ? 1 : 0.4;
      arrow(g, o[0], o[1], fb[0], fb[1], acc2, 3, 11);
      g.globalAlpha = 1;
      g.fillStyle = acc2; g.textAlign = 'right'; g.textBaseline = 'middle';
      g.font = '600 13px ' + getComputedStyle(document.body).fontFamily;
      g.fillText(st.B > 0 ? 'B' : 'B = 0', fb[0] - 9, fb[1] + 2);
      // spin arrow
      var tp = pr(r);
      arrow(g, o[0], o[1], tp[0], tp[1], acc, 3.4, 12);
      g.fillStyle = acc; g.textAlign = tp[0] >= o[0] ? 'left' : 'right'; g.textBaseline = 'bottom';
      g.fillText('⟨S⟩', tp[0] + (tp[0] >= o[0] ? 8 : -8), tp[1] - 4);
      g.fillStyle = ink; g.beginPath(); g.arc(o[0], o[1], 2.5, 0, TAU); g.fill();
      g.font = '12px ' + getComputedStyle(document.body).fontFamily;
      g.fillStyle = muted; g.textAlign = 'left'; g.textBaseline = 'top';
      g.fillText('drag sideways to turn', 8, 8);
    }

    function ketTex(k) {
      var parts = [];
      [0, 1].forEach(function (i) {
        var re = k[i][0], im = k[i][1], m = Math.sqrt(re * re + im * im);
        if (m < 5e-4) return;
        var ph = Math.atan2(im, re), term = texNum(m, 3);
        if (Math.abs(ph) > 5e-3) term += '\\,e^{' + (ph < 0 ? '-' : '+') + texNum(Math.abs(ph), 2) + 'i}';
        parts.push(term + '\\,|' + i + '\\rangle');
      });
      return '|\\psi(t)\\rangle = ' + parts.join(' + ');
    }

    function update(full) {
      var om = omega(), n = fieldDir(), r = rAt(st.t), k = evolve(om * st.t);
      $('ss-sp-t-o').textContent = fx(st.t, 1);
      if (full) {
        $('ss-sp-b-o').textContent = fx(st.B, 2);
        $('ss-sp-tilt-o').textContent = st.tilt + '°';
        $('ss-sp-th-o').textContent = st.th + '°';
        $('ss-sp-ph-o').textContent = st.ph + '°';
        pressGroup(startG, function (b) {
          var th = +b.getAttribute('data-th'), ph = +b.getAttribute('data-ph');
          return th === st.th && (th === 0 || th === 180 || ph === st.ph);
        });
        var wS = E_OVER_M * st.B;
        $('ss-sp-w').textContent = sci(wS, 3);
        $('ss-sp-f').textContent = st.B > 0 ? fx(wS / TAU / 1e9, 1) + ' GHz' : '0';
        $('ss-sp-T').textContent = st.B > 0 ? fx(TAU / om, 1) + ' ps' : '∞';
        var eu = HBAR_EV * wS * 1e6;
        $('ss-sp-E').textContent = fx(eu, eu < 10 ? 1 : 0) + ' μeV';
        plot.set({
          series: [
            { f: function (t) { return rAt(t)[0]; }, color: 'accent', width: 2.2, label: '⟨Sx⟩' },
            { f: function (t) { return rAt(t)[1]; }, color: 'accent2', width: 2.2, label: '⟨Sy⟩' },
            { f: function (t) { return rAt(t)[2]; }, color: 'ink', width: 1.8, dash: [6, 4], label: '⟨Sz⟩' }
          ]
        }, true);
      }
      plot.set({ vlines: [{ x: st.t, color: 'muted', dash: [4, 4] }] });
      for (var i = 0; i < 3; i++) {
        var p = (1 + r[i]) / 2;
        rows[i].fill.style.width = (100 * p).toFixed(1) + '%';
        rows[i].out.textContent = fx(p, 2);
      }
      tex(ketEl, ketTex(k), false);
      var d = r[0] * n[0] + r[1] * n[1] + r[2] * n[2];
      var txt;
      if (st.B === 0) txt = 'No field (B = 0), so H = 0 and nothing turns.';
      else if (Math.abs(d) > 0.9995) txt = 'The spin points ' + (d > 0 ? 'along' : 'against') + ' the field: an energy eigenstate, so a stationary state. Only the global phase of the ket turns; the arrow stays put.';
      else {
        var ang = Math.acos(Math.max(-1, Math.min(1, d))) * 180 / Math.PI;
        txt = 'Precessing on a cone at ' + fx(ang, 0) + '° to the field. So far ωt = ' + fx(om * st.t, 2) + ' rad = ' + fx(om * st.t / TAU, 2) + ' turns.';
        if (st.tilt === 0) txt += ' ⟨Sz⟩ stays at ' + fx(r[2], 2) + ' because Sz commutes with H.';
      }
      note.textContent = txt;
      drawSphere();
    }

    var player = Player(function (dt) {
      st.t += dt * SPEED;
      if (st.t >= TMAX) { st.t = TMAX; tIn.value = TMAX; update(false); return false; }
      tIn.value = st.t; update(false);
    }, function (on) { playBtn.textContent = on ? 'Pause' : 'Play'; });
    pauseWhenHidden(root, player);

    playBtn.addEventListener('click', function () {
      if (!player.running && st.t >= TMAX - 1e-6) { st.t = 0; tIn.value = 0; update(false); }
      player.toggle();
    });
    $('ss-sp-reset').addEventListener('click', function () { player.stop(); st.t = 0; tIn.value = 0; update(false); });
    tIn.addEventListener('input', function () { st.t = parseFloat(tIn.value); update(false); });
    bIn.addEventListener('input', function () { st.B = parseFloat(bIn.value); update(true); });
    tiltIn.addEventListener('input', function () { st.tilt = parseInt(tiltIn.value, 10); update(true); });
    thIn.addEventListener('input', function () { st.th = parseInt(thIn.value, 10); update(true); });
    phIn.addEventListener('input', function () { st.ph = parseInt(phIn.value, 10); update(true); });
    startG.addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b) return;
      st.th = +b.getAttribute('data-th'); st.ph = +b.getAttribute('data-ph');
      thIn.value = st.th; phIn.value = st.ph;
      update(true);
    });
    // drag to turn the view (horizontal drag; vertical drag with a mouse tilts it)
    var drag = null;
    sphere.addEventListener('pointerdown', function (e) {
      drag = { x: e.clientX, y: e.clientY, az: st.az, el: st.el, mouse: e.pointerType === 'mouse' };
      try { sphere.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
      sphere.style.cursor = 'grabbing';
    });
    sphere.addEventListener('pointermove', function (e) {
      if (!drag) return;
      st.az = drag.az + (e.clientX - drag.x) * 0.012;
      if (drag.mouse) st.el = Math.max(-0.3, Math.min(1.1, drag.el + (e.clientY - drag.y) * 0.008));
      drawSphere();
    });
    function endDrag() { drag = null; sphere.style.cursor = ''; }
    sphere.addEventListener('pointerup', endDrag);
    sphere.addEventListener('pointercancel', endDrag);
    watch(sphere, drawSphere);

    st.B = parseFloat(bIn.value); st.tilt = parseInt(tiltIn.value, 10);
    st.th = parseInt(thIn.value, 10); st.ph = parseInt(phIn.value, 10); st.t = parseFloat(tIn.value);
    update(true);
  }

  /* ==========================================================
     3. Ket clock: omega t from 0 to 4 pi, start in |+>
     ========================================================== */
  function initKetClock() {
    var root = $('ss-tp'); if (!root) return;
    var st = { a: 0 };   // omega t in degrees
    var aIn = $('ss-tp-wt'), aOut = $('ss-tp-wt-o'), playBtn = $('ss-tp-play'), jumpG = $('ss-tp-jump');
    var dials = $('ss-tp-dials'), ketEl = $('ss-tp-ket'), note = $('ss-tp-note');
    var NAMES = ['0', 'π', '2π', '3π', '4π'];
    var SPECIAL = {
      0: '= |+\\rangle',
      90: '= e^{-i\\pi/4}\\,|S_y;+\\rangle',
      180: '= -i\\,|-\\rangle',
      270: '= e^{-3i\\pi/4}\\,|S_y;-\\rangle',
      360: '= -|+\\rangle',
      450: '= -e^{-i\\pi/4}\\,|S_y;+\\rangle',
      540: '= +i\\,|-\\rangle',
      630: '= -e^{-3i\\pi/4}\\,|S_y;-\\rangle',
      720: '= +|+\\rangle'
    };
    var plot = QW.plot($('ss-tp-plot'), {
      x: [0, 720], y: [-1.15, 1.15], xTicks: [0, 180, 360, 540, 720], yTicks: [-1, -0.5, 0, 0.5, 1],
      xFormat: function (v) { return NAMES[Math.round(v / 180)] || ''; }, xLabel: 'ωt', legend: true,
      series: [
        { f: function (x) { return Math.cos(x * Math.PI / 360); }, color: 'accent', width: 2.2, label: '⟨+|ψ⟩' },
        { f: function (x) { var c = Math.cos(x * Math.PI / 360); return c * c; }, color: 'accent2', width: 2.2, dash: [6, 4], label: '|⟨+|ψ⟩|²' }
      ]
    });

    function drawDials() {
      var P = prep(dials); if (!P) return;
      var g = P.g, cw = P.w / 3, R = Math.max(18, Math.min(cw / 2 - 16, (P.h - 44) / 2));
      var h = st.a * Math.PI / 360, s2 = Math.SQRT1_2;   // half angle in radians
      dial(g, cw * 0.5, P.h / 2, R, s2 * Math.cos(-h), s2 * Math.sin(-h), col('accent'), 'c₀ (up)', 'turns −ωt/2');
      dial(g, cw * 1.5, P.h / 2, R, s2 * Math.cos(h), s2 * Math.sin(h), col('accent2'), 'c₁ (down)', 'turns +ωt/2');
      var a = st.a * Math.PI / 180;
      dial(g, cw * 2.5, P.h / 2, R, Math.cos(a), Math.sin(a), col('diagram'), 'spin (top view)', 'turns ωt');
      g.fillStyle = col('muted'); g.textAlign = 'left'; g.textBaseline = 'middle';
      g.textAlign = 'left'; g.fillText('x', cw * 2.5 + R + 5, P.h / 2);
      g.textBaseline = 'top'; g.fillText('y', cw * 2.5 + 5, P.h / 2 - R + 1);
    }

    function update() {
      var a = st.a, h = a * Math.PI / 360;
      aOut.textContent = Math.round(a) + '°';
      var amp = Math.cos(h);
      $('ss-tp-amp').textContent = fx(amp, 3);
      $('ss-tp-prob').textContent = fx(amp * amp, 3);
      plot.set({ vlines: [{ x: a, color: 'muted', dash: [4, 4] }], points: [{ x: a, y: amp, r: 5, color: 'accent' }, { x: a, y: amp * amp, r: 4, color: 'accent2' }] });
      var key = Math.round(a);
      var hp = texNum(a / 360, 2);   // omega t / 2 in units of pi
      var src = a < 1e-9
        ? '|\\psi\\rangle = \\tfrac{1}{\\sqrt2}\\big(|0\\rangle + |1\\rangle\\big)'
        : '|\\psi\\rangle = \\tfrac{1}{\\sqrt2}\\big(e^{-' + hp + '\\pi i}|0\\rangle + e^{+' + hp + '\\pi i}|1\\rangle\\big)';
      if (Math.abs(a - key) < 1e-9 && SPECIAL[key]) src += ' ' + SPECIAL[key];
      tex(ketEl, src, false);
      pressGroup(jumpG, function (b) { return +b.getAttribute('data-a') === key && Math.abs(a - key) < 1e-9; });
      var txt;
      if (key === 0) txt = 'Start: spin along +x, ket |+⟩.';
      else if (key === 720) txt = 'ωt = 4π: two full turns of the arrow, and only now is the ket exactly +|+⟩ again.';
      else if (key === 360) txt = 'ωt = 2π: the arrow is back along +x and every probability is the same as at the start, but the ket is −|+⟩. The amplitude is −1; its square, the probability, is 1.';
      else if (key === 180 || key === 540) txt = 'The arrow points along −x: the probability of +x is 0. The state is orthogonal to the start.';
      else txt = 'The arrow has turned by ωt = ' + Math.round(a) + '°, each coefficient by only half of that (' + fx(a / 2, 0) + '°), in opposite directions.';
      note.textContent = txt;
      drawDials();
    }

    var player = Player(function (dt) {
      st.a += dt * 90;
      if (st.a >= 720) { st.a = 720; aIn.value = 720; update(); return false; }
      aIn.value = st.a; update();
    }, function (on) { playBtn.textContent = on ? 'Pause' : 'Play'; });
    pauseWhenHidden(root, player);
    playBtn.addEventListener('click', function () {
      if (!player.running && st.a >= 720 - 1e-6) { st.a = 0; aIn.value = 0; update(); }
      player.toggle();
    });
    aIn.addEventListener('input', function () { st.a = parseFloat(aIn.value); update(); });
    jumpG.addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b) return;
      player.stop(); st.a = +b.getAttribute('data-a'); aIn.value = st.a; update();
    });
    watch(dials, drawDials);
    st.a = parseFloat(aIn.value) || 0;
    update();
  }

  /* ==========================================================
     4. Catch the flip (5 rounds, 100 spins per round)
     ========================================================== */
  function initCatch() {
    var root = $('ss-cf'); if (!root) return;
    var ROUNDS = 5, SPINS = 100;
    var task = $('ss-cf-task'), inp = $('ss-cf-t'), go = $('ss-cf-go'), next = $('ss-cf-next'), out = $('ss-cf-out');
    var st = { round: 1, B: 1, score: 0, measured: false, used: [] };
    function pickB() {
      var B;
      do { B = (3 + Math.floor(Math.random() * 18)) / 10; } while (st.used.indexOf(B) !== -1 && st.used.length < 18);
      st.used.push(B);
      return B;
    }
    function showTask() {
      var done = st.measured ? st.round : st.round - 1;
      task.textContent = 'Round ' + st.round + ' of ' + ROUNDS + ' · Field B = ' + st.B.toFixed(1) + ' T along z · spin starts along +x · score so far: ' + st.score + ' of ' + (SPINS * done) + '.';
    }
    function newGame() {
      st.round = 1; st.score = 0; st.used = []; st.B = pickB(); st.measured = false;
      inp.value = ''; inp.disabled = false; go.disabled = false; next.disabled = true; next.textContent = 'Next round';
      out.innerHTML = '<p class="widget-note" style="margin:0">Type a time and press “Measure 100 spins”.</p>';
      showTask();
    }
    function measure() {
      if (st.measured) return;
      var raw = inp.value.trim().replace(',', '.');
      var t = parseFloat(raw);
      if (raw === '' || !/^(\d+\.?\d*|\.\d+)(e-?\d+)?$/i.test(raw) || !isFinite(t)) {
        out.innerHTML = '<p class="widget-note bad" style="margin:0">Type a time in picoseconds, for example 12.5.</p>';
        return;
      }
      var om = W_PER_PS * st.B, a = om * t, p = Math.pow(Math.sin(a / 2), 2);
      var hits = 0;
      for (var i = 0; i < SPINS; i++) if (Math.random() < p) hits++;
      st.score += hits; st.measured = true;
      inp.disabled = true; go.disabled = true; next.disabled = false;
      var best = Math.PI / om;
      var verdict = p > 0.98 ? 'Excellent timing!' : p > 0.85 ? 'Close. A little more care with the time gets every spin.' : p > 0.4 ? 'Partly flipped. The spin was still on its way round.' : 'Mostly still along +x. Check your ω.';
      out.innerHTML =
        '<div class="stat-grid">' +
        '<div class="stat"><span class="out-label">ωt</span><b>' + fx(a / Math.PI, 2) + 'π</b></div>' +
        '<div class="stat"><span class="out-label">Chance of −x</span><b>' + fx(100 * p, 1) + '%</b></div>' +
        '<div class="stat"><span class="out-label">Spins along −x</span><b>' + hits + ' / ' + SPINS + '</b></div>' +
        '</div>' +
        '<div class="bar-bg" aria-hidden="true"><div class="bar-fill" style="width:' + hits + '%"></div></div>' +
        '<p class="widget-note" style="margin:0">' + verdict + ' Best time this round: t = π/ω = ' + fx(best, 1) + ' ps (or 3, 5, … times that).</p>';
      if (st.round === ROUNDS) {
        var total = SPINS * ROUNDS, frac = st.score / total;
        var grade = frac >= 0.95 ? 'Precession master.' : frac >= 0.8 ? 'Very good.' : frac >= 0.5 ? 'Getting there.' : 'Try again with the hint.';
        out.innerHTML += '<p style="margin:10px 0 0"><strong>Final score: ' + st.score + ' of ' + total + '.</strong> ' + grade + '</p>';
        next.textContent = 'Play again';
        task.textContent = 'Game over · final score ' + st.score + ' of ' + total + '.';
      } else {
        showTask();
      }
    }
    go.addEventListener('click', measure);
    inp.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); measure(); } });
    next.addEventListener('click', function () {
      if (!st.measured) return;
      if (st.round >= ROUNDS) { newGame(); return; }
      st.round += 1; st.B = pickB(); st.measured = false;
      inp.value = ''; inp.disabled = false; go.disabled = false; next.disabled = true;
      out.innerHTML = '<p class="widget-note" style="margin:0">New field. Type a time and press “Measure 100 spins”.</p>';
      showTask(); inp.focus();
    });
    newGame();
  }

  function init() {
    if (!window.QW || !QW.plot) return;
    initPhasor();
    initPrecession();
    initKetClock();
    initCatch();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
