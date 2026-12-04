/* ==========================================================
   Quantum Wiki · Chapter 3.1 · Rotations and angular momentum
   Widgets:
     rot-fig  Book figure (Sakurai Fig. 3.1): z then x vs x then z
     rot-o    Order lab: two rotations in both orders, mismatch rotation
     rot-m    Rotation-matrix explorer (R^T R = 1, det, lengths)
     rot-s    Commutator shrinker: [R_a(e), R_b(e)] vs R_c(e^2) - 1
     rot-n    Finite rotation from N small steps (1 + (phi/N) G_z)^N
     rot-c    Commutator calculator [J_i, J_j] = i hbar eps_ijk J_k
     rot-g    Game: orient the book with quarter turns
   All rotations are active and counterclockwise (right-hand rule).
   ========================================================== */
(function () {
  'use strict';

  var D2R = Math.PI / 180;
  var AX = ['x', 'y', 'z'];

  /* ---------- small helpers ---------- */
  function $(id) { return document.getElementById(id); }
  function col(name) { return window.QW && QW.color ? QW.color(name) : '#888'; }
  function tex(el, src, display) { if (el) QW.tex(el, src, display); }
  function nice(s) { return String(s).replace(/-/g, '−'); }
  function mathNote(el, txt) { if (!el) return; el.textContent = txt; if (QW.renderMath) QW.renderMath(el); }
  function fx(v, d) { return nice(QW.fmt(v, d)); }
  var SUP = { '0': '⁰', '1': '¹', '2': '²', '3': '³', '4': '⁴', '5': '⁵', '6': '⁶', '7': '⁷', '8': '⁸', '9': '⁹', '-': '⁻' };
  function sci(v, sig) {
    if (v === 0) return '0';
    var a = Math.abs(v);
    if (a >= 0.01 && a < 1000) return nice(v.toPrecision(sig || 3));
    var e = Math.floor(Math.log10(a));
    var m = v / Math.pow(10, e);
    if (Math.abs(m) >= 9.995) { m /= 10; e += 1; }
    var es = String(e).split('').map(function (c) { return SUP[c] || c; }).join('');
    return nice(m.toFixed((sig || 3) - 1)) + '×10' + es;
  }
  function texNum(v) {
    if (Math.abs(v) < 5e-16) return '0';
    var a = Math.abs(v);
    if (a >= 0.01) return v.toFixed(4).replace(/\.?0+$/, '') || '0';
    var e = Math.floor(Math.log10(a));
    var m = v / Math.pow(10, e);
    if (Math.abs(m) >= 9.995) { m /= 10; e += 1; }
    return m.toFixed(2) + '\\times10^{' + e + '}';
  }
  function texFix(v, d) {
    var s = v.toFixed(d);
    if (/^-0\.?0*$/.test(s)) s = s.slice(1);
    return s;
  }
  function pmatrix(M, f) {
    return '\\begin{pmatrix}' + M.map(function (r) { return r.map(f).join(' & '); }).join(' \\\\ ') + '\\end{pmatrix}';
  }
  function pressGroup(group, val) {
    Array.prototype.forEach.call(group.querySelectorAll('button'), function (b) {
      b.setAttribute('aria-pressed', b.getAttribute('data-v') === String(val) ? 'true' : 'false');
    });
  }
  function onSeg(group, fn) {
    if (!group) return;
    group.addEventListener('click', function (e) {
      var b = e.target.closest('button');
      if (!b || !group.contains(b)) return;
      var v = b.getAttribute('data-v');
      pressGroup(group, v);
      fn(v);
    });
  }

  /* canvas: size it from CSS (with device pixel ratio) and clear it */
  function prep(c) {
    if (!c) return null;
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
    if (!canvas) return;
    redrawers.push(fn);
    if (window.ResizeObserver) new ResizeObserver(function () { fn(); }).observe(canvas);
  }
  function redrawAll() { redrawers.forEach(function (f) { f(); }); }
  if (window.MutationObserver) new MutationObserver(redrawAll).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  if (window.matchMedia) {
    var mq = window.matchMedia('(prefers-color-scheme: dark)');
    if (mq.addEventListener) mq.addEventListener('change', redrawAll);
  }

  /* simple animation helper (requestAnimationFrame, stops itself) */
  function animate(ms, step, done) {
    var t0 = null, stopped = false;
    function frame(ts) {
      if (stopped) return;
      if (t0 === null) t0 = ts;
      var s = Math.min(1, (ts - t0) / ms);
      step(s);
      if (s < 1) requestAnimationFrame(frame);
      else if (done) done();
    }
    requestAnimationFrame(frame);
    return { stop: function () { stopped = true; } };
  }

  /* ---------- 3×3 matrix tools ---------- */
  function eye() { return [[1, 0, 0], [0, 1, 0], [0, 0, 1]]; }
  function mul(A, B) {
    var C = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
    for (var i = 0; i < 3; i++) for (var j = 0; j < 3; j++) {
      var s = 0;
      for (var k = 0; k < 3; k++) s += A[i][k] * B[k][j];
      C[i][j] = s;
    }
    return C;
  }
  function tr(A) { return [0, 1, 2].map(function (i) { return [A[0][i], A[1][i], A[2][i]]; }); }
  function sub(A, B) { return A.map(function (r, i) { return r.map(function (v, j) { return v - B[i][j]; }); }); }
  function maxAbs(A) { var m = 0; A.forEach(function (r) { r.forEach(function (v) { m = Math.max(m, Math.abs(v)); }); }); return m; }
  function apply(M, v) { return [0, 1, 2].map(function (i) { return M[i][0] * v[0] + M[i][1] * v[1] + M[i][2] * v[2]; }); }
  function det(M) {
    return M[0][0] * (M[1][1] * M[2][2] - M[1][2] * M[2][1]) -
           M[0][1] * (M[1][0] * M[2][2] - M[1][2] * M[2][0]) +
           M[0][2] * (M[1][0] * M[2][1] - M[1][1] * M[2][0]);
  }
  function dot(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }
  function cross(a, b) { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; }
  function axisIndex(a) { return typeof a === 'number' ? a : AX.indexOf(a); }
  /* exact rotation by angle a (radians) about axis k, counterclockwise */
  function rot(k, a) {
    k = axisIndex(k);
    var c = Math.cos(a), s = Math.sin(a);
    if (k === 0) return [[1, 0, 0], [0, c, -s], [0, s, c]];
    if (k === 1) return [[c, 0, s], [0, 1, 0], [-s, 0, c]];
    return [[c, -s, 0], [s, c, 0], [0, 0, 1]];
  }
  /* axis-angle of a rotation matrix */
  function axisAngle(M) {
    var w = [M[2][1] - M[1][2], M[0][2] - M[2][0], M[1][0] - M[0][1]];
    var sn = Math.sqrt(dot(w, w)) / 2;
    var cs = (M[0][0] + M[1][1] + M[2][2] - 1) / 2;
    var ang = Math.atan2(sn, cs);
    var n = sn > 1e-12 ? w.map(function (v) { return v / (2 * sn); }) : null;
    if (!n && ang > 3) {           /* half turn: axis from (M + 1)/2 */
      var B = [0, 1, 2].map(function (i) { return [0, 1, 2].map(function (j) { return (M[i][j] + (i === j ? 1 : 0)) / 2; }); });
      var best = 0;
      for (var i = 1; i < 3; i++) if (B[i][i] > B[best][best]) best = i;
      var len = Math.sqrt(B[best][best]);
      n = [B[best][0] / len, B[best][1] / len, B[best][2] / len];
    }
    return { angle: ang, axis: n };
  }

  /* ---------- the projected 3D book ---------- */
  var CAM = (function () {
    var az = 32 * D2R, el = 20 * D2R;
    var c = [Math.cos(el) * Math.cos(az), Math.cos(el) * Math.sin(az), Math.sin(el)];
    var r = [-Math.sin(az), Math.cos(az), 0];
    var u = cross(c, r);
    return { c: c, r: r, u: u };
  })();
  var HALF = [0.75, 1.1, 0.22];        /* half sizes along x, y, z: a book lying flat */
  var FACES = (function () {
    var out = [];
    for (var k = 0; k < 3; k++) {
      [1, -1].forEach(function (sg) {
        var a = (k + 1) % 3, b = (k + 2) % 3;
        var corners = [[1, 1], [1, -1], [-1, -1], [-1, 1]].map(function (q) {
          var p = [0, 0, 0];
          p[k] = sg * HALF[k]; p[a] = q[0] * HALF[a]; p[b] = q[1] * HALF[b];
          return p;
        });
        var n = [0, 0, 0]; n[k] = sg;
        out.push({ k: k, sg: sg, corners: corners, n: n });
      });
    }
    return out;
  })();
  function faceStyle(f) {
    if (f.k === 2) return f.sg > 0 ? { c: 'accent', a: 1 } : { c: 'diagram', a: 0.7 };
    if (f.k === 0) return f.sg > 0 ? { c: 'accent2', a: 1, hatch: true } : { c: 'accent2', a: 0.45 };
    return { c: 'muted', a: 0.55 };
  }

  function drawBook(canvas, M, opt) {
    opt = opt || {};
    var P = prep(canvas);
    if (!P) return;
    var g = P.g, w = P.w, h = P.h;
    var small = h < 130;
    var s = Math.min(w / 3.5, h / 3.25);
    var cx = w / 2, cy = h / 2 + (small ? 2 : 6);
    function proj(p) { return [cx + s * dot(p, CAM.r), cy - s * dot(p, CAM.u)]; }
    var ink = col('ink'), muted = col('muted');
    var L = 1.55;

    function axisLine(k, from, to, dash) {
      var a = [0, 0, 0], b = [0, 0, 0];
      a[k] = from; b[k] = to;
      var p = proj(a), q = proj(b);
      g.beginPath(); g.moveTo(p[0], p[1]); g.lineTo(q[0], q[1]);
      g.setLineDash(dash ? [4, 4] : []); g.stroke(); g.setLineDash([]);
    }
    g.strokeStyle = muted; g.lineWidth = 1;
    for (var k = 0; k < 3; k++) axisLine(k, 0, L, true);

    /* faces: one convex box, so drawing the faces that face the camera is enough */
    FACES.forEach(function (f) {
      var n = apply(M, f.n);
      var nd = dot(n, CAM.c);
      if (nd <= 1e-6) return;
      var st = faceStyle(f);
      var pts = f.corners.map(function (p) { return proj(apply(M, p)); });
      g.beginPath();
      pts.forEach(function (p, i) { if (i) g.lineTo(p[0], p[1]); else g.moveTo(p[0], p[1]); });
      g.closePath();
      g.globalAlpha = st.a * (0.4 + 0.6 * nd);
      g.fillStyle = col(st.c);
      g.fill();
      g.globalAlpha = 1;
      if (st.hatch) {
        g.save();
        g.clip();
        g.strokeStyle = col('paper'); g.globalAlpha = 0.85; g.lineWidth = small ? 1 : 1.4;
        var ctr = apply(M, [HALF[0], 0, 0]);
        var ey = apply(M, [0, HALF[1], 0]), ez = apply(M, [0, 0, HALF[2]]);
        for (var o = -2.4; o <= 2.4; o += 0.3) {
          var p1 = [0, 1, 2].map(function (i) { return ctr[i] + (o - 1.2) * ey[i] - 3 * ez[i]; });
          var p2 = [0, 1, 2].map(function (i) { return ctr[i] + (o + 1.2) * ey[i] + 3 * ez[i]; });
          var a = proj(p1), b = proj(p2);
          g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.stroke();
        }
        g.restore();
        g.globalAlpha = 1;
      }
      g.strokeStyle = ink; g.globalAlpha = 0.55; g.lineWidth = 1;
      g.beginPath();
      pts.forEach(function (p, i) { if (i) g.lineTo(p[0], p[1]); else g.moveTo(p[0], p[1]); });
      g.closePath(); g.stroke();
      g.globalAlpha = 1;
    });

    /* axis tips and labels on top */
    g.strokeStyle = muted; g.lineWidth = 1.2;
    g.fillStyle = ink;
    g.font = (small ? '11px ' : '13px ') + getComputedStyle(document.body).fontFamily;
    for (var j = 0; j < 3; j++) {
      axisLine(j, 1.38, L, false);
      var tip = [0, 0, 0]; tip[j] = L + 0.16;
      var q = proj(tip);
      g.fillText(AX[j], q[0] - 3, q[1] + 4);
    }
    if (opt.label) {
      g.fillStyle = muted;
      g.font = '12px ' + getComputedStyle(document.body).fontFamily;
      g.fillText(opt.label, 8, 16);
    }
  }

  /* ==========================================================
     Figure: Sakurai Fig. 3.1
     ========================================================== */
  (function () {
    var q = Math.PI / 2;
    var figs = {
      'rot-fig-a0': eye(),
      'rot-fig-a1': rot('z', q),
      'rot-fig-a2': mul(rot('x', q), rot('z', q)),
      'rot-fig-b0': eye(),
      'rot-fig-b1': rot('x', q),
      'rot-fig-b2': mul(rot('z', q), rot('x', q))
    };
    Object.keys(figs).forEach(function (id) {
      var c = $(id);
      var f = function () { drawBook(c, figs[id]); };
      watch(c, f);
      f();
    });
  })();

  /* ==========================================================
     Order lab
     ========================================================== */
  (function () {
    var cvA = $('rot-o-cvA'), cvB = $('rot-o-cvB');
    if (!cvA) return;
    var st = { a: 'z', b: 'x', ang: 90, t: 2 };
    var anim = null;

    function orient(first, second, t) {
      var th = st.ang * D2R;
      if (t <= 1) return rot(first, th * t);
      return mul(rot(second, th * (t - 1)), rot(first, th));
    }
    function draw() {
      drawBook(cvA, orient(st.a, st.b, st.t));
      drawBook(cvB, orient(st.b, st.a, st.t));
    }
    function update() {
      $('rot-o-ang-o').textContent = st.ang + '°';
      $('rot-o-t-o').textContent = st.t.toFixed(2);
      $('rot-o-capA').textContent = 'first ' + st.a + ', then ' + st.b;
      $('rot-o-capB').textContent = 'first ' + st.b + ', then ' + st.a;
      var th = st.ang * D2R;
      var MA = mul(rot(st.b, th), rot(st.a, th));
      var MB = mul(rot(st.a, th), rot(st.b, th));
      var same = maxAbs(sub(MA, MB)) < 1e-9;
      var v = $('rot-o-verdict');
      v.textContent = same ? 'Same final orientation' : 'Different final orientations';
      v.className = 'rot-verdict' + (same ? '' : ' no');
      var mis = $('rot-o-mis');
      if (same) {
        mis.textContent = st.a === st.b
          ? 'Same axis: the angles just add, R(' + st.ang + '°) R(' + st.ang + '°) = R(' + (2 * st.ang) + '°), in either order.'
          : 'These two rotations happen to commute (half turns about perpendicular axes are both diagonal matrices).';
      } else {
        var aa = axisAngle(mul(MA, tr(MB)));
        var ax = aa.axis ? '(' + aa.axis.map(function (x) { return fx(x, 2); }).join(', ') + ')' : '—';
        var msg = 'The left book differs from the right one by one extra rotation of ' + fx(aa.angle / D2R, 2) + '° about the axis ' + ax + '.';
        if (st.ang <= 30) {
          var e2 = th * th;
          msg += ' Small angles: θ² = (' + fx(th, 4) + ' rad)² = ' + fx(e2, 5) + ' rad = ' + fx(e2 / D2R, 2) + '°, about the third axis. The difference is second order!';
        }
        mis.textContent = msg;
      }
      var la = 'R_' + st.b + '(' + st.ang + '^\\circ)R_' + st.a + '(' + st.ang + '^\\circ) = ';
      var lb = 'R_' + st.a + '(' + st.ang + '^\\circ)R_' + st.b + '(' + st.ang + '^\\circ) = ';
      var f3 = function (x) { return texFix(x, 3); };
      tex($('rot-o-mA'), '\\text{left: }' + la + pmatrix(MA, f3), false);
      tex($('rot-o-mB'), '\\text{right: }' + lb + pmatrix(MB, f3), false);
      draw();
    }
    onSeg($('rot-o-a'), function (v) { st.a = v; update(); });
    onSeg($('rot-o-b'), function (v) { st.b = v; update(); });
    $('rot-o-ang').addEventListener('input', function () { st.ang = +this.value; update(); });
    $('rot-o-t').addEventListener('input', function () { if (anim) { anim.stop(); anim = null; } st.t = +this.value; update(); });
    $('rot-o-small').addEventListener('click', function () {
      st.ang = 10; $('rot-o-ang').value = 10;
      if (st.a === st.b) { st.b = st.a === 'x' ? 'y' : 'x'; pressGroup($('rot-o-b'), st.b); }
      update();
    });
    $('rot-o-play').addEventListener('click', function () {
      if (anim) anim.stop();
      anim = animate(2600, function (s) {
        st.t = 2 * s;
        $('rot-o-t').value = st.t;
        $('rot-o-t-o').textContent = st.t.toFixed(2);
        draw();
      }, function () { anim = null; update(); });
    });
    watch(cvA, draw); watch(cvB, draw);
    update();
  })();

  /* ==========================================================
     Rotation-matrix explorer
     ========================================================== */
  (function () {
    var cv = $('rot-m-cv');
    if (!cv) return;
    var st = { k: 2, phi: 30, mirror: false };
    var V = [1, 2, 3];
    var PLANE = [[1, 2], [2, 0], [0, 1]];   /* in-plane coordinates seen down axis k (right-handed) */

    function matrix() {
      var R = rot(st.k, st.phi * D2R);
      return st.mirror ? mul([[1, 0, 0], [0, 1, 0], [0, 0, -1]], R) : R;
    }
    function draw() {
      var P = prep(cv);
      if (!P) return;
      var g = P.g, w = P.w, h = P.h;
      var pl = PLANE[st.k];
      var M = matrix();
      var Rv = apply(rot(st.k, st.phi * D2R), V);
      var Mv = apply(M, V);
      var p0 = [V[pl[0]], V[pl[1]]], p1 = [Mv[pl[0]], Mv[pl[1]]];
      var rad = Math.max(Math.hypot(p0[0], p0[1]), Math.hypot(p1[0], p1[1]), 1);
      var s = Math.min(w, h) / 2 / (rad * 1.25);
      var cx = w / 2, cy = h / 2;
      function X(p) { return [cx + s * p[0], cy - s * p[1]]; }
      g.strokeStyle = col('line'); g.lineWidth = 1;
      g.beginPath(); g.moveTo(8, cy); g.lineTo(w - 8, cy); g.moveTo(cx, 8); g.lineTo(cx, h - 8); g.stroke();
      g.fillStyle = col('muted');
      g.fillText(AX[pl[0]], w - 16, cy - 6);
      g.fillText(AX[pl[1]], cx + 6, 16);
      g.fillText(AX[st.k] + ' points at you', 8, h - 8);
      g.setLineDash([4, 4]); g.strokeStyle = col('muted');
      g.beginPath(); g.arc(cx, cy, s * Math.hypot(p0[0], p0[1]), 0, 2 * Math.PI); g.stroke(); g.setLineDash([]);
      function arrow(p, c, lw) {
        var q = X(p);
        g.strokeStyle = c; g.fillStyle = c; g.lineWidth = lw;
        g.beginPath(); g.moveTo(cx, cy); g.lineTo(q[0], q[1]); g.stroke();
        var ang = Math.atan2(q[1] - cy, q[0] - cx);
        g.beginPath(); g.moveTo(q[0], q[1]);
        g.lineTo(q[0] - 10 * Math.cos(ang - 0.4), q[1] - 10 * Math.sin(ang - 0.4));
        g.lineTo(q[0] - 10 * Math.cos(ang + 0.4), q[1] - 10 * Math.sin(ang + 0.4));
        g.closePath(); g.fill();
      }
      /* angle arc for the rotation part */
      var a0 = Math.atan2(p0[1], p0[0]);
      var pr = [Rv[pl[0]], Rv[pl[1]]];
      if (Math.abs(st.phi) > 0) {
        g.strokeStyle = col('ink'); g.lineWidth = 1.2;
        g.beginPath();
        g.arc(cx, cy, 26, -a0, -(a0 + st.phi * D2R), st.phi > 0);
        g.stroke();
        var am = a0 + st.phi * D2R / 2;
        g.fillStyle = col('ink');
        g.fillText('φ', cx + 36 * Math.cos(am) - 4, cy - 36 * Math.sin(am) + 4);
      }
      arrow(p0, col('diagram'), 2.2);
      if (st.mirror && st.k !== 2) arrow(pr, col('muted'), 1.2);
      arrow(p1, col('accent'), 2.6);
      g.fillStyle = col('diagram'); var q0 = X(p0); g.fillText('v', q0[0] + 6, q0[1] - 4);
      g.fillStyle = col('accent'); var q1 = X(p1); g.fillText(st.mirror ? 'Mv' : 'Rv', q1[0] + 6, q1[1] + 12);
    }
    function update() {
      $('rot-m-ang-o').textContent = nice(st.phi) + '°';
      var M = matrix();
      var name = 'R_' + AX[st.k] + '(' + st.phi + '^\\circ)';
      var lhs = st.mirror ? 'M = \\operatorname{diag}(1,1,-1)\\,' + name : name;
      tex($('rot-m-R'), lhs + ' = ' + pmatrix(M, function (x) { return texFix(x, 3); }), false);
      var Mv = apply(M, V);
      tex($('rot-m-v'), (st.mirror ? 'M' : 'R') + '\\begin{pmatrix}1\\\\2\\\\3\\end{pmatrix} = \\begin{pmatrix}' + Mv.map(function (x) { return texFix(x, 3); }).join('\\\\') + '\\end{pmatrix}', false);
      var orth = maxAbs(sub(mul(tr(M), M), eye()));
      var d = det(M);
      var lv = Math.sqrt(dot(V, V)), lm = Math.sqrt(dot(Mv, Mv));
      var rows = [
        ['RᵀR = 1 ?', orth < 1e-12 ? '<b class="ok">yes</b>' : '<b class="no">no</b>'],
        ['det', '<b class="' + (d > 0 ? 'ok' : 'no') + '">' + fx(d, 3) + '</b>'],
        ['|v|', '<b>' + fx(lv, 3) + '</b>'],
        ['|' + (st.mirror ? 'M' : 'R') + 'v|', '<b>' + fx(lm, 3) + '</b>']
      ];
      $('rot-m-checks').innerHTML = rows.map(function (r) { return '<div class="check"><span>' + r[0] + '</span>' + r[1] + '</div>'; }).join('');
      var note = $('rot-m-note');
      if (st.mirror) {
        note.textContent = 'Still orthogonal (lengths kept), but det = −1: this is a rotation followed by a mirror. It belongs to O(3) but not to SO(3), so it is not a true rotation.';
        note.className = 'widget-note bad';
      } else {
        note.textContent = 'Orthogonal with det = +1: a true rotation. The ' + AX[st.k] + '-component of v never changes; the other two mix through cos φ and sin φ.';
        note.className = 'widget-note';
      }
      draw();
    }
    onSeg($('rot-m-axis'), function (v) { st.k = AX.indexOf(v); update(); });
    $('rot-m-ang').addEventListener('input', function () { st.phi = +this.value; update(); });
    $('rot-m-mirror').addEventListener('change', function () { st.mirror = this.checked; update(); });
    watch(cv, draw);
    update();
  })();

  /* ==========================================================
     Commutator shrinker
     ========================================================== */
  (function () {
    var pc = $('rot-s-plot');
    if (!pc || !window.QW || !QW.plot) return;
    var PAIRS = [[0, 1, 2], [1, 2, 0], [2, 0, 1]];
    var st = { pair: 0, lg: -1 };
    function comm(e) {
      var p = PAIRS[st.pair];
      var A = rot(p[0], e), B = rot(p[1], e);
      return sub(mul(A, B), mul(B, A));
    }
    function pred(e) { return sub(rot(PAIRS[st.pair][2], e * e), eye()); }
    function lg10(v) { return Math.log10(Math.max(v, 1e-12)); }
    var plot = QW.plot(pc, {
      x: [-3, 0], y: [-10, 0], xLabel: 'log₁₀ ε', yLabel: 'log₁₀ size', xTicks: 3, yTicks: 5, grid: true, legend: true,
      series: [
        { f: function (x) { return lg10(maxAbs(sub(rot(0, Math.pow(10, x)), eye()))); }, color: 'muted', width: 2, label: 'R − 1' },
        { f: function (x) { return lg10(maxAbs(comm(Math.pow(10, x)))); }, color: 'accent', width: 2.4, label: 'comm.' },
        { f: function (x) { var e = Math.pow(10, x); return lg10(maxAbs(sub(comm(e), pred(e)))); }, color: 'accent2', width: 2.4, label: 'leftover' }
      ],
      vlines: [{ x: -1, color: 'ink', dash: [4, 4] }]
    });
    function update() {
      var e = Math.pow(10, st.lg);
      var p = PAIRS[st.pair];
      var a = AX[p[0]], b = AX[p[1]], c = AX[p[2]];
      $('rot-s-log-o').textContent = sci(e, 2);
      var C = comm(e), Pm = pred(e);
      tex($('rot-s-l1'), '\\text{Exact } [R_' + a + '(\\epsilon), R_' + b + '(\\epsilon)]', false);
      tex($('rot-s-l2'), '\\text{Prediction } R_' + c + '(\\epsilon^2) - \\mathbb 1', false);
      tex($('rot-s-C'), pmatrix(C, texNum), false);
      tex($('rot-s-P'), pmatrix(Pm, texNum), false);
      var big = maxAbs(C), left = maxAbs(sub(C, Pm));
      $('rot-s-e2').textContent = sci(e * e, 3);
      $('rot-s-big').textContent = sci(big, 3);
      $('rot-s-left').textContent = sci(left, 2);
      mathNote($('rot-s-note'), 'Each single rotation differs from \\(\\mathbb 1\\) by about \\(\\epsilon\\) = ' + sci(e, 2) +
        '. The commutator is about \\(\\epsilon^2\\): its largest entry is \\(\\sin^2\\epsilon\\) = ' + sci(Math.pow(Math.sin(e), 2), 3) +
        '. What is left after subtracting \\(R_' + c + '(\\epsilon^2) - \\mathbb 1\\) is only about \\(\\epsilon^3/2\\) = ' + sci(e * e * e / 2, 2) +
        '. Make \\(\\epsilon\\) ten times smaller: the commutator drops 100 times, the leftover 1000 times.');
      plot.set({ vlines: [{ x: st.lg, color: 'ink', dash: [4, 4] }] });
    }
    onSeg($('rot-s-pair'), function (v) { st.pair = +v; update(); });
    $('rot-s-log').addEventListener('input', function () { st.lg = +this.value; update(); });
    update();
  })();

  /* ==========================================================
     A big turn from many small steps
     ========================================================== */
  (function () {
    var cv = $('rot-n-cv');
    if (!cv) return;
    var NLIST = [1, 2, 3, 4, 5, 6, 8, 10, 12, 16, 20, 25, 32, 40, 50, 64, 80, 100, 128, 160, 200];
    var st = { idx: 3, phi: 90 };
    function path() {
      var N = NLIST[st.idx], d = st.phi * D2R / N;
      var pts = [[1, 0]];
      for (var k = 0; k < N; k++) {
        var p = pts[pts.length - 1];
        pts.push([p[0] - d * p[1], p[1] + d * p[0]]);
      }
      return pts;
    }
    function draw() {
      var P = prep(cv);
      if (!P) return;
      var g = P.g, w = P.w, h = P.h;
      var pts = path();
      var rad = 1;
      pts.forEach(function (p) { rad = Math.max(rad, Math.hypot(p[0], p[1])); });
      var s = Math.min(w, h) / 2 / (rad * 1.18);
      var cx = w / 2, cy = h / 2;
      function X(p) { return [cx + s * p[0], cy - s * p[1]]; }
      g.strokeStyle = col('line'); g.lineWidth = 1;
      g.beginPath(); g.moveTo(6, cy); g.lineTo(w - 6, cy); g.moveTo(cx, 6); g.lineTo(cx, h - 6); g.stroke();
      g.fillStyle = col('muted'); g.fillText('x', w - 14, cy - 6); g.fillText('y', cx + 6, 14);
      g.setLineDash([4, 4]); g.strokeStyle = col('muted');
      g.beginPath(); g.arc(cx, cy, s, 0, 2 * Math.PI); g.stroke(); g.setLineDash([]);
      var phi = st.phi * D2R;
      g.strokeStyle = col('accent'); g.lineWidth = 3;
      g.beginPath(); g.arc(cx, cy, s, 0, -phi, true); g.stroke();
      /* polygon of small steps */
      g.strokeStyle = col('accent2'); g.fillStyle = col('accent2'); g.lineWidth = 1.8;
      g.beginPath();
      pts.forEach(function (p, i) { var q = X(p); if (i) g.lineTo(q[0], q[1]); else g.moveTo(q[0], q[1]); });
      g.stroke();
      if (pts.length <= 70) pts.forEach(function (p) { var q = X(p); g.beginPath(); g.arc(q[0], q[1], 2.6, 0, 2 * Math.PI); g.fill(); });
      var last = X(pts[pts.length - 1]);
      g.beginPath(); g.moveTo(cx, cy); g.lineTo(last[0], last[1]); g.stroke();
      var ex = X([Math.cos(phi), Math.sin(phi)]);
      g.strokeStyle = col('accent'); g.lineWidth = 2;
      g.beginPath(); g.moveTo(cx, cy); g.lineTo(ex[0], ex[1]); g.stroke();
      g.fillStyle = col('accent'); g.beginPath(); g.arc(ex[0], ex[1], 4.5, 0, 2 * Math.PI); g.fill();
      g.fillStyle = col('accent');
      g.fillText('exact', 8, h - 24);
      g.fillStyle = col('accent2');
      g.fillText(NLIST[st.idx] + ' small steps', 8, h - 8);
    }
    function update() {
      var N = NLIST[st.idx], phi = st.phi * D2R, d = phi / N;
      $('rot-n-N-o').textContent = N;
      $('rot-n-phi-o').textContent = st.phi + '°';
      var pts = path(), p = pts[pts.length - 1];
      var len = Math.pow(1 + d * d, N / 2);
      var err = Math.hypot(p[0] - Math.cos(phi), p[1] - Math.sin(phi));
      $('rot-n-len').textContent = fx(len, 4);
      $('rot-n-err').textContent = fx(err, 4);
      mathNote($('rot-n-note'), 'Each step multiplies the length by \\(\\sqrt{1 + (\\phi/N)^2}\\) = ' + fx(Math.sqrt(1 + d * d), 5) +
        ', so after \\(N\\) steps it is \\((1 + (\\phi/N)^2)^{N/2}\\) = ' + fx(len, 4) +
        '. As \\(N\\) grows this goes to 1 and the miss distance shrinks roughly like \\(1/N\\): the product becomes the exact rotation \\(e^{\\phi G_z} = R_z(\\phi)\\).');
      draw();
    }
    $('rot-n-N').addEventListener('input', function () { st.idx = +this.value; update(); });
    $('rot-n-phi').addEventListener('input', function () { st.phi = +this.value; update(); });
    watch(cv, draw);
    update();
  })();

  /* ==========================================================
     Commutator calculator
     ========================================================== */
  (function () {
    if (!$('rot-c-rule')) return;
    function eps(i, j, k) {
      if (i === j || j === k || i === k) return 0;
      return ((j - i + 3) % 3 === 1) ? 1 : -1;
    }
    /* A_k real with (A_k)_ab = -eps_kab, so J_k = i A_k (hbar = 1) */
    function Amat(k) { return [0, 1, 2].map(function (a) { return [0, 1, 2].map(function (b) { return -eps(k, a, b); }); }); }
    function imagEntry(v) { return v === 0 ? '0' : (v > 0 ? 'i' : '-i'); }
    function realEntry(v) { var r = Math.round(v); return String(r === 0 ? 0 : r); }
    var st = { i: 0, j: 1 };
    function update() {
      var i = st.i, j = st.j;
      var ni = AX[i], nj = AX[j];
      var lhs = '[J_' + ni + ', J_' + nj + ']';
      var note = $('rot-c-note');
      var Ai = Amat(i), Aj = Amat(j);
      var Cm = sub(mul(Aj, Ai), mul(Ai, Aj));       /* [J_i,J_j] = i^2 [A_i,A_j] = -[A_i,A_j] */
      tex($('rot-c-mats'), 'J_' + ni + ' = ' + pmatrix(Ai, imagEntry) + ',\\quad J_' + nj + ' = ' + pmatrix(Aj, imagEntry), false);
      if (i === j) {
        tex($('rot-c-rule'), lhs + ' = 0', false);
        tex($('rot-c-comm'), 'J_' + ni + 'J_' + nj + ' - J_' + nj + 'J_' + ni + ' = ' + pmatrix(Cm, realEntry) + ' = 0 \\;\\checkmark', false);
        note.textContent = 'Every component commutes with itself (ε is 0 when two indices are equal).';
        return;
      }
      var k = 3 - i - j, nk = AX[k], e = eps(i, j, k);
      tex($('rot-c-rule'), lhs + ' = i\\hbar\\,\\epsilon_{' + ni + nj + nk + '}J_' + nk + ' = ' + (e > 0 ? '' : '-') + 'i\\hbar J_' + nk, false);
      /* compare with e * i * J_k = e * i * i * A_k = -e * A_k */
      var Ak = Amat(k);
      var target = Ak.map(function (r) { return r.map(function (v) { return -e * v; }); });
      var ok = maxAbs(sub(Cm, target)) < 1e-12;
      tex($('rot-c-comm'), 'J_' + ni + 'J_' + nj + ' - J_' + nj + 'J_' + ni + ' = ' + pmatrix(Cm, realEntry) + ' = ' + (e > 0 ? '' : '-') + 'iJ_' + nk + (ok ? ' \\;\\checkmark' : ''), false);
      note.textContent = '(' + ni + ', ' + nj + ', ' + nk + ') is ' + (e > 0 ? 'a cyclic order, so ε = +1.' : 'a reversed order, so ε = −1.') +
        ' The 3×3 matrices obey the rule exactly (with ħ = 1).';
    }
    onSeg($('rot-c-i'), function (v) { st.i = +v; update(); });
    onSeg($('rot-c-j'), function (v) { st.j = +v; update(); });
    update();
  })();

  /* ==========================================================
     Game: orient the book
     ========================================================== */
  (function () {
    var cv = $('rot-g-cv'), tv = $('rot-g-tv');
    if (!cv) return;
    var Q = Math.PI / 2;
    /* targets (moves in time order); all five end positions differ.
       Pars (checked by BFS): 2, 2, 2, 3, 4 */
    var LEVELS = [['z', 'x'], ['x', 'z'], ['x', 'y'], ['y', 'x', 'z'], ['z', 'y', 'x', 'x']];
    function product(moves) {
      var M = eye();
      moves.forEach(function (m) { M = mul(rot(m, Q), M); });
      return M;
    }
    function same(A, B) { return maxAbs(sub(A, B)) < 1e-6; }
    /* par: shortest sequence of +90° moves that reaches the target (breadth-first) */
    function par(T) {
      var frontier = [[]];
      for (var len = 0; len <= 6; len++) {
        for (var f = 0; f < frontier.length; f++) if (same(product(frontier[f]), T)) return { n: len, moves: frontier[f] };
        var next = [];
        frontier.forEach(function (s) { AX.forEach(function (a) { next.push(s.concat([a])); }); });
        frontier = next;
      }
      return { n: 7, moves: [] };
    }
    var st = { lvl: 0, moves: [], M: eye(), T: null, par: null, anim: null, solved: {} };
    function describe(moves) {
      if (!moves.length) return null;
      var words = moves.join(' \\to ');
      var prod = moves.slice().reverse().map(function (m) { return 'R_' + m; }).join('');
      return words + '\\quad(\\text{product } ' + prod + ')';
    }
    function drawMine() { drawBook(cv, st.M); }
    function drawTarget() { drawBook(tv, st.T); }
    function status() {
      var mv = $('rot-g-moves');
      var d = describe(st.moves);
      if (d) tex(mv, d, false); else mv.textContent = 'none yet';
      var s = $('rot-g-status'), sc = $('rot-g-score');
      var nSolved = Object.keys(st.solved).length;
      if (same(st.M, st.T) && st.moves.length) {
        st.solved[st.lvl] = true; nSolved = Object.keys(st.solved).length;
        var stars = st.moves.length <= st.par.n ? '★★★' : (st.moves.length <= st.par.n + 2 ? '★★☆' : '★☆☆');
        s.textContent = 'Solved! ' + stars;
        s.className = 'rot-verdict';
        sc.textContent = 'You used ' + st.moves.length + ' move' + (st.moves.length === 1 ? '' : 's') + ' (par ' + st.par.n + '). Levels solved: ' + nSolved + ' of ' + LEVELS.length + '.' +
          (st.lvl === 1 ? ' Same two moves as level 1, opposite order, different result.' : '') +
          (st.lvl === 2 ? ' Try y first and then x: you get a different book.' : '') +
          (st.lvl >= 3 && st.moves.length > st.par.n ? ' A shorter route exists: press “Show a solution”.' : '');
      } else {
        s.textContent = 'Not yet';
        s.className = 'rot-verdict no';
        sc.textContent = 'Par ' + st.par.n + ' moves. Levels solved: ' + nSolved + ' of ' + LEVELS.length + '.';
      }
    }
    function loadLevel(i) {
      if (st.anim) { st.anim.stop(); st.anim = null; }
      st.lvl = i; st.moves = []; st.M = eye();
      st.T = product(LEVELS[i]);
      st.par = par(st.T);
      $('rot-g-level').textContent = 'Level ' + (i + 1) + ' of ' + LEVELS.length;
      $('rot-g-hinttext').textContent = '';
      drawTarget(); drawMine(); status();
    }
    function move(a) {
      if (st.anim) { st.anim.stop(); st.anim = null; st.M = product(st.moves); }
      var M0 = st.M;
      st.moves.push(a);
      var M1 = product(st.moves);
      st.anim = animate(450, function (s) {
        st.M = mul(rot(a, Q * s), M0); drawMine();
      }, function () { st.anim = null; st.M = M1; drawMine(); status(); });
      tex($('rot-g-moves'), describe(st.moves), false);
    }
    $('rot-g-x').addEventListener('click', function () { move('x'); });
    $('rot-g-y').addEventListener('click', function () { move('y'); });
    $('rot-g-z').addEventListener('click', function () { move('z'); });
    $('rot-g-undo').addEventListener('click', function () {
      if (st.anim) { st.anim.stop(); st.anim = null; }
      st.moves.pop(); st.M = product(st.moves); drawMine(); status();
    });
    $('rot-g-reset').addEventListener('click', function () { loadLevel(st.lvl); });
    $('rot-g-next').addEventListener('click', function () { loadLevel((st.lvl + 1) % LEVELS.length); });
    $('rot-g-hint').addEventListener('click', function () {
      $('rot-g-hinttext').textContent = 'One shortest solution (in time order): ' + st.par.moves.join(' → ') + '. Remember the first move stands on the right of the matrix product.';
    });
    watch(cv, drawMine); watch(tv, drawTarget);
    loadLevel(0);
  })();
})();
