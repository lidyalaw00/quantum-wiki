/* ==========================================================
   Quantum Wiki — Chapter 1.5 "Eigenkets, bases and matrices"
   Widgets:
     1. ekh-…  eigenvector hunter (drag a unit vector, real 2×2 matrix)
     2. gs-…   Gram–Schmidt step by step (real 2D)
     3. pj-…   shadows on the axes: projectors and closure (real 2D)
     4. mx-…   matrix builder: X_ij = <i|X|j> in the z or x basis
     5. mm-…   row times column: Z = XY
     6. sp-…   spectral decomposition / closure built term by term
   ========================================================== */
(function () {
  'use strict';

  var QW = window.QW || {};
  var $ = function (id) { return document.getElementById(id); };
  var MINUS = '−';
  var DEG = Math.PI / 180;

  /* ---------------- complex numbers and matrices ---------------- */
  function C(re, im) { return { re: re, im: im || 0 }; }
  function cadd(a, b) { return C(a.re + b.re, a.im + b.im); }
  function csub(a, b) { return C(a.re - b.re, a.im - b.im); }
  function cmul(a, b) { return C(a.re * b.re - a.im * b.im, a.re * b.im + a.im * b.re); }
  function conj(a) { return C(a.re, -a.im); }
  function cabs(a) { return Math.hypot(a.re, a.im); }
  function cscale(a, s) { return C(a.re * s, a.im * s); }
  var R2 = Math.SQRT1_2;

  function M(rows) { // rows of numbers or complex
    return rows.map(function (r) { return r.map(function (x) { return typeof x === 'number' ? C(x, 0) : x; }); });
  }
  function mmul(A, B) {
    var n = A.length, m = B[0].length, k = B.length, out = [];
    for (var i = 0; i < n; i++) {
      out.push([]);
      for (var j = 0; j < m; j++) {
        var s = C(0, 0);
        for (var q = 0; q < k; q++) s = cadd(s, cmul(A[i][q], B[q][j]));
        out[i].push(s);
      }
    }
    return out;
  }
  function dag(A) {
    var out = [];
    for (var i = 0; i < A[0].length; i++) { out.push([]); for (var j = 0; j < A.length; j++) out[i].push(conj(A[j][i])); }
    return out;
  }
  function madd(A, B) { return A.map(function (r, i) { return r.map(function (x, j) { return cadd(x, B[i][j]); }); }); }
  function mscale(A, s) { return A.map(function (r) { return r.map(function (x) { return cscale(x, s); }); }); }
  function zeros(n) { var o = []; for (var i = 0; i < n; i++) { o.push([]); for (var j = 0; j < n; j++) o[i].push(C(0, 0)); } return o; }
  function eye(n) { var o = zeros(n); for (var i = 0; i < n; i++) o[i][i] = C(1, 0); return o; }
  function outer(v) { // |v><v|
    return v.map(function (a) { return v.map(function (b) { return cmul(a, conj(b)); }); });
  }
  function fro(A, B) {
    var s = 0;
    A.forEach(function (r, i) { r.forEach(function (x, j) { var d = csub(x, B[i][j]); s += d.re * d.re + d.im * d.im; }); });
    return Math.sqrt(s);
  }
  function mnear(A, B) { return fro(A, B) < 1e-9; }

  /* ---------------- number formatting (TeX) ---------------- */
  function isInt(x) { return Math.abs(x - Math.round(x)) < 1e-9; }
  function fmtR(x) {
    if (Math.abs(x) < 1e-9) return '0';
    var sg = x < 0 ? '-' : '', a = Math.abs(x);
    if (isInt(a)) return sg + Math.round(a);
    if (isInt(a * 2)) return sg + '\\tfrac{' + Math.round(a * 2) + '}{2}';
    if (Math.abs(a - R2) < 1e-9) return sg + '\\tfrac{1}{\\sqrt2}';
    if (isInt(a * 4)) return sg + '\\tfrac{' + Math.round(a * 4) + '}{4}';
    return sg + a.toFixed(3).replace(/0+$/, '').replace(/\.$/, '');
  }
  function fmtC(z) {
    var re = Math.abs(z.re) < 1e-9 ? 0 : z.re, im = Math.abs(z.im) < 1e-9 ? 0 : z.im;
    if (im === 0) return fmtR(re);
    var ip;
    if (Math.abs(Math.abs(im) - 1) < 1e-9) ip = 'i';
    else ip = fmtR(Math.abs(im)) + 'i';
    if (re === 0) return (im < 0 ? '-' : '') + ip;
    return fmtR(re) + (im < 0 ? '-' : '+') + ip;
  }
  function rowSep(body) { return body.indexOf('frac') >= 0 ? ' \\\\[4pt] ' : ' \\\\ '; }
  function texMat(A) {
    var rows = A.map(function (r) { return r.map(fmtC).join(' & '); });
    return '\\begin{pmatrix}' + rows.join(rowSep(rows.join(''))) + '\\end{pmatrix}';
  }
  function texCol(v) { var e = v.map(fmtC); return '\\begin{pmatrix}' + e.join(rowSep(e.join(''))) + '\\end{pmatrix}'; }
  function texRow(v) { return '\\begin{pmatrix}' + v.map(fmtC).join(' & ') + '\\end{pmatrix}'; }
  function num(x, d) { return (QW.fmt ? QW.fmt(x, d == null ? 3 : d) : x.toFixed(d == null ? 3 : d)).replace('-', MINUS); }
  function tex(el, s, disp) { if (!el) return; if (QW.tex) QW.tex(el, s, disp); else el.textContent = s; }
  function col(name) { return QW.color ? QW.color(name) : '#888'; }

  /* ---------------- canvas helpers ---------------- */
  var redrawers = [];
  function prep(canvas) {
    var dpr = window.devicePixelRatio || 1;
    var w = canvas.clientWidth || 300, h = canvas.clientHeight || 300;
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
      canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
    }
    var ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    return { ctx: ctx, w: w, h: h };
  }
  function arrow(ctx, x0, y0, x1, y1, color, width, dash) {
    var dx = x1 - x0, dy = y1 - y0, L = Math.hypot(dx, dy);
    ctx.save();
    ctx.strokeStyle = color; ctx.fillStyle = color; ctx.lineWidth = width || 2; ctx.lineCap = 'round';
    if (dash) ctx.setLineDash(dash);
    if (L < 1e-6) { ctx.restore(); return; }
    var ux = dx / L, uy = dy / L, hl = Math.min(11, L * 0.45) + (width || 2);
    ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1 - ux * hl * 0.7, y1 - uy * hl * 0.7); ctx.stroke();
    ctx.setLineDash([]);
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x1 - ux * hl - uy * hl * 0.45, y1 - uy * hl + ux * hl * 0.45);
    ctx.lineTo(x1 - ux * hl + uy * hl * 0.45, y1 - uy * hl - ux * hl * 0.45);
    ctx.closePath(); ctx.fill();
    ctx.restore();
  }
  function line(ctx, x0, y0, x1, y1, color, width, dash) {
    ctx.save(); ctx.strokeStyle = color; ctx.lineWidth = width || 1; if (dash) ctx.setLineDash(dash);
    ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke(); ctx.restore();
  }
  function label(ctx, text, x, y, color, align) {
    ctx.save(); ctx.fillStyle = color; ctx.font = '600 13px system-ui, sans-serif';
    ctx.textAlign = align || 'left'; ctx.textBaseline = 'middle'; ctx.fillText(text, x, y); ctx.restore();
  }
  function grid(ctx, w, h, cx, cy) {
    line(ctx, 0, cy, w, cy, col('line'), 1);
    line(ctx, cx, 0, cx, h, col('line'), 1);
  }
  function setOut(id, txt) { var o = $(id); if (o) o.textContent = txt; }
  function pressSeg(group, btn) {
    group.querySelectorAll('button').forEach(function (b) { b.setAttribute('aria-pressed', b === btn ? 'true' : 'false'); });
  }

  /* ==========================================================
     1. Eigenvector hunter
     ========================================================== */
  function initHunter() {
    var cv = $('ekh-canvas'); if (!cv) return;
    var S = { a: 2, b: 1, c: 1, d: 2, free: false, t: 30, found: [false, false], show: false };

    function eig() {
      var a = S.a, b = S.b, c = S.free ? S.c : S.b, d = S.d;
      var m = (a + d) / 2, disc = (a - d) * (a - d) / 4 + b * c;
      if (disc < -1e-12) return { kind: 'complex', m: m, k: Math.sqrt(-disc) };
      if (Math.abs(b) < 1e-9 && Math.abs(c) < 1e-9 && Math.abs(a - d) < 1e-9) return { kind: 'all', lam: [a] };
      var sq = Math.sqrt(Math.max(0, disc));
      var lams = Math.abs(disc) < 1e-12 ? [m] : [m + sq, m - sq];
      var dirs = lams.map(function (l) {
        var x, y;
        if (Math.abs(b) > 1e-9) { x = b; y = l - a; }
        else if (Math.abs(c) > 1e-9) { x = l - d; y = c; }
        else { if (Math.abs(l - a) < 1e-9) { x = 1; y = 0; } else { x = 0; y = 1; } }
        var ang = Math.atan2(y, x) / DEG;
        return ((ang % 180) + 180) % 180;
      });
      return { kind: lams.length === 1 ? 'defective' : 'two', lam: lams, dir: dirs };
    }
    function angDist(t, phi) { var d = (((t - phi) % 180) + 180) % 180; return Math.min(d, 180 - d); }
    function Av(x, y) { var c = S.free ? S.c : S.b; return [S.a * x + S.b * y, c * x + S.d * y]; }

    function draw() {
      var P = prep(cv), ctx = P.ctx, w = P.w, h = P.h, cx = w / 2, cy = h / 2;
      var maxL = 1;
      for (var k = 0; k < 72; k++) { var r = Av(Math.cos(k * 5 * DEG), Math.sin(k * 5 * DEG)); maxL = Math.max(maxL, Math.hypot(r[0], r[1])); }
      var sc = 0.47 * Math.min(w, h) / maxL;
      grid(ctx, w, h, cx, cy);
      ctx.save(); ctx.strokeStyle = col('muted'); ctx.setLineDash([4, 4]); ctx.beginPath(); ctx.arc(cx, cy, sc, 0, 2 * Math.PI); ctx.stroke(); ctx.restore();
      var E = eig(), L = Math.hypot(w, h);
      if (E.dir) E.dir.forEach(function (phi, i) {
        if (!(S.found[i] || S.show)) return;
        var ux = Math.cos(phi * DEG), uy = Math.sin(phi * DEG);
        line(ctx, cx - ux * L, cy + uy * L, cx + ux * L, cy - uy * L, col('muted'), S.found[i] ? 2 : 1.2, S.found[i] ? null : [6, 5]);
      });
      var x = Math.cos(S.t * DEG), y = Math.sin(S.t * DEG), r2 = Av(x, y);
      var on = aligned(E);
      if (on) {
        ctx.save(); ctx.fillStyle = col('good'); ctx.globalAlpha = 0.16;
        ctx.beginPath(); ctx.arc(cx, cy, sc * Math.max(1, Math.hypot(r2[0], r2[1])) + 10, 0, 2 * Math.PI); ctx.fill(); ctx.restore();
      }
      arrow(ctx, cx, cy, cx + r2[0] * sc, cy - r2[1] * sc, on ? col('good') : col('accent'), on ? 4 : 3);
      arrow(ctx, cx, cy, cx + x * sc, cy - y * sc, col('accent2'), 2.6);
      ctx.save(); ctx.fillStyle = col('accent2'); ctx.beginPath(); ctx.arc(cx + x * sc, cy - y * sc, 7, 0, 2 * Math.PI); ctx.fill(); ctx.restore();
      label(ctx, 'v', cx + x * (sc + 17), cy - y * (sc + 17), col('accent2'), 'center');
      if (Math.hypot(r2[0], r2[1]) > 0.05) label(ctx, 'Av', cx + r2[0] * sc + 8 * Math.sign(r2[0] || 1), cy - r2[1] * sc - 10, on ? col('good') : col('accent'), r2[0] < 0 ? 'right' : 'left');
    }
    function aligned(E) {
      if (E.kind === 'all') return true;
      if (!E.dir) return false;
      for (var i = 0; i < E.dir.length; i++) if (angDist(S.t, E.dir[i]) < 2.5) return i + 1;
      return false;
    }
    function update() {
      var E = eig(), on = aligned(E);
      if (on && E.dir) S.found[on - 1] = true;
      var c = S.free ? S.c : S.b;
      var x = Math.cos(S.t * DEG), y = Math.sin(S.t * DEG), r2 = Av(x, y);
      var A = M([[S.a, S.b], [c, S.d]]);
      var s = '\\begin{gathered}\\mathbf A = ' + texMat(A) + ',\\quad |v\\rangle = \\begin{pmatrix}' + num(x, 2) + '\\\\' + num(y, 2) + '\\end{pmatrix}, \\\\ \\mathbf A|v\\rangle = \\begin{pmatrix}' + num(r2[0], 2) + '\\\\' + num(r2[1], 2) + '\\end{pmatrix}\\end{gathered}';
      tex($('ekh-tex'), s.replace(/−/g, '-'), true);
      var found = $('ekh-found'); found.innerHTML = '';
      var msg = '';
      if (E.kind === 'complex') {
        msg = 'No real eigen-direction exists: the eigenvalues are ' + num(E.m, 2) + ' ± ' + num(E.k, 2) + 'i (complex). A matrix like this is not self-adjoint. Untick “break the symmetry” to get real eigenvalues back.';
      } else if (E.kind === 'all') {
        var bd = document.createElement('span'); bd.className = 'ek-badge yes'; bd.textContent = 'λ = ' + num(E.lam[0], 2) + ' for every direction'; found.appendChild(bd);
        msg = Math.abs(E.lam[0]) < 1e-9
          ? 'Fully degenerate: A = 0 sends every vector to the null vector, A|v⟩ = 0·|v⟩, so every direction is an eigen-direction (eigenvalue 0).'
          : 'Fully degenerate: A = ' + num(E.lam[0], 2).replace(/\.?0+$/, '') + '·𝕀 stretches every vector by the same amount, so every direction is an eigen-direction. Any two perpendicular ones make an orthonormal basis.';
      } else {
        E.lam.forEach(function (l, i) {
          var bd = document.createElement('span');
          bd.className = 'ek-badge' + (S.found[i] ? ' yes' : '');
          bd.textContent = S.found[i] ? 'λ' + (i + 1) + ' = ' + num(l, 3) + ' ✓' : 'eigen-direction ' + (i + 1) + ': not found yet';
          found.appendChild(bd);
        });
        if (on) msg = 'Lined up! A|v⟩ = λ|v⟩ with λ = ' + num(E.lam[on - 1], 3) + (E.lam[on - 1] < 0 ? ' (negative, so A|v⟩ points the opposite way).' : '.');
        else {
          var cosang = (x * r2[0] + y * r2[1]) / (Math.hypot(r2[0], r2[1]) || 1);
          msg = 'Not an eigen-direction: A|v⟩ is turned ' + num(Math.acos(Math.max(-1, Math.min(1, cosang))) / DEG, 1) + '° away from |v⟩.';
        }
        if (E.kind === 'defective') msg += ' This matrix has only one eigen-direction (a repeated eigenvalue but not enough eigenvectors). That cannot happen for a symmetric matrix.';
        if (E.kind === 'two' && S.found[0] && S.found[1]) {
          var ang = angDist(E.dir[0], E.dir[1]);
          msg += ' Both found. Angle between the eigen-directions: ' + num(ang, 1) + '°' + (Math.abs(ang - 90) < 0.05 ? ', perpendicular, as the theorem promises.' : ', NOT 90°: the matrix is not self-adjoint, so nothing forces right angles.');
        }
      }
      $('ekh-msg').textContent = msg;
      setOut('ekh-t-o', num(S.t, 1).replace(/\.0$/, '') + '°');
      draw();
    }
    function setSliders() {
      ['a', 'b', 'c', 'd'].forEach(function (k) { $('ekh-' + k).value = S[k]; setOut('ekh-' + k + '-o', num(S[k], 1)); });
      $('ekh-free').checked = S.free; $('ekh-cbox').hidden = !S.free;
    }
    function matrixChanged() { S.found = [false, false]; setSliders(); update(); }
    ['a', 'b', 'c', 'd'].forEach(function (k) {
      $('ekh-' + k).addEventListener('input', function () {
        S[k] = parseFloat(this.value);
        pressSeg($('ekh-pre'), null);
        matrixChanged();
      });
    });
    $('ekh-free').addEventListener('change', function () { S.free = this.checked; S.c = S.b; matrixChanged(); });
    $('ekh-t').addEventListener('input', function () { S.t = parseFloat(this.value); update(); });
    var PRE = { sym: [2, 1, 2], tilt: [1, 1, -1], sz: [1, 0, -1], deg: [2, 0, 2] };
    $('ekh-pre').addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b) return;
      pressSeg(this, b);
      var p = b.getAttribute('data-p');
      if (p === 'rand') {
        var r = function () { return Math.round((Math.random() * 4 - 2) * 10) / 10; };
        S.a = r(); S.b = r(); S.d = r(); if (Math.abs(S.b) < 0.2) S.b = 0.7;
      } else { S.a = PRE[p][0]; S.b = PRE[p][1]; S.d = PRE[p][2]; }
      S.free = false; S.c = S.b;
      matrixChanged();
    });
    $('ekh-show').addEventListener('click', function () { S.show = !S.show; this.setAttribute('aria-pressed', S.show ? 'true' : 'false'); this.textContent = S.show ? 'Hide the answer' : 'Show the answer'; draw(); });
    $('ekh-reset').addEventListener('click', function () { S.found = [false, false]; S.show = false; $('ekh-show').setAttribute('aria-pressed', 'false'); $('ekh-show').textContent = 'Show the answer'; S.t = 30; $('ekh-t').value = 30; update(); });

    var dragging = false;
    function fromPointer(e) {
      var r = cv.getBoundingClientRect();
      var x = e.clientX - r.left - r.width / 2, y = r.height / 2 - (e.clientY - r.top);
      if (Math.hypot(x, y) < 4) return;
      var t = Math.atan2(y, x) / DEG; if (t < 0) t += 360;
      S.t = Math.round(t * 2) / 2; $('ekh-t').value = S.t; update();
    }
    cv.addEventListener('pointerdown', function (e) { dragging = true; try { cv.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ } fromPointer(e); });
    cv.addEventListener('pointermove', function (e) { if (dragging) fromPointer(e); });
    cv.addEventListener('pointerup', function () { dragging = false; });
    cv.addEventListener('pointercancel', function () { dragging = false; });

    S.c = S.b; setSliders(); update();
    redrawers.push(draw);
    window.__ekh = { state: S, eig: eig };
  }

  /* ==========================================================
     2. Gram–Schmidt
     ========================================================== */
  function initGS() {
    var cv = $('gs-canvas'); if (!cv) return;
    var S = { a1: 25, r1: 1.2, a2: -12, r2: 1.1, step: 0 };
    function calc() {
      var v1 = [S.r1 * Math.cos(S.a1 * DEG), S.r1 * Math.sin(S.a1 * DEG)];
      var v2 = [S.r2 * Math.cos(S.a2 * DEG), S.r2 * Math.sin(S.a2 * DEG)];
      var n1 = Math.hypot(v1[0], v1[1]);
      var u1 = [v1[0] / n1, v1[1] / n1];
      var s = u1[0] * v2[0] + u1[1] * v2[1];
      var p = [s * u1[0], s * u1[1]];
      var wv = [v2[0] - p[0], v2[1] - p[1]];
      var nw = Math.hypot(wv[0], wv[1]);
      var u2 = nw > 1e-6 ? [wv[0] / nw, wv[1] / nw] : [0, 0];
      return { v1: v1, v2: v2, u1: u1, s: s, p: p, w: wv, nw: nw, u2: u2 };
    }
    function draw() {
      var P = prep(cv), ctx = P.ctx, w = P.w, h = P.h, cx = w / 2, cy = h * 0.55;
      var sc = 0.4 * Math.min(w, h) / 1.4;
      grid(ctx, w, h, cx, cy);
      var R = calc(), st = S.step;
      function X(v) { return cx + v[0] * sc; } function Y(v) { return cy - v[1] * sc; }
      if (st >= 2) {
        var L = Math.hypot(w, h);
        line(ctx, cx - R.u1[0] * L, cy + R.u1[1] * L, cx + R.u1[0] * L, cy - R.u1[1] * L, col('line'), 1);
        line(ctx, X(R.v2), Y(R.v2), X(R.p), Y(R.p), col('ink'), 1.4, [2, 4]);
      }
      if (st >= 3) line(ctx, X(R.v2), Y(R.v2), X(R.w), Y(R.w), col('muted'), 1.2, [6, 5]);
      arrow(ctx, cx, cy, X(R.v1), Y(R.v1), col('muted'), 2.2);
      arrow(ctx, cx, cy, X(R.v2), Y(R.v2), col('muted'), 2.2);
      label(ctx, 'v₁', X(R.v1) + 6, Y(R.v1) - 10, col('muted'));
      label(ctx, 'v₂', X(R.v2) + 6, Y(R.v2) + 12, col('muted'));
      if (st >= 1) { arrow(ctx, cx, cy, X(R.u1), Y(R.u1), col('accent'), 3.4); label(ctx, 'u₁', X(R.u1) - 4, Y(R.u1) - 14, col('accent'), 'right'); }
      if (st >= 2) { arrow(ctx, cx, cy, X(R.p), Y(R.p), col('accent'), 1.8, [5, 3]); ctx.save(); ctx.fillStyle = col('accent'); ctx.beginPath(); ctx.arc(X(R.p), Y(R.p), 3.5, 0, 7); ctx.fill(); ctx.restore(); label(ctx, 'shadow', X(R.p) + 10, Y(R.p) + 14, col('accent')); }
      if (st >= 3 && R.nw > 1e-6) { arrow(ctx, cx, cy, X(R.w), Y(R.w), col('accent2'), 2.4); label(ctx, 'w', X(R.w) + 8, Y(R.w), col('accent2')); }
      if (st >= 4 && R.nw > 1e-6) {
        arrow(ctx, cx, cy, X(R.u2), Y(R.u2), col('accent2'), 3.6); label(ctx, 'u₂', X(R.u2) - 8, Y(R.u2) + 4, col('accent2'), 'right');
        var k = 12, a = [R.u1[0] * k, -R.u1[1] * k], b = [R.u2[0] * k, -R.u2[1] * k];
        ctx.save(); ctx.strokeStyle = col('ink'); ctx.lineWidth = 1.2; ctx.beginPath();
        ctx.moveTo(cx + a[0], cy + a[1]); ctx.lineTo(cx + a[0] + b[0], cy + a[1] + b[1]); ctx.lineTo(cx + b[0], cy + b[1]); ctx.stroke(); ctx.restore();
      }
    }
    function chk(lbl, val, good) {
      return '<div class="check"><span>' + lbl + '</span><b class="' + (good == null ? '' : good ? 'ok' : 'no') + '">' + val + '</b></div>';
    }
    function update() {
      var R = calc(), st = S.step, html = '';
      var dot12 = R.v1[0] * R.v2[0] + R.v1[1] * R.v2[1];
      html += chk(Math.abs(dot12) < 1e-9 ? '⟨v₁|v₂⟩ = 0: already perpendicular' : '⟨v₁|v₂⟩ ≠ 0: not perpendicular', num(dot12), Math.abs(dot12) < 1e-9);
      if (st >= 1) html += chk('⟨u₁|u₁⟩', num(R.u1[0] * R.u1[0] + R.u1[1] * R.u1[1]), true);
      if (st >= 2) html += chk('⟨u₁|v₂⟩ = signed length of the shadow', num(R.s));
      if (st >= 3) html += chk('⟨u₁|w⟩', num(R.u1[0] * R.w[0] + R.u1[1] * R.w[1]), true) + chk('‖w‖', num(R.nw));
      if (st >= 4 && R.nw > 1e-6) html += chk('⟨u₂|u₂⟩', num(1), true) + chk('⟨u₁|u₂⟩', num(R.u1[0] * R.u2[0] + R.u1[1] * R.u2[1]), true);
      $('gs-checks').innerHTML = html;
      var msgs = [
        'Two kets at an angle of ' + num(Math.abs(((S.a2 - S.a1 + 540) % 360) - 180), 0) + '°. Press “Next step”.',
        'Step 1: divide v₁ by its length ' + num(Math.hypot(R.v1[0], R.v1[1])) + '. Now u₁ has length 1.',
        'Step 2: drop a perpendicular from the tip of v₂ onto the u₁ line (dotted). The shadow is u₁⟨u₁|v₂⟩.',
        'Step 3: subtract the shadow. What is left, w, is at right angles to u₁ (the dashed line is parallel to u₁).',
        'Step 4: normalise w. {u₁, u₂} is an orthonormal pair spanning the same plane as {v₁, v₂}.'
      ];
      var m = msgs[st];
      if (st >= 3 && R.nw < 1e-6) m = 'Nothing is left: v₂ lies along v₁, so the two kets are linearly dependent and give only one direction.';
      $('gs-msg').textContent = m;
      $('gs-steps').querySelectorAll('li').forEach(function (li, i) { li.className = i === st ? 'now' : i < st ? 'done' : ''; });
      $('gs-back').disabled = st === 0;
      $('gs-next').disabled = st === 4 || (st === 3 && R.nw < 1e-6);
      setOut('gs-a1-o', S.a1 + '°'); setOut('gs-a2-o', String(S.a2).replace('-', MINUS) + '°');
      setOut('gs-r1-o', S.r1.toFixed(2)); setOut('gs-r2-o', S.r2.toFixed(2));
      draw();
    }
    ['a1', 'r1', 'a2', 'r2'].forEach(function (k) { $('gs-' + k).addEventListener('input', function () { S[k] = parseFloat(this.value); update(); }); });
    $('gs-next').addEventListener('click', function () { if (S.step < 4) S.step++; update(); });
    $('gs-back').addEventListener('click', function () { if (S.step > 0) S.step--; update(); });
    $('gs-reset').addEventListener('click', function () { S.step = 0; update(); });
    update();
    redrawers.push(draw);
  }

  /* ==========================================================
     3. Shadows on the axes (projectors, closure)
     ========================================================== */
  function initProj() {
    var cv = $('pj-canvas'); if (!cv) return;
    var S = { t: 35, r: 1, a: 0 };
    function calc() {
      var e0 = [Math.cos(S.a * DEG), Math.sin(S.a * DEG)], e1 = [-Math.sin(S.a * DEG), Math.cos(S.a * DEG)];
      var psi = [S.r * Math.cos(S.t * DEG), S.r * Math.sin(S.t * DEG)];
      var c0 = psi[0] * e0[0] + psi[1] * e0[1], c1 = psi[0] * e1[0] + psi[1] * e1[1];
      var p0 = $('pj-p0').checked, p1 = $('pj-p1').checked;
      var out = [(p0 ? c0 * e0[0] : 0) + (p1 ? c1 * e1[0] : 0), (p0 ? c0 * e0[1] : 0) + (p1 ? c1 * e1[1] : 0)];
      return { e0: e0, e1: e1, psi: psi, c0: c0, c1: c1, p0: p0, p1: p1, out: out };
    }
    function draw() {
      var P = prep(cv), ctx = P.ctx, w = P.w, h = P.h, cx = w / 2, cy = h / 2;
      var sc = 0.42 * Math.min(w, h) / 1.5, R = calc(), L = Math.hypot(w, h);
      function X(v) { return cx + v[0] * sc; } function Y(v) { return cy - v[1] * sc; }
      [R.e0, R.e1].forEach(function (e, i) {
        line(ctx, cx - e[0] * L, cy + e[1] * L, cx + e[0] * L, cy - e[1] * L, col('line'), 1.4);
        arrow(ctx, cx, cy, cx + e[0] * sc, cy - e[1] * sc, col('muted'), 1.6);
        label(ctx, i === 0 ? '|0′⟩' : '|1′⟩', cx + e[0] * sc * 1.08 + 4, cy - e[1] * sc * 1.08 - 8, col('muted'));
      });
      ctx.save(); ctx.strokeStyle = col('line'); ctx.setLineDash([3, 4]); ctx.beginPath(); ctx.arc(cx, cy, sc, 0, 7); ctx.stroke(); ctx.restore();
      var s0 = [R.c0 * R.e0[0], R.c0 * R.e0[1]], s1 = [R.c1 * R.e1[0], R.c1 * R.e1[1]];
      line(ctx, X(R.psi), Y(R.psi), X(s0), Y(s0), col('muted'), 1.2, [4, 4]);
      line(ctx, X(R.psi), Y(R.psi), X(s1), Y(s1), col('muted'), 1.2, [4, 4]);
      if (Math.hypot(R.out[0], R.out[1]) > 1e-6) arrow(ctx, cx, cy, X(R.out), Y(R.out), col('accent2'), 7);
      arrow(ctx, cx, cy, X(s0), Y(s0), col('accent'), 3);
      arrow(ctx, cx, cy, X(s1), Y(s1), col('accent'), 3);
      arrow(ctx, cx, cy, X(R.psi), Y(R.psi), col('ink'), 2.4);
      label(ctx, '|ψ⟩', X(R.psi) + 8, Y(R.psi) - 10, col('ink'));
    }
    function update() {
      var R = calc();
      $('pj-c0').textContent = num(R.c0); $('pj-c1').textContent = num(R.c1);
      var q0 = R.c0 * R.c0, q1 = R.c1 * R.c1, tot = q0 + q1, full = Math.max(1, tot);
      $('pj-s0').style.width = (100 * q0 / full) + '%'; $('pj-s1').style.width = (100 * q1 / full) + '%';
      $('pj-sum').textContent = num(q0) + ' + ' + num(q1) + ' = ' + num(tot) + (Math.abs(tot - 1) < 5e-4 ? '  → normalised: the bar is exactly full.' : '  → not normalised (should be 1). Press “Normalise”.');
      var ca = Math.cos(S.a * DEG), sa = Math.sin(S.a * DEG);
      var P0 = M([[ca * ca, ca * sa], [ca * sa, sa * sa]]), P1 = M([[sa * sa, -ca * sa], [-ca * sa, ca * ca]]);
      var sum = zeros(2), parts = [];
      if (R.p0) { sum = madd(sum, P0); parts.push('\\Pi_0'); }
      if (R.p1) { sum = madd(sum, P1); parts.push('\\Pi_1'); }
      var rounded = sum.map(function (r) { return r.map(function (z) { return C(Math.round(z.re * 1000) / 1000, 0); }); });
      tex($('pj-mat'), (parts.length ? parts.join('+') : '\\text{(nothing)}') + ' \\doteq ' + texMat(rounded), true);
      var msg;
      if (R.p0 && R.p1) msg = 'Π₀ + Π₁ = 𝕀 (whatever the basis angle): the two shadows add back up to |ψ⟩ exactly. The orange arrow sits under |ψ⟩.';
      else if (R.p0 || R.p1) msg = 'Only one projector: you get one shadow, not |ψ⟩. A single Π is a projector, not the identity (its matrix has a 0 eigenvalue).';
      else msg = 'No projector chosen: the sum is the zero operator and the orange arrow vanishes.';
      $('pj-msg').textContent = msg;
      setOut('pj-t-o', S.t + '°'); setOut('pj-a-o', S.a + '°'); setOut('pj-r-o', S.r.toFixed(2));
      draw();
    }
    ['t', 'r', 'a'].forEach(function (k) { $('pj-' + k).addEventListener('input', function () { S[k] = parseFloat(this.value); update(); }); });
    $('pj-p0').addEventListener('change', update); $('pj-p1').addEventListener('change', update);
    $('pj-norm').addEventListener('click', function () { S.r = 1; $('pj-r').value = 1; update(); });
    update();
    redrawers.push(draw);
  }

  /* ==========================================================
     4. Matrix builder
     ========================================================== */
  var I = C(0, 1);
  var OPS = [
    { id: 'sz', name: 'Sz (units of ħ)', dirac: '\\mathbf S_z = \\tfrac{\\hbar}{2}\\big(|0\\rangle\\langle 0| - |1\\rangle\\langle 1|\\big)', m: M([[0.5, 0], [0, -0.5]]) },
    { id: 'sx', name: 'Sx (units of ħ)', dirac: '\\mathbf S_x = \\tfrac{\\hbar}{2}\\big(|0\\rangle\\langle 1| + |1\\rangle\\langle 0|\\big)', m: M([[0, 0.5], [0.5, 0]]) },
    { id: 'sy', name: 'Sy (units of ħ)', dirac: '\\mathbf S_y = \\tfrac{i\\hbar}{2}\\big(-|0\\rangle\\langle 1| + |1\\rangle\\langle 0|\\big)', m: M([[0, C(0, -0.5)], [C(0, 0.5), 0]]) },
    { id: 'sp', name: 'S₊ = ħ|0⟩⟨1| (units of ħ)', dirac: '\\mathbf S_+ = \\hbar\\,|0\\rangle\\langle 1|', m: M([[0, 1], [0, 0]]) },
    { id: 'px', name: 'Projector |+x⟩⟨+x|', dirac: '|{+x}\\rangle\\langle{+x}| = \\tfrac12\\big(|0\\rangle + |1\\rangle\\big)\\big(\\langle 0| + \\langle 1|\\big)', m: M([[0.5, 0.5], [0.5, 0.5]]) },
    { id: 'gen', name: 'X = |0⟩⟨0| + i|0⟩⟨1| + 2|1⟩⟨0| + (3−i)|1⟩⟨1|', dirac: '\\mathbf X = |0\\rangle\\langle 0| + i\\,|0\\rangle\\langle 1| + 2\\,|1\\rangle\\langle 0| + (3-i)\\,|1\\rangle\\langle 1|', m: M([[1, I], [2, C(3, -1)]]) }
  ];
  var BASES = [
    { id: 'z', name: 'Sz basis {|0⟩, |1⟩}', B: M([[1, 0], [0, 1]]), bra: ['\\langle 0|', '\\langle 1|'], ket: ['|0\\rangle', '|1\\rangle'], braT: ['⟨0|', '⟨1|'], ketT: ['|0⟩', '|1⟩'] },
    { id: 'x', name: 'Sx basis {|+x⟩, |−x⟩}', B: M([[R2, R2], [R2, -R2]]), bra: ['\\langle{+x}|', '\\langle{-x}|'], ket: ['|{+x}\\rangle', '|{-x}\\rangle'], braT: ['⟨+x|', '⟨−x|'], ketT: ['|+x⟩', '|−x⟩'] }
  ];
  function fill(sel, list, val) {
    list.forEach(function (o) { var op = document.createElement('option'); op.value = o.id; op.textContent = o.name; sel.appendChild(op); });
    sel.value = val;
  }
  function buildGrid(el, A, rowL, colL, opts) {
    // opts: { click(i,j), sel:[i,j], rowHi, colHi }
    opts = opts || {};
    var n = A.length;
    el.innerHTML = '';
    el.style.gridTemplateColumns = (rowL ? 'auto ' : '') + 'repeat(' + n + ', minmax(52px, auto))';
    if (colL) {
      if (rowL) el.appendChild(document.createElement('span'));
      colL.forEach(function (t) { var h = document.createElement('span'); h.className = 'hd'; h.textContent = t; el.appendChild(h); });
    }
    for (var i = 0; i < n; i++) {
      if (rowL) { var r = document.createElement('span'); r.className = 'hd'; r.textContent = rowL[i]; el.appendChild(r); }
      for (var j = 0; j < n; j++) {
        var c = document.createElement(opts.click ? 'button' : 'span');
        if (opts.click) { c.type = 'button'; c.setAttribute('aria-label', 'Row ' + i + ', column ' + j); }
        c.className = 'cell';
        if (opts.sel && opts.sel[0] === i && opts.sel[1] === j) c.className += ' sel';
        if (opts.rowHi === i) c.className += ' row';
        if (opts.colHi === j) c.className += ' col';
        tex(c, fmtC(A[i][j]), false);
        if (opts.click) (function (ii, jj) { c.addEventListener('click', function () { opts.click(ii, jj); }); })(i, j);
        el.appendChild(c);
      }
    }
  }
  function initMatrix() {
    var opSel = $('mx-op'), bSel = $('mx-basis'); if (!opSel) return;
    fill(opSel, OPS, 'sz'); fill(bSel, BASES, 'z');
    var S = { sel: [0, 1], dag: false };
    function get(id, list) { for (var k = 0; k < list.length; k++) if (list[k].id === id) return list[k]; }
    function update() {
      var op = get(opSel.value, OPS), bs = get(bSel.value, BASES);
      var Mb = mmul(dag(bs.B), mmul(op.m, bs.B));
      var shown = S.dag ? dag(Mb) : Mb;
      var sym = S.dag ? '\\mathbf X^\\dagger' : '\\mathbf X';
      tex($('mx-dirac'), op.dirac, true);
      buildGrid($('mx-grid'), shown, bs.braT, bs.ketT, { sel: S.sel, click: function (i, j) { S.sel = [i, j]; update(); } });
      var i = S.sel[0], j = S.sel[1];
      var bi = [bs.B[0][i], bs.B[1][i]], bj = [bs.B[0][j], bs.B[1][j]];
      var s;
      if (!S.dag) {
        s = bs.bra[i] + sym + bs.ket[j] + ' = ' + texRow(bi.map(conj)) + texMat(op.m) + texCol(bj) + ' = ' + fmtC(shown[i][j]);
      } else {
        s = bs.bra[i] + sym + bs.ket[j] + ' = \\big(' + bs.bra[j] + '\\mathbf X' + bs.ket[i] + '\\big)^* = \\big(' + fmtC(Mb[j][i]) + '\\big)^* = ' + fmtC(shown[i][j]);
      }
      tex($('mx-calc'), s, true);
      var herm = mnear(Mb, dag(Mb));
      var hb = $('mx-herm'); hb.className = 'ek-badge ' + (herm ? 'yes' : 'no');
      hb.textContent = herm ? 'Hermitian: X = X† (self-adjoint)' : 'Not Hermitian: X ≠ X†';
      var diag = Math.abs(Mb[0][1].re) + Math.abs(Mb[0][1].im) + Math.abs(Mb[1][0].re) + Math.abs(Mb[1][0].im) < 1e-9;
      var msg = 'Row = bra ' + bs.braT[i] + ', column = ket ' + bs.ketT[j] + '. ';
      if (diag && herm) msg += 'The matrix is diagonal: this basis is the operator’s own eigenbasis, and the diagonal entries are its eigenvalues.';
      else if (bs.id === 'x') msg += 'Same operator as before, but in a new basis it has a different matrix. That is why we write ≐ (“is represented by”).';
      else if (S.dag) msg += 'X† is the conjugate transpose: entries swap across the diagonal and i turns into −i.';
      else msg += 'Each entry is a “sandwich” ⟨row|X|column⟩.';
      $('mx-msg').textContent = msg;
    }
    opSel.addEventListener('change', update); bSel.addEventListener('change', update);
    $('mx-dag').addEventListener('click', function () { S.dag = !S.dag; this.setAttribute('aria-pressed', S.dag ? 'true' : 'false'); this.textContent = S.dag ? 'Show X' : 'Show X†'; update(); });
    update();
    window.__mx = { update: update, state: S };
  }

  /* ==========================================================
     5. Row times column
     ========================================================== */
  function initMul() {
    var xs = $('mm-x'), ys = $('mm-y'); if (!xs) return;
    var LIST = [
      { id: 'n', name: '[1 2; 3 4]', m: M([[1, 2], [3, 4]]) },
      { id: 'g', name: '[1 i; 2 3−i]', m: M([[1, I], [2, C(3, -1)]]) },
      { id: 'sx', name: 'σx = [0 1; 1 0]', m: M([[0, 1], [1, 0]]) },
      { id: 'sy', name: 'σy = [0 −i; i 0]', m: M([[0, C(0, -1)], [I, 0]]) },
      { id: 'sz', name: 'σz = [1 0; 0 −1]', m: M([[1, 0], [0, -1]]) },
      { id: 'up', name: '|0⟩⟨1| = [0 1; 0 0]', m: M([[0, 1], [0, 0]]) },
      { id: 'dn', name: '|1⟩⟨0| = [0 0; 1 0]', m: M([[0, 0], [1, 0]]) }
    ];
    fill(xs, LIST, 'n'); fill(ys, LIST, 'sx');
    var S = { sel: [0, 1] };
    function get(id) { for (var k = 0; k < LIST.length; k++) if (LIST[k].id === id) return LIST[k].m; }
    function update() {
      var X = get(xs.value), Y = get(ys.value), Z = mmul(X, Y), i = S.sel[0], j = S.sel[1];
      buildGrid($('mm-xg'), X, null, null, { rowHi: i });
      buildGrid($('mm-yg'), Y, null, null, { colHi: j });
      buildGrid($('mm-zg'), Z, null, null, { sel: S.sel, click: function (a, b) { S.sel = [a, b]; update(); } });
      var terms = [0, 1].map(function (k) { return '(' + fmtC(X[i][k]) + ')(' + fmtC(Y[k][j]) + ')'; });
      tex($('mm-calc'), '\\begin{aligned} Z_{' + i + j + '} &= X_{' + i + '0}Y_{0' + j + '} + X_{' + i + '1}Y_{1' + j + '} \\\\ &= ' + terms.join(' + ') + ' = ' + fmtC(Z[i][j]) + '\\end{aligned}', true);
      var YX = mmul(Y, X);
      $('mm-msg').textContent = 'Row ' + i + ' of X (teal) runs along k; column ' + j + ' of Y (orange) runs down k; multiply matching entries and add. ' +
        (mnear(Z, YX) ? 'For this pair XY = YX.' : 'For this pair XY ≠ YX: the order of operators matters.');
    }
    xs.addEventListener('change', update); ys.addEventListener('change', update);
    update();
  }

  /* ==========================================================
     6. Spectral decomposition / closure, term by term
     ========================================================== */
  function initSpectral() {
    var sel = $('sp-op'); if (!sel) return;
    var LIST = [
      { id: 'sz', name: 'σz (Sz in units of ħ/2)', A: M([[1, 0], [0, -1]]), lam: [1, -1], vec: [[C(1), C(0)], [C(0), C(1)]] },
      { id: 'sx', name: 'σx (Sx in units of ħ/2)', A: M([[0, 1], [1, 0]]), lam: [1, -1], vec: [[C(R2), C(R2)], [C(R2), C(-R2)]] },
      { id: 'sy', name: 'σy (Sy in units of ħ/2)', A: M([[0, C(0, -1)], [I, 0]]), lam: [1, -1], vec: [[C(R2), C(0, R2)], [C(R2), C(0, -R2)]] },
      { id: 'a', name: '[2 1; 1 2]', A: M([[2, 1], [1, 2]]), lam: [3, 1], vec: [[C(R2), C(R2)], [C(R2), C(-R2)]] },
      { id: 'd3', name: '3 levels, degenerate: [1 1 0; 1 1 0; 0 0 2]', A: M([[1, 1, 0], [1, 1, 0], [0, 0, 2]]), lam: [2, 0, 2], vec: [[C(R2), C(R2), C(0)], [C(R2), C(-R2), C(0)], [C(0), C(0), C(1)]] }
    ];
    fill(sel, LIST, 'sx');
    var S = { n: 0, mode: 'spec' };
    function cur() { for (var k = 0; k < LIST.length; k++) if (LIST[k].id === sel.value) return LIST[k]; }
    function update() {
      var o = cur(), N = o.lam.length, spec = S.mode === 'spec';
      var list = o.lam.map(function (l, k) {
        return (k < S.n ? '\\color{gray}' : '') + '\\lambda_' + k + ' = ' + fmtR(l) + ',\\ |a_' + k + '\\rangle \\doteq ' + texCol(o.vec[k]);
      });
      tex($('sp-list'), '\\begin{aligned}' + list.map(function (s) { return '& ' + s; }).join(' \\\\ ') + '\\end{aligned}', true);
      var sum = zeros(N);
      for (var k = 0; k < S.n; k++) sum = madd(sum, mscale(outer(o.vec[k]), spec ? o.lam[k] : 1));
      var target = spec ? o.A : eye(N);
      if (S.n === 0) tex($('sp-term'), '\\text{(none yet)}', false);
      else {
        var k2 = S.n - 1, P = outer(o.vec[k2]);
        tex($('sp-term'), (spec ? fmtR(o.lam[k2]) + '\\,' : '') + '\\Pi_' + k2 + ' = ' + (spec ? fmtR(o.lam[k2]) + '\\,' : '') + texMat(P) + (spec ? ' = ' + texMat(mscale(P, o.lam[k2])) : ''), true);
      }
      var names = [];
      for (var q = 0; q < S.n; q++) names.push(spec ? '\\lambda_' + q + '\\Pi_' + q : '\\Pi_' + q);
      tex($('sp-sum'), (names.length ? names.join(' + ') : '0') + ' = ' + texMat(sum), true);
      tex($('sp-target'), (spec ? '\\mathbf A \\doteq ' : '\\mathbb I = ') + texMat(target), true);
      var dist = fro(sum, target);
      $('sp-n').textContent = S.n + ' / ' + N;
      $('sp-dist').textContent = num(dist);
      var msg;
      if (S.n === N) msg = spec ? 'All ' + N + ' terms added: Σ λᵢΠᵢ equals A exactly. In its own eigenbasis A would be the diagonal matrix diag(' + o.lam.join(', ').replace(/-/g, MINUS) + ').' : 'All ' + N + ' projectors added: the sum is the identity. That is the completeness relation.';
      else if (S.n === 0) msg = 'Press “Add next term”.';
      else msg = 'Still ' + (N - S.n) + ' term' + (N - S.n > 1 ? 's' : '') + ' missing, so the sum is not yet the target. ' + (spec ? '' : 'Right now it is a projector onto the part of the space spanned by the kets used so far.');
      if (o.id === 'd3') msg += ' Note: λ = 2 appears twice (degenerate). Its two eigenkets were chosen perpendicular.';
      $('sp-msg').textContent = msg;
      $('sp-add').disabled = S.n >= N;
    }
    sel.addEventListener('change', function () { S.n = 0; update(); });
    $('sp-add').addEventListener('click', function () { S.n++; update(); });
    $('sp-clear').addEventListener('click', function () { S.n = 0; update(); });
    $('sp-mode').addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b) return;
      pressSeg(this, b); S.mode = b.getAttribute('data-m'); S.n = 0; update();
    });
    update();
  }

  /* ---------------- start ---------------- */
  function start() {
    initHunter(); initGS(); initProj(); initMatrix(); initMul(); initSpectral();
    var rt;
    function redrawAll() { redrawers.forEach(function (f) { f(); }); }
    window.addEventListener('resize', function () { clearTimeout(rt); rt = setTimeout(redrawAll, 80); });
    try {
      new MutationObserver(function () { setTimeout(redrawAll, 30); }).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme', 'class'] });
      if (window.matchMedia) window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', redrawAll);
    } catch (e) { /* ignore */ }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
})();
