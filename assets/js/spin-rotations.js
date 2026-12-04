/* ==========================================================
   Quantum Wiki · Chapter 3.2 · Rotating a spin 1/2
   Widgets:
     sr-bh   Truncated Baker–Hausdorff series vs cos(phi), -sin(phi)
     sr-pw   Pauli workbench: (a.s)(b.s) = a.b I + i (a x b).s
     sr-rot  Spinor rotator: D(n, phi) on a spinor, Bloch sphere, dials
     sr-ni   Neutron interferometer: I = (1 + cos(phi/2)) / 2
     sr-es   Eigenspinor builder: D_z(alpha) D_y(beta) |0>
   Conventions: spinor = [c0, c1], complex number = [re, im].
   ========================================================== */
(function () {
  'use strict';

  var TAU = 2 * Math.PI, DEG = Math.PI / 180;

  /* ---------- small helpers ---------- */
  function $(id) { return document.getElementById(id); }
  function col(name) { return window.QW && QW.color ? QW.color(name) : '#888'; }
  function nice(s) { return String(s).replace(/-/g, '−'); }
  function fx(v, d) { return nice(QW.fmt(v, d)); }
  function tex(el, src, display) { if (el) QW.tex(el, src, display); }
  function pressGroup(group, matchFn) {
    if (!group) return;
    Array.prototype.forEach.call(group.querySelectorAll('button'), function (b) {
      b.setAttribute('aria-pressed', matchFn(b) ? 'true' : 'false');
    });
  }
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
    return { start: start, stop: stop, get running() { return running; } };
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
    return { row: row, fill: fill, out: out };
  }

  /* ---------- complex numbers and 2x2 matrices ---------- */
  function cmul(a, b) { return [a[0] * b[0] - a[1] * b[1], a[0] * b[1] + a[1] * b[0]]; }
  function cadd(a, b) { return [a[0] + b[0], a[1] + b[1]]; }
  function cconj(a) { return [a[0], -a[1]]; }
  function apply(M, v) { return [cadd(cmul(M[0][0], v[0]), cmul(M[0][1], v[1])), cadd(cmul(M[1][0], v[0]), cmul(M[1][1], v[1]))]; }
  function matmul(A, B) {
    return [[cadd(cmul(A[0][0], B[0][0]), cmul(A[0][1], B[1][0])), cadd(cmul(A[0][0], B[0][1]), cmul(A[0][1], B[1][1]))],
            [cadd(cmul(A[1][0], B[0][0]), cmul(A[1][1], B[1][0])), cadd(cmul(A[1][0], B[0][1]), cmul(A[1][1], B[1][1]))]];
  }
  function inner(a, b) { return cadd(cmul(cconj(a[0]), b[0]), cmul(cconj(a[1]), b[1])); } // <a|b>
  /* D(n, phi) = cos(phi/2) I - i sin(phi/2) n.sigma */
  function Dmat(n, phi) {
    var c = Math.cos(phi / 2), s = Math.sin(phi / 2);
    return [[[c, -n[2] * s], [-n[1] * s, -n[0] * s]],
            [[n[1] * s, -n[0] * s], [c, n[2] * s]]];
  }
  /* a.sigma as a complex 2x2 matrix */
  function dotSigma(a) { return [[[a[2], 0], [a[0], -a[1]]], [[a[0], a[1]], [-a[2], 0]]]; }
  function bloch(k) {
    var a = k[0], b = k[1];
    return [2 * (a[0] * b[0] + a[1] * b[1]), 2 * (a[0] * b[1] - a[1] * b[0]), a[0] * a[0] + a[1] * a[1] - b[0] * b[0] - b[1] * b[1]];
  }
  function rot(v, n, a) {          // Rodrigues: rotate 3-vector v about unit n by angle a
    var c = Math.cos(a), s = Math.sin(a), d = v[0] * n[0] + v[1] * n[1] + v[2] * n[2];
    var cx = [n[1] * v[2] - n[2] * v[1], n[2] * v[0] - n[0] * v[2], n[0] * v[1] - n[1] * v[0]];
    return [0, 1, 2].map(function (i) { return v[i] * c + cx[i] * s + n[i] * d * (1 - c); });
  }
  function dir(th, ph) { return [Math.sin(th) * Math.cos(ph), Math.sin(th) * Math.sin(ph), Math.cos(th)]; }

  /* complex number as TeX, d decimals, tiny parts dropped */
  function ctex(z, d) {
    d = d == null ? 3 : d;
    var eps = 0.5 * Math.pow(10, -d);
    var re = Math.abs(z[0]) < eps ? 0 : z[0], im = Math.abs(z[1]) < eps ? 0 : z[1];
    var rs = QW.fmt(re, d), is = QW.fmt(Math.abs(im), d);
    if (re === 0 && im === 0) return '0';
    if (im === 0) return rs;
    var imPart = (is === QW.fmt(1, d) ? '' : is) + 'i';
    if (re === 0) return (im < 0 ? '-' : '') + imPart;
    return rs + (im < 0 ? ' - ' : ' + ') + imPart;
  }
  function mtex(M, d) {
    return '\\begin{pmatrix} ' + ctex(M[0][0], d) + ' & ' + ctex(M[0][1], d) + ' \\\\ ' + ctex(M[1][0], d) + ' & ' + ctex(M[1][1], d) + ' \\end{pmatrix}';
  }
  function vtex(v, d) { return '\\begin{pmatrix} ' + ctex(v[0], d) + ' \\\\ ' + ctex(v[1], d) + ' \\end{pmatrix}'; }
  function ctext(z, d) { return nice(ctex(z, d)).replace(/ /g, ' '); }

  /* ---------- a small projected Bloch sphere ---------- */
  function Sphere(canvas, draw) {
    var view = { az: 0.55, el: 0.32 };
    function render() {
      var P = prep(canvas); if (!P) return;
      var g = P.g, w = P.w, h = P.h;
      var R = Math.min(w * 0.36, h * 0.36), cx = w / 2, cy = h / 2 + 6;
      var ca = Math.cos(view.az), sa = Math.sin(view.az), ce = Math.cos(view.el), se = Math.sin(view.el);
      function pr(v) {
        var xr = v[0] * ca - v[1] * sa, yr = v[0] * sa + v[1] * ca;
        return [cx + R * yr, cy - R * (v[2] * ce - xr * se), xr * ce + v[2] * se];
      }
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
      var muted = col('muted'), line = col('line');
      g.strokeStyle = line; g.lineWidth = 1.4;
      g.beginPath(); g.arc(cx, cy, R, 0, TAU); g.stroke();
      curve(function (u) { return [Math.cos(TAU * u), Math.sin(TAU * u), 0]; }, 96, muted, 1, 0.6, 0.35, true);
      [['x', [1, 0, 0]], ['y', [0, 1, 0]], ['z', [0, 0, 1]]].forEach(function (ax) {
        var a = pr(ax[1].map(function (c) { return -1.12 * c; })), b = pr(ax[1].map(function (c) { return 1.15 * c; }));
        g.strokeStyle = muted; g.lineWidth = 1; g.globalAlpha = 0.55; g.setLineDash([3, 3]);
        g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.stroke();
        g.setLineDash([]); g.globalAlpha = 1;
        var L = pr(ax[1].map(function (c) { return 1.27 * c; }));
        g.fillStyle = muted; g.textAlign = 'center'; g.textBaseline = 'middle';
        g.fillText(ax[0], L[0] + (ax[0] === 'z' ? 10 : 0), L[1]);
      });
      var o = pr([0, 0, 0]);
      var api = {
        g: g, pr: pr, o: o, curve: curve,
        arrowTo: function (v, color, width, label, alpha) {
          var t = pr(v);
          g.globalAlpha = alpha == null ? 1 : alpha;
          arrow(g, o[0], o[1], t[0], t[1], color, width || 3, 11);
          if (label) {
            g.fillStyle = color; g.textAlign = t[0] >= o[0] ? 'left' : 'right'; g.textBaseline = 'bottom';
            g.font = '600 13px ' + getComputedStyle(document.body).fontFamily;
            g.fillText(label, t[0] + (t[0] >= o[0] ? 7 : -7), t[1] - 3);
            g.font = '12px ' + getComputedStyle(document.body).fontFamily;
          }
          g.globalAlpha = 1;
        },
        marker: function (v, color) {
          var t = pr(v); g.strokeStyle = color; g.lineWidth = 1.6;
          g.beginPath(); g.arc(t[0], t[1], 5, 0, TAU); g.stroke();
        }
      };
      draw(api);
      g.fillStyle = col('ink'); g.beginPath(); g.arc(o[0], o[1], 2.5, 0, TAU); g.fill();
      g.fillStyle = muted; g.textAlign = 'left'; g.textBaseline = 'top';
      g.fillText('drag sideways to turn', 8, 8);
    }
    // drag to change the view azimuth
    var drag = null;
    canvas.addEventListener('pointerdown', function (e) { drag = { x: e.clientX, az: view.az }; canvas.style.cursor = 'grabbing'; });
    window.addEventListener('pointermove', function (e) {
      if (!drag) return;
      view.az = drag.az - (e.clientX - drag.x) * 0.01; render();
    });
    window.addEventListener('pointerup', function () { if (drag) { drag = null; canvas.style.cursor = ''; } });
    watch(canvas, render);
    return { render: render, view: view };
  }

  /* one complex-plane dial for a spinor component */
  function dial(g, cx, cy, R, z, ghost, color, top, bottom) {
    g.strokeStyle = col('line'); g.lineWidth = 1;
    g.beginPath(); g.arc(cx, cy, R, 0, TAU); g.stroke();
    g.beginPath(); g.moveTo(cx - R - 4, cy); g.lineTo(cx + R + 4, cy); g.moveTo(cx, cy - R - 4); g.lineTo(cx, cy + R + 4); g.stroke();
    if (ghost && Math.hypot(ghost[0], ghost[1]) > 1e-3) {
      g.globalAlpha = 0.3; arrow(g, cx, cy, cx + R * ghost[0], cy - R * ghost[1], col('muted'), 2.2, 8); g.globalAlpha = 1;
    }
    if (Math.hypot(z[0], z[1]) > 1e-3) arrow(g, cx, cy, cx + R * z[0], cy - R * z[1], color, 2.8, 9);
    else { g.fillStyle = col('muted'); g.beginPath(); g.arc(cx, cy, 2.5, 0, TAU); g.fill(); }
    g.fillStyle = col('ink'); g.textAlign = 'center';
    if (top) { g.textBaseline = 'bottom'; g.fillText(top, cx, cy - R - 6); }
    if (bottom) { g.fillStyle = col('muted'); g.textBaseline = 'top'; g.fillText(bottom, cx, cy + R + 6); }
  }

  /* ==========================================================
     1. Baker–Hausdorff series
     ========================================================== */
  function initBH() {
    var nIn = $('sr-bh-n'), pIn = $('sr-bh-phi'), cv = $('sr-bh-plot');
    if (!nIn || !cv) return;
    function fact(k) { var f = 1; for (var i = 2; i <= k; i++) f *= i; return f; }
    function cosT(x, N) { var s = 0; for (var k = 0; k <= N; k += 2) s += Math.pow(-1, k / 2) * Math.pow(x, k) / fact(k); return s; }
    function sinT(x, N) { var s = 0; for (var k = 1; k <= N; k += 2) s += Math.pow(-1, (k - 1) / 2) * Math.pow(x, k) / fact(k); return s; }
    var plot = QW.plot(cv, { x: [0, 360], y: [-1.6, 1.6], xLabel: 'φ (degrees)', yLabel: 'coefficient', xTicks: [0, 90, 180, 270, 360], yTicks: [-1.5, -1, -0.5, 0, 0.5, 1, 1.5], legend: true, series: [] });
    function sup(k) { return String(k).split('').map(function (c) { return '⁰¹²³⁴⁵⁶⁷⁸⁹'[+c]; }).join(''); }
    function update() {
      var N = +nIn.value, ph = +pIn.value, x = ph * DEG;
      $('sr-bh-n-o').textContent = N; $('sr-bh-phi-o').textContent = ph + '°';
      var cx = cosT(x, N), cy = -sinT(x, N);
      $('sr-bh-cx').textContent = fx(cx, 3); $('sr-bh-ex').textContent = fx(Math.cos(x), 3);
      $('sr-bh-cy').textContent = fx(cy, 3); $('sr-bh-ey').textContent = fx(-Math.sin(x), 3);
      var err = Math.max(Math.abs(cx - Math.cos(x)), Math.abs(cy + Math.sin(x)));
      // worst error anywhere between 0 and phi (a single point can match by luck, e.g. N = 0 at 360°)
      var worst = 0;
      for (var j = 0; j <= 60; j++) { var t = x * j / 60; worst = Math.max(worst, Math.abs(cosT(t, N) - Math.cos(t)), Math.abs(sinT(t, N) - Math.sin(t))); }
      var msg = 'Terms kept: powers φ⁰ … φ' + sup(N) + '. Error at φ = ' + ph + '°: ' + (err < 5e-4 ? 'below 0.001' : fx(err, 3)) + '.';
      if (err < 5e-4 && worst < 5e-4) msg += ' The partial sums match cos φ and −sin φ all the way from 0 to here.';
      else if (err < 5e-4) msg += ' This match is luck: at smaller angles the partial sums are still off by up to ' + fx(worst, 2) + ' (see the plot).';
      else if (x > 1.5) msg += ' Large angles need more terms: each power of φ grows before the factorial wins.';
      $('sr-bh-note').textContent = msg;
      plot.set({
        series: [
          { f: function (d) { return Math.cos(d * DEG); }, color: 'muted', dash: [5, 4], width: 1.6 },
          { f: function (d) { return -Math.sin(d * DEG); }, color: 'muted', dash: [2, 3], width: 1.6 },
          { f: function (d) { return cosT(d * DEG, N); }, color: 'accent', width: 2.4, label: 'Sx coefficient' },
          { f: function (d) { return -sinT(d * DEG, N); }, color: 'accent2', width: 2.4, label: 'Sy coefficient' }
        ],
        points: [{ x: ph, y: cx, r: 4.5, color: 'accent' }, { x: ph, y: cy, r: 4.5, color: 'accent2' }],
        vlines: [{ x: ph, color: 'muted', dash: [3, 3] }]
      });
    }
    nIn.addEventListener('input', update); pIn.addEventListener('input', update);
    update();
  }

  /* ==========================================================
     2. Pauli workbench
     ========================================================== */
  function initPW() {
    var ids = ['ax', 'ay', 'az', 'bx', 'by', 'bz'];
    var ins = ids.map(function (k) { return $('sr-pw-' + k); });
    if (!ins[0]) return;
    var pre = $('sr-pw-pre');
    function n(v) { return QW.fmt(v, 2).replace(/\.?0+$/, ''); }   // 0.25 stays 0.25, 1.50 -> 1.5, 2.00 -> 2
    function vecTex(v) { return '(' + v.map(function (x) { return n(x); }).join(',\\,') + ')'; }
    function update(fromPreset) {
      var v = ins.map(function (i) { return +i.value; });
      ids.forEach(function (k, j) { $('sr-pw-' + k + '-o').textContent = nice(n(v[j])); });
      var a = v.slice(0, 3), b = v.slice(3);
      var A = dotSigma(a), B = dotSigma(b), P = matmul(A, B);
      var dot = a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
      var cr = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
      var C = dotSigma(cr);
      // dot*I + i*C
      var Q = [[0, 0], [0, 0]].map(function (_, r) { return [0, 1].map(function (c) { var z = cmul([0, 1], C[r][c]); if (r === c) z = cadd(z, [dot, 0]); return z; }); });
      tex($('sr-pw-ab'), '\\mathbf a\\cdot\\boldsymbol\\sigma = ' + mtex(A, 1).replace(/\.0(?!\d)/g, '') + ',\\quad \\mathbf b\\cdot\\boldsymbol\\sigma = ' + mtex(B, 1).replace(/\.0(?!\d)/g, ''), true);
      tex($('sr-pw-lhs'), '(\\mathbf a\\cdot\\boldsymbol\\sigma)(\\mathbf b\\cdot\\boldsymbol\\sigma) = ' + mtex(P, 2).replace(/\.00(?!\d)/g, ''), true);
      tex($('sr-pw-rhs'), '\\mathbf a\\cdot\\mathbf b = ' + n(dot) + ',\\;\\; \\mathbf a\\times\\mathbf b = ' + vecTex(cr) + '\\;\\Rightarrow\\; ' + mtex(Q, 2).replace(/\.00(?!\d)/g, ''), true);
      var diff = 0;
      for (var r = 0; r < 2; r++) for (var c = 0; c < 2; c++) diff = Math.max(diff, Math.abs(P[r][c][0] - Q[r][c][0]), Math.abs(P[r][c][1] - Q[r][c][1]));
      var note = $('sr-pw-note');
      var msg = diff < 1e-9 ? 'Both sides agree ✓.' : 'Mismatch (should never happen).';
      if (Math.abs(cr[0]) + Math.abs(cr[1]) + Math.abs(cr[2]) < 1e-12) msg += ' The vectors are parallel, so the cross product is zero and the product is just (a·b) times the identity.';
      else if (Math.abs(dot) < 1e-12) msg += ' The vectors are perpendicular, so a·b = 0 and the product is a pure i(a×b)·σ: the matrices anticommute.';
      note.textContent = msg;
      if (!fromPreset) pressGroup(pre, function (bt) { return bt.getAttribute('data-a') === a.join(',') && bt.getAttribute('data-b') === b.join(','); });
    }
    ins.forEach(function (i) { i.addEventListener('input', function () { update(false); }); });
    pre.addEventListener('click', function (e) {
      var bt = e.target.closest('button'); if (!bt) return;
      var a = bt.getAttribute('data-a').split(','), b = bt.getAttribute('data-b').split(',');
      a.concat(b).forEach(function (x, j) { ins[j].value = x; });
      pressGroup(pre, function (x) { return x === bt; });
      update(true);
    });
    update(false);
  }

  /* ==========================================================
     3. Spinor rotator
     ========================================================== */
  function initRot() {
    var sc = $('sr-rot-sphere'), dc = $('sr-rot-dials');
    if (!sc) return;
    var thIn = $('sr-rot-nth'), phIn = $('sr-rot-nph'), aIn = $('sr-rot-phi');
    var axisG = $('sr-rot-axis'), startG = $('sr-rot-start'), jumpG = $('sr-rot-jump'), playBtn = $('sr-rot-play');
    var r2 = Math.SQRT1_2;
    var STARTS = { '0': [[1, 0], [0, 0]], '1': [[0, 0], [1, 0]], 'p': [[r2, 0], [r2, 0]], 'm': [[r2, 0], [-r2, 0]], 'i': [[r2, 0], [0, r2]] };
    var NAMES = { '0': '|0\\rangle', '1': '|1\\rangle', 'p': '|+\\rangle', 'm': '|-\\rangle', 'i': '|{+i}\\rangle' };
    var st = { s: '0', phi: 0 };
    function axis() { return dir(+thIn.value * DEG, +phIn.value * DEG); }
    function current() { return apply(Dmat(axis(), st.phi * DEG), STARTS[st.s]); }

    var sphere = Sphere(sc, function (S) {
      var n = axis(), k0 = STARTS[st.s], r0 = bloch(k0), r = bloch(current());
      var d = r0[0] * n[0] + r0[1] * n[1] + r0[2] * n[2], a = st.phi * DEG;
      if (Math.abs(d) < 0.999) {
        S.curve(function (u) { return rot(r0, n, TAU * u); }, 120, col('accent'), 1.2, 0.5, 0.25, true);
        var sw = Math.min(a, TAU);
        if (sw > 0.01) S.curve(function (u) { return rot(r0, n, sw * u); }, Math.max(8, Math.round(60 * sw / TAU)), col('accent'), 3, 0.6, 0.3, false);
      }
      S.marker(r0, col('accent'));
      S.arrowTo(n.map(function (c) { return 1.3 * c; }), col('accent2'), 2.6, 'n̂', 0.9);
      S.arrowTo(r, col('accent'), 3.4, '⟨σ⟩');
    });

    function drawDials() {
      var P = prep(dc); if (!P) return;
      var g = P.g, w = P.w, h = P.h, k = current(), k0 = STARTS[st.s];
      var R = Math.min(h * 0.3, w * 0.17);
      dial(g, w * 0.27, h / 2 + 2, R, k[0], k0[0], col('accent'), 'c₀', '|c₀| = ' + fx(Math.hypot(k[0][0], k[0][1]), 2));
      dial(g, w * 0.73, h / 2 + 2, R, k[1], k0[1], col('accent2'), 'c₁', '|c₁| = ' + fx(Math.hypot(k[1][0], k[1][1]), 2));
    }
    watch(dc, drawDials);

    function update() {
      var n = axis(), M = Dmat(n, st.phi * DEG), k0 = STARTS[st.s], k = apply(M, k0);
      $('sr-rot-nth-o').textContent = thIn.value + '°'; $('sr-rot-nph-o').textContent = phIn.value + '°';
      $('sr-rot-phi-o').textContent = Math.round(st.phi) + '°';
      aIn.value = st.phi;
      var ov = inner(k0, k);
      $('sr-rot-ov').textContent = ctext(ov, 3);
      var pr = Math.round(st.phi), turned = pr % 360;
      $('sr-rot-turn').textContent = pr + '°' + (pr >= 360 ? ' (looks like ' + turned + '°)' : '');
      tex($('sr-rot-mat'), '\\mathcal D = ' + mtex(M, 3), true);
      tex($('sr-rot-ket'), '\\chi = \\mathcal D\\,' + NAMES[st.s] + ' \\doteq ' + vtex(k, 3), true);
      var p = Math.round(st.phi), note;
      if (p === 360) note = 'φ = 360°: the matrix is −I. The arrow is back where it started, but the spinor is −χ₀ (overlap −1). The dial arrows have flipped to point the opposite way.';
      else if (p === 720) note = 'φ = 720°: the matrix is +I again. Two full turns bring the spinor back, sign included.';
      else if (p === 0) note = 'φ = 0: the matrix is the identity.';
      else if (p === 180 || p === 540) note = 'φ = ' + p + '°: the matrix is ' + (p === 180 ? '−i' : '+i') + ' n̂·σ (a half turn).';
      else note = 'cos(φ/2) = ' + fx(Math.cos(st.phi * DEG / 2), 3) + ', sin(φ/2) = ' + fx(Math.sin(st.phi * DEG / 2), 3) + '. The matrix uses half the angle; the arrow turns by the full angle.';
      $('sr-rot-note').textContent = note;
      // compare: arrow from spinor vs classical rotation of the start arrow
      var r = bloch(k), rc = rot(bloch(k0), n, st.phi * DEG);
      var dev = Math.max(Math.abs(r[0] - rc[0]), Math.abs(r[1] - rc[1]), Math.abs(r[2] - rc[2]));
      $('sr-rot-check').innerHTML = 'Bloch arrow from the spinor: (' + [0, 1, 2].map(function (i) { return fx(r[i], 3); }).join(', ') + '). Ordinary 3D rotation of the start arrow by φ about n̂: (' +
        [0, 1, 2].map(function (i) { return fx(rc[i], 3); }).join(', ') + ') ' + (dev < 1e-9 ? '<span class="sr-ok">agree ✓</span>' : '<span class="sr-bad">differ</span>');
      pressGroup(jumpG, function (b) { return +b.getAttribute('data-a') === p; });
      pressGroup(axisG, function (b) { return b.getAttribute('data-th') === thIn.value && (b.getAttribute('data-ph') === phIn.value || +thIn.value === 0); });
      sphere.render(); drawDials();
    }

    var player = Player(function (dt) {
      st.phi = Math.min(720, st.phi + 90 * dt);
      update();
      return st.phi < 720;
    }, function (on) { playBtn.textContent = on ? 'Pause' : 'Play 0 → 720°'; });
    pauseWhenHidden($('sr-rot'), player);
    playBtn.addEventListener('click', function () {
      if (player.running) { player.stop(); return; }
      if (st.phi >= 720) st.phi = 0;
      player.start();
    });
    aIn.addEventListener('input', function () { player.stop(); st.phi = +aIn.value; update(); });
    thIn.addEventListener('input', update); phIn.addEventListener('input', update);
    axisG.addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b) return;
      thIn.value = b.getAttribute('data-th'); phIn.value = b.getAttribute('data-ph'); update();
    });
    startG.addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b) return;
      st.s = b.getAttribute('data-s'); pressGroup(startG, function (x) { return x === b; }); update();
    });
    jumpG.addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b) return;
      player.stop(); st.phi = +b.getAttribute('data-a'); update();
    });
    update();
  }

  /* ==========================================================
     4. Neutron interferometer
     ========================================================== */
  function initNI() {
    var pIn = $('sr-ni-phi'), cv = $('sr-ni-plot'), vec = $('sr-ni-vec'), jumpG = $('sr-ni-jump');
    if (!pIn || !cv) return;
    var GAMMA_N = 1.832e8, T_FLIGHT = 0.01 / 2200; // rad s^-1 T^-1, s
    var plot = QW.plot(cv, { x: [0, 1440], y: [0, 1.08], xLabel: 'precession angle φ (degrees)', yLabel: 'I / I(0)', xTicks: [0, 360, 720, 1080], xFormat: function (v) { return String(Math.round(v)); }, yTicks: [0, 0.5, 1], legend: true, series: [] });
    function I(d) { return 0.5 * (1 + Math.cos(d * DEG / 2)); }
    function V(d) { return 0.5 * (1 + Math.cos(d * DEG)); }
    function update() {
      var d = +pIn.value;
      $('sr-ni-phi-o').textContent = d + '°';
      $('sr-ni-I').textContent = fx(I(d), 3);
      $('sr-ni-V').textContent = fx(V(d), 3);
      var B = (d * DEG) / (GAMMA_N * T_FLIGHT);  // tesla
      $('sr-ni-B').textContent = (B * 1e3).toFixed(1) + ' mT';
      var series = [{ f: I, color: 'accent', width: 2.6, label: 'spinor' }];
      if (vec.checked) series.push({ f: V, color: 'muted', width: 1.6, dash: [5, 4], label: 'vector' });
      var pts = [{ x: d, y: I(d), r: 5, color: 'accent' }];
      if (vec.checked) pts.push({ x: d, y: V(d), r: 4, color: 'muted' });
      plot.set({ series: series, points: pts, vlines: [{ x: d, color: 'muted', dash: [3, 3] }] });
      var note;
      var m = d % 720;
      if (m === 360) note = 'φ = ' + d + '°: the rotated half carries a factor −1 and cancels the other half. The count rate is zero, although an ordinary vector would be back to full intensity.';
      else if (m === 0) note = 'φ = ' + d + '°: both halves arrive with the same sign: full intensity.' + (d === 720 ? ' This needs two full turns.' : '');
      else note = 'The spinor curve repeats every 720°; the dashed “vector” curve would repeat every 360°.';
      $('sr-ni-note').textContent = note;
      pressGroup(jumpG, function (b) { return +b.getAttribute('data-a') === d; });
    }
    pIn.addEventListener('input', update); vec.addEventListener('change', update);
    jumpG.addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b) return;
      pIn.value = b.getAttribute('data-a'); update();
    });
    update();
  }

  /* ==========================================================
     5. Eigenspinor builder
     ========================================================== */
  function initES() {
    var sc = $('sr-es-sphere'); if (!sc) return;
    var bIn = $('sr-es-b'), aIn = $('sr-es-a'), preG = $('sr-es-pre'), playBtn = $('sr-es-play');
    var probBox = $('sr-es-probs');
    var rows = [stateRow('up'), stateRow('down')];
    rows.forEach(function (r) { probBox.appendChild(r.row); });
    var st = { u: 2 }; // animation progress: 0..1 first rotation, 1..2 second rotation
    function angles() { return { b: +bIn.value * DEG, a: +aIn.value * DEG }; }
    function stageAngles() {
      var A = angles();
      var b = A.b * Math.min(1, st.u), a = A.a * Math.max(0, Math.min(1, st.u - 1));
      return { b: b, a: a };
    }
    function spinor(b, a) { return apply(Dmat([0, 0, 1], a), apply(Dmat([0, 1, 0], b), [[1, 0], [0, 0]])); }

    var sphere = Sphere(sc, function (S) {
      var A = angles(), s = stageAngles();
      var mid = dir(A.b, 0), fin = dir(A.b, A.a);
      // cone (latitude circle) swept by the second rotation
      if (A.b > 0.01 && A.b < Math.PI - 0.01) S.curve(function (u) { return dir(A.b, TAU * u); }, 96, col('muted'), 1, 0.6, 0.3, true);
      // first-rotation arc in the xz-plane
      if (A.b > 0.01) S.curve(function (u) { return dir(A.b * u, 0).map(function (c) { return 0.35 * c; }); }, 30, col('accent2'), 1.6, 1, 0.5, false);
      S.arrowTo([0, 0, 1], col('muted'), 2.4, null, 0.6);
      if (A.b > 0.01) S.arrowTo(mid, col('accent2'), 2.4, st.u >= 1 ? 'step 1' : null, 0.75);
      var cur = bloch(spinor(s.b, s.a));
      S.arrowTo(cur, col('accent'), 3.4, st.u >= 2 ? 'n̂' : '');
      if (st.u >= 2) S.marker(fin, col('accent'));
    });

    function update() {
      var A = angles();
      $('sr-es-b-o').textContent = bIn.value + '°'; $('sr-es-a-o').textContent = aIn.value + '°';
      var k = spinor(A.b, A.a), r = bloch(k);
      var p0 = k[0][0] * k[0][0] + k[0][1] * k[0][1];
      rows[0].fill.style.width = (100 * p0) + '%'; rows[0].out.textContent = fx(p0, 3);
      rows[1].fill.style.width = (100 * (1 - p0)) + '%'; rows[1].out.textContent = fx(1 - p0, 3);
      $('sr-es-sx').textContent = fx(r[0], 3); $('sr-es-sy').textContent = fx(r[1], 3); $('sr-es-sz').textContent = fx(r[2], 3);
      var bd = +bIn.value, ad = +aIn.value;
      tex($('sr-es-ket'), '\\chi = \\begin{pmatrix} \\cos ' + (bd / 2) + '^\\circ\\, e^{-i\\,' + (ad / 2) + '^\\circ} \\\\ \\sin ' + (bd / 2) + '^\\circ\\, e^{+i\\,' + (ad / 2) + '^\\circ} \\end{pmatrix} = ' + vtex(k, 3), true);
      // check (n.sigma) chi = chi
      var n = dir(A.b, A.a), Nk = apply(dotSigma(n), k);
      var res = Math.hypot(Nk[0][0] - k[0][0], Nk[0][1] - k[0][1], Nk[1][0] - k[1][0], Nk[1][1] - k[1][1]);
      var note = 'Check: (σ·n̂)χ = χ ' + (res < 1e-9 ? '✓' : '✗ (' + fx(res, 3) + ')') + '. The average spin ⟨σ⟩ equals n̂ = (' + [0, 1, 2].map(function (i) { return fx(n[i], 3); }).join(', ') + ').';
      if (bd > 0 && bd < 180) {
        var cot = 1 / Math.tan(A.b / 2);
        note += ' Ratio c₀/c₁ = cot(β/2) e^(−iα) = ' + fx(cot, 3) + ' e^(−i·' + ad + '°).';
      }
      $('sr-es-note').textContent = note;
      pressGroup(preG, function (b) { return b.getAttribute('data-b') === bIn.value && b.getAttribute('data-a') === aIn.value; });
      sphere.render();
    }
    var player = Player(function (dt) {
      st.u = Math.min(2, st.u + 0.6 * dt);
      sphere.render();
      return st.u < 2;
    }, function (on) { playBtn.textContent = on ? 'Animating…' : 'Animate the two rotations'; });
    pauseWhenHidden($('sr-es'), { stop: function () { if (player.running) { player.stop(); st.u = 2; sphere.render(); } } });
    playBtn.addEventListener('click', function () { if (player.running) return; st.u = 0; player.start(); });
    function stopAnim() { if (player.running) player.stop(); st.u = 2; }
    bIn.addEventListener('input', function () { stopAnim(); update(); });
    aIn.addEventListener('input', function () { stopAnim(); update(); });
    preG.addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b) return;
      stopAnim(); bIn.value = b.getAttribute('data-b'); aIn.value = b.getAttribute('data-a'); update();
    });
    update();
  }

  function init() { initBH(); initPW(); initRot(); initNI(); initES(); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
