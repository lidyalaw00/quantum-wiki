/* ==========================================================
   Quantum Wiki · Change of basis (chapter 1.10)
   Widgets:
     A  Same ket, two bases (real 2D picture, psi' = U^dagger psi)
     B  Spin-1/2 basis translator (z-basis <-> x-basis with Hadamard U)
     F  Turn the basis, keep the trace (X' = U^dagger X U, invariants)
     C  2x2 Hermitian diagonaliser (characteristic polynomial, U, U^dagger B U)
     D  When diagonalising fails (B = [[0,1],[eps,0]])
     E  Turn S_z into S_x (rotation about y, same spectrum)
   All ids start with "cob-".
   ========================================================== */
(function () {
  'use strict';
  if (!window.QW) return;

  /* ---------------- small helpers ---------------- */
  var DEG = Math.PI / 180;
  function $(id) { return document.getElementById(id); }
  function tex(id, src) { var el = typeof id === 'string' ? $(id) : id; if (el) QW.tex(el, src, true); }
  /* number for maths: rounded to d decimals, trailing zeros removed, "0" for tiny values */
  function num(x, d) {
    if (d == null) d = 3;
    if (!isFinite(x)) return '?';
    if (Math.abs(x) < 0.5 * Math.pow(10, -d)) return '0';
    var s = x.toFixed(d);
    if (s.indexOf('.') !== -1) s = s.replace(/0+$/, '').replace(/\.$/, '');
    return s === '-0' ? '0' : s;
  }
  /* number for plain text tiles: fixed decimals, real minus sign */
  function fixed(x, d) {
    if (d == null) d = 3;
    if (Math.abs(x) < 0.5 * Math.pow(10, -d)) x = 0;
    return x.toFixed(d).replace(/^-/, '\u2212');
  }
  function f1(x) { return (Math.round(x * 10) / 10).toString(); }

  /* complex numbers {r, i} */
  function C(r, i) { return { r: r, i: i || 0 }; }
  function cadd(a, b) { return C(a.r + b.r, a.i + b.i); }
  function csub(a, b) { return C(a.r - b.r, a.i - b.i); }
  function cmul(a, b) { return C(a.r * b.r - a.i * b.i, a.r * b.i + a.i * b.r); }
  function cconj(a) { return C(a.r, -a.i); }
  function cabs(a) { return Math.sqrt(a.r * a.r + a.i * a.i); }
  function cscale(a, s) { return C(a.r * s, a.i * s); }
  function cexp(phi) { return C(Math.cos(phi), Math.sin(phi)); }

  /* 2x2 complex matrices [[a, b], [c, d]] and 2-vectors [x, y] */
  function mmul(A, B) {
    return [
      [cadd(cmul(A[0][0], B[0][0]), cmul(A[0][1], B[1][0])), cadd(cmul(A[0][0], B[0][1]), cmul(A[0][1], B[1][1]))],
      [cadd(cmul(A[1][0], B[0][0]), cmul(A[1][1], B[1][0])), cadd(cmul(A[1][0], B[0][1]), cmul(A[1][1], B[1][1]))]
    ];
  }
  function mdag(A) { return [[cconj(A[0][0]), cconj(A[1][0])], [cconj(A[0][1]), cconj(A[1][1])]]; }
  function mvec(A, v) { return [cadd(cmul(A[0][0], v[0]), cmul(A[0][1], v[1])), cadd(cmul(A[1][0], v[0]), cmul(A[1][1], v[1]))]; }
  function vdot(u, v) { return cadd(cmul(cconj(u[0]), v[0]), cmul(cconj(u[1]), v[1])); } /* <u|v> */
  function mtrace(A) { return cadd(A[0][0], A[1][1]); }
  function mdet(A) { return csub(cmul(A[0][0], A[1][1]), cmul(A[0][1], A[1][0])); }
  function mreal(rows) { return rows.map(function (r) { return r.map(function (x) { return C(x); }); }); }
  function maxDiff(A, B) {
    var m = 0;
    for (var i = 0; i < 2; i++) for (var j = 0; j < 2; j++) m = Math.max(m, cabs(csub(A[i][j], B[i][j])));
    return m;
  }

  /* complex number as TeX */
  function fmtC(z, d) {
    var re = num(z.r, d), im = num(z.i, d);
    if (im === '0') return re;
    var neg = im.charAt(0) === '-';
    var a = neg ? im.slice(1) : im;
    var imStr = (a === '1' ? '' : a) + 'i';
    if (re === '0') return (neg ? '-' : '') + imStr;
    return re + (neg ? ' - ' : ' + ') + imStr;
  }
  function texMat(M, d) {
    return '\\begin{pmatrix}' + fmtC(M[0][0], d) + ' & ' + fmtC(M[0][1], d) + ' \\\\ ' +
      fmtC(M[1][0], d) + ' & ' + fmtC(M[1][1], d) + '\\end{pmatrix}';
  }
  function texCol(v, d) { return '\\begin{pmatrix}' + fmtC(v[0], d) + ' \\\\ ' + fmtC(v[1], d) + '\\end{pmatrix}'; }

  /* exact-looking formatting for spin-1/2 columns: factor 1, 1/sqrt2 or 1/2 times Gaussian integers */
  function gauss(re, im) {
    re = Math.round(re); im = Math.round(im);
    if (im === 0) return String(re);
    var imStr = (Math.abs(im) === 1 ? '' : Math.abs(im)) + 'i';
    if (re === 0) return (im < 0 ? '-' : '') + imStr;
    return re + (im < 0 ? ' - ' : ' + ') + imStr;
  }
  function niceVec(v, row) {
    var facs = [[1, ''], [Math.SQRT1_2, '\\tfrac{1}{\\sqrt2}'], [0.5, '\\tfrac12']];
    for (var k = 0; k < facs.length; k++) {
      var f = facs[k][0], ok = true;
      for (var j = 0; j < v.length; j++) {
        var a = v[j].r / f, b = v[j].i / f;
        if (Math.abs(a - Math.round(a)) > 1e-6 || Math.abs(b - Math.round(b)) > 1e-6) ok = false;
      }
      if (ok) {
        var e = v.map(function (z) { return gauss(z.r / f, z.i / f); });
        return facs[k][1] + (row
          ? '\\begin{pmatrix}' + e[0] + ' & ' + e[1] + '\\end{pmatrix}'
          : '\\begin{pmatrix}' + e[0] + ' \\\\ ' + e[1] + '\\end{pmatrix}');
      }
    }
    return row ? '\\begin{pmatrix}' + fmtC(v[0]) + ' & ' + fmtC(v[1]) + '\\end{pmatrix}' : texCol(v);
  }
  function niceMat(M) {
    return '\\begin{pmatrix}' + gauss(M[0][0].r, M[0][0].i) + ' & ' + gauss(M[0][1].r, M[0][1].i) + ' \\\\ ' +
      gauss(M[1][0].r, M[1][0].i) + ' & ' + gauss(M[1][1].r, M[1][1].i) + '\\end{pmatrix}';
  }

  /* segmented button groups */
  function seg(id, attr, onPick) {
    var box = $(id);
    if (!box) return;
    box.addEventListener('click', function (e) {
      var b = e.target.closest('button');
      if (!b || !box.contains(b)) return;
      pressSeg(id, attr, b.getAttribute(attr));
      onPick(b.getAttribute(attr));
    });
  }
  function pressSeg(id, attr, val) {
    var box = $(id);
    if (!box) return;
    Array.prototype.forEach.call(box.querySelectorAll('button'), function (x) {
      x.setAttribute('aria-pressed', x.getAttribute(attr) === String(val) ? 'true' : 'false');
    });
  }
  function onInput(el, fn) { if (el) el.addEventListener('input', fn); }

  /* SVG pieces (viewBox 0 0 300 300, centre 150,150) */
  function n2(x) { return (Math.round(x * 10) / 10).toString(); }
  function line(x1, y1, x2, y2, cls, extra) {
    return '<line class="' + cls + '" x1="' + n2(x1) + '" y1="' + n2(y1) + '" x2="' + n2(x2) + '" y2="' + n2(y2) + '"' + (extra || '') + '/>';
  }
  function arrow(x1, y1, x2, y2, cls, headCls) {
    var dx = x2 - x1, dy = y2 - y1, L = Math.sqrt(dx * dx + dy * dy);
    if (L < 2) return '';
    var ux = dx / L, uy = dy / L, hl = Math.min(12, L * 0.45), hw = hl * 0.46;
    var bx = x2 - ux * hl, by = y2 - uy * hl;
    return line(x1, y1, bx + ux * 1.5, by + uy * 1.5, cls) +
      '<polygon class="' + headCls + '" points="' + n2(x2) + ',' + n2(y2) + ' ' + n2(bx - uy * hw) + ',' + n2(by + ux * hw) +
      ' ' + n2(bx + uy * hw) + ',' + n2(by - ux * hw) + '"/>';
  }
  function label(x, y, txt, cls, anchor) {
    x = Math.max(16, Math.min(284, x)); y = Math.max(14, Math.min(290, y));
    return '<text x="' + n2(x) + '" y="' + n2(y) + '"' + (cls ? ' class="' + cls + '"' : '') +
      ' text-anchor="' + (anchor || 'middle') + '" dominant-baseline="middle">' + txt + '</text>';
  }
  function dot(x, y, cls, r) { return '<circle class="' + cls + '" cx="' + n2(x) + '" cy="' + n2(y) + '" r="' + (r || 3.6) + '"/>'; }

  /* ======================================================
     A. Same ket, two bases
     ====================================================== */
  (function () {
    var svg = $('cob-a-svg'), sA = $('cob-a-alpha'), sT = $('cob-a-theta');
    if (!svg || !sA || !sT) return;
    var mode = 'rot', cx = 150, cy = 150, R = 100;
    function P(v, r) { return [cx + (r == null ? R : r) * v[0], cy - (r == null ? R : r) * v[1]]; }

    function draw() {
      var aDeg = +sA.value, tDeg = +sT.value;
      $('cob-a-alpha-out').textContent = aDeg + '°';
      $('cob-a-theta-out').textContent = tDeg + '°';
      var al = aDeg * DEG, th = tDeg * DEG;
      var psi = [Math.cos(al), Math.sin(al)];
      var e0 = [Math.cos(th), Math.sin(th)];
      var e1 = mode === 'rot' ? [-Math.sin(th), Math.cos(th)] : [Math.sin(th), -Math.cos(th)];
      /* new components psi'_i = <i'|psi> = (U^dagger psi)_i */
      var p0 = e0[0] * psi[0] + e0[1] * psi[1];
      var p1 = e1[0] * psi[0] + e1[1] * psi[1];
      /* U has the new kets as columns */
      var U = [[e0[0], e1[0]], [e0[1], e1[1]]];
      var w0 = U[0][0] * psi[0] + U[0][1] * psi[1], w1 = U[1][0] * psi[0] + U[1][1] * psi[1];

      var h = '';
      h += '<circle class="ring" cx="150" cy="150" r="' + R + '"/>';
      h += line(18, 150, 282, 150, 'old') + line(150, 282, 150, 18, 'old');
      h += label(286, 166, '|0⟩', '', 'end') + label(158, 22, '|1⟩', '', 'start');
      /* new axes as faint full lines, then unit arrows */
      [e0, e1].forEach(function (e) {
        var a = P(e, 128), b = P([-e[0], -e[1]], 128);
        h += line(a[0], a[1], b[0], b[1], 'new', ' style="opacity:.28;stroke-width:1"');
      });
      var t0 = P(e0), t1 = P(e1);
      h += arrow(cx, cy, t0[0], t0[1], 'new', 'h-new') + arrow(cx, cy, t1[0], t1[1], 'new', 'h-new');
      var l0 = P(e0, R + 20), l1 = P(e1, R + 20);
      h += label(l0[0], l0[1], '|0′⟩', 't-new') + label(l1[0], l1[1], '|1′⟩', 't-new');
      /* projections of the ket onto the new axes */
      var tip = P(psi), f0 = P([p0 * e0[0], p0 * e0[1]]), f1 = P([p1 * e1[0], p1 * e1[1]]);
      h += line(tip[0], tip[1], f0[0], f0[1], 'proj') + line(tip[0], tip[1], f1[0], f1[1], 'proj');
      h += dot(f0[0], f0[1], 'h-new') + dot(f1[0], f1[1], 'h-new');
      h += arrow(cx, cy, tip[0], tip[1], 'ket', 'h-ket');
      var lp = P(psi, R + 22);
      h += label(lp[0], lp[1], '|ψ⟩', 't-ket');
      h += dot(cx, cy, 'h-ink', 2.6);
      svg.innerHTML = h;

      tex('cob-a-old', '\\psi \\doteq \\begin{pmatrix}\\langle 0|\\psi\\rangle \\\\ \\langle 1|\\psi\\rangle\\end{pmatrix} = \\begin{pmatrix}' +
        num(psi[0]) + ' \\\\ ' + num(psi[1]) + '\\end{pmatrix}');
      tex('cob-a-U', 'U \\doteq \\begin{pmatrix}' + num(U[0][0]) + ' & ' + num(U[0][1]) + ' \\\\ ' + num(U[1][0]) + ' & ' + num(U[1][1]) + '\\end{pmatrix}');
      tex('cob-a-new', '\\psi\' = U^\\dagger\\psi = \\begin{pmatrix}' + num(p0) + ' \\\\ ' + num(p1) + '\\end{pmatrix}');
      var same = Math.abs(w0 - p0) < 5e-4 && Math.abs(w1 - p1) < 5e-4;
      tex('cob-a-wrong', 'U\\psi = \\begin{pmatrix}' + num(w0) + ' \\\\ ' + num(w1) + '\\end{pmatrix}' + (same ? ' = \\psi\'' : ' \\neq \\psi\''));

      var notes = [];
      var rel = ((aDeg - tDeg) % 360 + 540) % 360 - 180; /* angle of the ket measured from |0'> in (-180, 180] */
      if (Math.abs(p0 - 1) < 1e-9) notes.push('The ket points exactly along |0′⟩, so its new column is (1, 0).');
      else if (Math.abs(p0 + 1) < 1e-9) notes.push('The ket points exactly against |0′⟩, so its new column is (−1, 0).');
      else if (Math.abs(Math.abs(p1) - 1) < 1e-9) notes.push('The ket lies along the |1′⟩ axis, so the first new component is 0.');
      else notes.push('The ket is ' + Math.abs(rel) + '° from |0′⟩, so ψ′₀ = cos ' + Math.abs(rel) + '° = ' + fixed(p0) + '.');
      notes.push('Length check: ψ₀² + ψ₁² = ' + fixed(psi[0] * psi[0] + psi[1] * psi[1]) + ' and ψ′₀² + ψ′₁² = ' + fixed(p0 * p0 + p1 * p1) + '. A unitary keeps lengths.');
      if (mode === 'flip') notes.push('This U is a mirror, so U = U† and the wrong formula happens to give the right answer. With a turn it does not.');
      else if (!same) notes.push('The wrong formula Uψ turns the numbers the wrong way.');
      $('cob-a-note').textContent = notes.join(' ');
    }
    onInput(sA, draw);
    onInput(sT, draw);
    seg('cob-a-mode', 'data-mode', function (m) { mode = m; draw(); });
    var pre = $('cob-a-presets');
    if (pre) pre.addEventListener('click', function (e) {
      var b = e.target.closest('button');
      if (!b) return;
      sT.value = b.getAttribute('data-t');
      mode = b.getAttribute('data-m') || 'rot';
      pressSeg('cob-a-mode', 'data-mode', mode);
      draw();
    });
    draw();
  })();

  /* ======================================================
     B. Spin-1/2 basis translator
     ====================================================== */
  (function () {
    if (!$('cob-b-ket-out')) return;
    var r = Math.SQRT1_2;
    var KETS = {
      '0': { name: '|0\\rangle', v: [C(1), C(0)] },
      '1': { name: '|1\\rangle', v: [C(0), C(1)] },
      p: { name: '|+\\rangle', v: [C(r), C(r)] },
      m: { name: '|-\\rangle', v: [C(r), C(-r)] },
      pi: { name: '|{+i}\\rangle', v: [C(r), C(0, r)] },
      mi: { name: '|{-i}\\rangle', v: [C(r), C(0, -r)] }
    };
    var OPS = {
      x: { name: 'S_x', M: mreal([[0, 1], [1, 0]]) },
      y: { name: 'S_y', M: [[C(0), C(0, -1)], [C(0, 1), C(0)]] },
      z: { name: 'S_z', M: mreal([[1, 0], [0, -1]]) }
    };
    var H = mreal([[r, r], [r, -r]]);
    var st = { k: '0', o: 'z', b: 'z' };

    function hb(v) { /* value in units of hbar/2 as TeX */
      if (Math.abs(v - 1) < 1e-9) return '+\\tfrac{\\hbar}{2}';
      if (Math.abs(v + 1) < 1e-9) return '-\\tfrac{\\hbar}{2}';
      if (Math.abs(v) < 1e-9) return '0';
      return num(v) + '\\,\\tfrac{\\hbar}{2}';
    }
    function draw() {
      var K = KETS[st.k], O = OPS[st.o];
      var vz = K.v, Mz = O.M;
      var v = st.b === 'z' ? vz : mvec(H, vz);           /* H = H^dagger */
      var M = st.b === 'z' ? Mz : mmul(mmul(H, Mz), H);
      var exp = vdot(v, mvec(M, v)).r;                     /* units of hbar/2 */
      var expZ = vdot(vz, mvec(Mz, vz)).r;
      var where = st.b === 'z' ? 'z-basis \\(\\{|0\\rangle, |1\\rangle\\}\\)' : 'x-basis \\(\\{|+\\rangle, |-\\rangle\\}\\)';
      $('cob-b-lab1').textContent = 'The ket as a column in the ' + (st.b === 'z' ? 'z-basis {|0⟩, |1⟩}' : 'x-basis {|+⟩, |−⟩}');
      $('cob-b-lab2').textContent = 'The observable as a matrix in the ' + (st.b === 'z' ? 'z-basis' : 'x-basis');
      void where;
      if (st.b === 'z') {
        tex('cob-b-ket-out', K.name + ' \\doteq ' + niceVec(v));
        tex('cob-b-op-out', O.name + ' \\doteq \\frac{\\hbar}{2}' + niceMat(M));
      } else {
        tex('cob-b-ket-out', K.name + ' \\doteq U^\\dagger' + niceVec(vz) + ' = ' + niceVec(v));
        tex('cob-b-op-out', O.name + ' \\doteq \\frac{\\hbar}{2}\\,U^\\dagger' + niceMat(Mz) + 'U = \\frac{\\hbar}{2}' + niceMat(M));
      }
      var bra = v.map(cconj);
      tex('cob-b-exp', '\\begin{aligned} \\langle\\psi| &\\doteq ' + niceVec(bra, true) + ' \\\\ \\langle ' + O.name + '\\rangle &= \\langle\\psi|' + O.name + '|\\psi\\rangle = ' + hb(exp) + '\\end{aligned}');

      var notes = [];
      var diag = Math.abs(M[0][1].r) + Math.abs(M[0][1].i) < 1e-9;
      if (diag) notes.push('In its own eigenbasis, ' + O.name.replace('S_', 'S') + ' is diagonal, with ±ħ/2 on the diagonal.');
      else if (st.b === 'x' && st.o === 'z') notes.push('In the x-basis, Sz looks like the old Sx: the two swap matrix forms.');
      else if (st.b === 'x' && st.o === 'y') notes.push('In the x-basis, Sy just changes sign.');
      if (st.b === 'x' && (st.k === 'p' || st.k === 'm')) notes.push('A basis ket is always (1, 0) or (0, 1) in its own basis.');
      if (Math.abs(Math.abs(exp) - 1) < 1e-9) notes.push('This ket is an eigenket of ' + O.name.replace('S_', 'S') + ', so a measurement gives ' + (exp > 0 ? '+' : '−') + 'ħ/2 for sure.');
      else notes.push('This ket is not an eigenket of ' + O.name.replace('S_', 'S') + ': the average 0 comes from +ħ/2 and −ħ/2 with chance 1/2 each.');
      notes.push('The expectation value is the same in both bases (z-basis: ' + (Math.abs(expZ) < 1e-9 ? '0' : (expZ > 0 ? '+' : '−') + 'ħ/2') + ').');
      $('cob-b-note').textContent = notes.join(' ');
    }
    seg('cob-b-ket', 'data-k', function (k) { st.k = k; draw(); });
    seg('cob-b-op', 'data-o', function (o) { st.o = o; draw(); });
    seg('cob-b-basis', 'data-b', function (b) { st.b = b; draw(); });
    draw();
  })();

  /* ======================================================
     Shared: eigen-decomposition of a 2x2 Hermitian matrix
     B = [[a, b], [b*, d]], a, d real, b complex
     returns { lp, lm, vp, vm, degenerate }
     ====================================================== */
  function fixPhase(v) {
    /* make the first non-zero component real and positive */
    var k = cabs(v[0]) > 1e-9 ? 0 : 1;
    var z = v[k], m = cabs(z);
    var ph = C(z.r / m, -z.i / m); /* e^{-i arg z} */
    return [cmul(v[0], ph), cmul(v[1], ph)];
  }
  function normalise(v) {
    var n = Math.sqrt(cabs(v[0]) * cabs(v[0]) + cabs(v[1]) * cabs(v[1]));
    return [cscale(v[0], 1 / n), cscale(v[1], 1 / n)];
  }
  function eigVec(a, b, d, lam) {
    var u = [b, C(lam - a)];             /* from row 1: (a - lam) c0 + b c1 = 0 */
    var w = [C(lam - d), cconj(b)];      /* from row 2: b* c0 + (d - lam) c1 = 0 */
    var nu = cabs(u[0]) + cabs(u[1]), nw = cabs(w[0]) + cabs(w[1]);
    var v = nu >= nw ? u : w;
    if (Math.max(nu, nw) < 1e-12) return null;
    return fixPhase(normalise(v));
  }
  function eigHerm(a, b, d) {
    var m = (a + d) / 2, h = Math.sqrt((a - d) * (a - d) / 4 + cabs(b) * cabs(b));
    var lp = m + h, lm = m - h;
    if (h < 1e-9) return { lp: lp, lm: lm, vp: [C(1), C(0)], vm: [C(0), C(1)], degenerate: true, m: m, h: h };
    return { lp: lp, lm: lm, vp: eigVec(a, b, d, lp), vm: eigVec(a, b, d, lm), degenerate: false, m: m, h: h };
  }

  /* ======================================================
     F. Turn the basis, keep the trace
     ====================================================== */
  (function () {
    var sT = $('cob-f-th'), sP = $('cob-f-ph');
    if (!sT || !sP) return;
    var MATS = {
      '0': { a: 0, d: 0, b: C(1), name: '\\sigma_x' },
      '1': { a: 2, d: 2, b: C(1), name: '' },
      '2': { a: 2, d: -1, b: C(1, -1), name: '' }
    };
    var which = '2', exact = null; /* exact = [theta, phi] in radians after "find" */

    function draw() {
      var X0 = MATS[which];
      var X = [[C(X0.a), X0.b], [cconj(X0.b), C(X0.d)]];
      var th, ph;
      if (exact) { th = exact[0]; ph = exact[1]; } else { th = +sT.value * DEG; ph = +sP.value * DEG; }
      $('cob-f-th-out').textContent = (exact ? (th / DEG).toFixed(1) : sT.value) + '°';
      $('cob-f-ph-out').textContent = (exact ? Math.round(ph / DEG) : sP.value) + '°';
      var c = Math.cos(th), s = Math.sin(th);
      var U = [[C(c), cscale(cexp(-ph), -s)], [cscale(cexp(ph), s), C(c)]];
      var Xp = mmul(mmul(mdag(U), X), U);
      tex('cob-f-X', 'X \\doteq ' + texMat(X, 2));
      tex('cob-f-U', 'U \\doteq ' + texMat(U, 2));
      tex('cob-f-Xp', "X' \\doteq " + texMat(Xp, 2));
      var tr = mtrace(Xp).r, det = mdet(Xp).r, off = cabs(Xp[0][1]);
      $('cob-f-d0').textContent = fixed(Xp[0][0].r);
      $('cob-f-d1').textContent = fixed(Xp[1][1].r);
      $('cob-f-tr').textContent = fixed(tr);
      $('cob-f-det').textContent = fixed(det);
      $('cob-f-off').textContent = fixed(off);
      var trX = X0.a + X0.d, detX = X0.a * X0.d - cabs(X0.b) * cabs(X0.b);
      var e = eigHerm(X0.a, X0.b, X0.d);
      var note = 'The diagonal entries are now ' + fixed(Xp[0][0].r) + ' and ' + fixed(Xp[1][1].r) +
        ' (they were ' + fixed(X0.a) + ' and ' + fixed(X0.d) + '), but their sum is still ' + fixed(trX) +
        ' and the determinant is still ' + fixed(detX) + '.';
      var el = $('cob-f-note');
      if (off < 0.02) {
        note += ' The off-diagonal entries are zero: in this basis X is diagonal, with its eigenvalues ' +
          fixed(e.lp) + ' and ' + fixed(e.lm) + ' on the diagonal. You have diagonalised X.';
        el.className = 'cob-verdict ok';
      } else {
        el.className = 'cob-verdict';
      }
      el.textContent = note;
    }
    seg('cob-f-mat', 'data-x', function (x) { which = x; exact = null; draw(); });
    onInput(sT, function () { exact = null; draw(); });
    onInput(sP, function () { exact = null; draw(); });
    var fb = $('cob-f-find');
    if (fb) fb.addEventListener('click', function () {
      var X0 = MATS[which];
      var e = eigHerm(X0.a, X0.b, X0.d);
      var v = e.vp; /* first column of U = (cos th, e^{i ph} sin th) */
      var th = Math.atan2(cabs(v[1]), v[0].r);
      var ph = cabs(v[1]) > 1e-9 ? Math.atan2(v[1].i, v[1].r) : 0;
      if (ph < 0) ph += 2 * Math.PI;
      exact = [th, ph];
      sT.value = Math.round(th / DEG * 2) / 2;
      sP.value = Math.round(ph / DEG / 5) * 5;
      draw();
    });
    draw();
  })();

  /* ======================================================
     C. 2x2 Hermitian diagonaliser
     ====================================================== */
  (function () {
    var sa = $('cob-c-a'), sd = $('cob-c-d'), sbr = $('cob-c-br'), sbi = $('cob-c-bi'), sg = $('cob-c-g');
    var canvas = $('cob-c-plot');
    if (!sa || !sd || !sbr || !sbi || !canvas || !QW.plot) return;
    var swapped = false;
    var plot = QW.plot(canvas, { x: [-1, 5], y: [-2, 5], xLabel: 'λ', yLabel: 'p(λ)', grid: true, series: [] });

    function term(coef, sym) { /* "+ 3\lambda" style term, coef already a number */
      var s = num(coef, 2);
      if (s === '0') return '';
      var neg = s.charAt(0) === '-', a = neg ? s.slice(1) : s;
      if (sym && a === '1') a = '';
      return (neg ? ' - ' : ' + ') + a + sym;
    }
    function factor(l) { var s = num(l, 3); if (s === '0') return '\\lambda'; return s.charAt(0) === '-' ? '(\\lambda + ' + s.slice(1) + ')' : '(\\lambda - ' + s + ')'; }
    function paren(x) { var s = num(x, 2); return s; }

    function draw() {
      var a = +sa.value, d = +sd.value, br = +sbr.value, bi = +sbi.value, g = +sg.value * DEG;
      $('cob-c-a-out').textContent = (+sa.value).toFixed(1);
      $('cob-c-d-out').textContent = (+sd.value).toFixed(1);
      $('cob-c-br-out').textContent = (+sbr.value).toFixed(1);
      $('cob-c-bi-out').textContent = (+sbi.value).toFixed(1);
      $('cob-c-g-out').textContent = sg.value + '°';
      var b = C(br, bi), b2 = br * br + bi * bi;
      var B = [[C(a), b], [cconj(b), C(d)]];
      tex('cob-c-B', 'B = ' + texMat(B, 2));

      var T = a + d, D = a * d - b2;
      var e = eigHerm(a, b, d);
      var poly = '\\begin{aligned} p(\\lambda) &= (' + paren(a) + ' - \\lambda)(' + paren(d) + ' - \\lambda)' + (num(b2, 2) === '0' ? '' : ' - ' + num(b2, 2)) +
        ' \\\\ &= \\lambda^2' + term(-T, '\\lambda') + term(D, '') +
        ' \\\\ &= ' + (e.degenerate ? factor(e.lp) + '^2' : factor(e.lp) + factor(e.lm)) + '\\end{aligned}';
      tex('cob-c-poly', poly);
      $('cob-c-lp').textContent = fixed(e.lp);
      $('cob-c-lm').textContent = fixed(e.lm);

      /* plot p(lambda) */
      var w = Math.max(1.6, 1.6 * e.h), lo = e.m - w, hi = e.m + w;
      var top = w * w - e.h * e.h, bot = -e.h * e.h, pad = 0.12 * (top - bot) + 0.15;
      plot.set({
        x: [lo, hi], y: [bot - pad, top + pad],
        series: [{ f: function (l) { return l * l - T * l + D; }, color: 'accent', width: 2.4 }],
        points: e.degenerate
          ? [{ x: e.lp, y: 0, r: 5.5, color: 'accent2', label: 'λ₊ = λ₋ (double root)' }]
          : [{ x: e.lm, y: 0, r: 5, color: 'accent2', label: 'λ₋' }, { x: e.lp, y: 0, r: 5, color: 'accent2', label: 'λ₊' }]
      });

      /* U with eigenvectors as columns */
      var cols = swapped ? [e.vm, e.vp] : [e.vp, e.vm];
      var lams = swapped ? [e.lm, e.lp] : [e.lp, e.lm];
      var ph = cexp(g);
      cols = [cols[0], [cmul(cols[1][0], ph), cmul(cols[1][1], ph)]];
      var U = [[cols[0][0], cols[1][0]], [cols[0][1], cols[1][1]]];
      var Ud = mdag(U);
      var Dm = mmul(mmul(Ud, B), U);
      tex('cob-c-U', 'U \\doteq ' + texMat(U, 3));
      tex('cob-c-D', 'U^\\dagger B\\,U \\doteq ' + texMat(Dm, 3));

      /* checks */
      var I = mreal([[1, 0], [0, 1]]);
      var unit = maxDiff(mmul(Ud, U), I);
      var off = Math.max(cabs(Dm[0][1]), cabs(Dm[1][0]));
      var trD = mtrace(Dm).r, detD = mdet(Dm).r;
      /* spectral decomposition: sum_k lambda_k |k'><k'| */
      var S = [[C(0), C(0)], [C(0), C(0)]];
      for (var k = 0; k < 2; k++) for (var i = 0; i < 2; i++) for (var j = 0; j < 2; j++) {
        S[i][j] = cadd(S[i][j], cscale(cmul(cols[k][i], cconj(cols[k][j])), lams[k]));
      }
      var spec = maxDiff(S, B);
      function row(lbl, val, ok) {
        return '<div class="check"><span>' + lbl + '</span><b class="' + (ok ? 'ok' : 'no') + '">' + val + (ok ? ' ✓' : ' ✗') + '</b></div>';
      }
      $('cob-c-checks').innerHTML =
        row('U is unitary: largest entry of U†U − I', fixed(unit), unit < 1e-6) +
        row('U†BU is diagonal: largest off-diagonal entry', fixed(off), off < 1e-6) +
        row('Diagonal of U†BU (in column order)', fixed(Dm[0][0].r) + ', ' + fixed(Dm[1][1].r), Math.abs(Dm[0][0].r - lams[0]) < 1e-6 && Math.abs(Dm[1][1].r - lams[1]) < 1e-6) +
        row('Trace: Tr B = a + d  vs  Tr(U†BU)', fixed(T) + ' = ' + fixed(trD), Math.abs(T - trD) < 1e-6) +
        row('Determinant: det B = ad − |b|²  vs  det(U†BU)', fixed(D) + ' = ' + fixed(detD), Math.abs(D - detD) < 1e-6) +
        row('Spectral decomposition: λ₊|v₊⟩⟨v₊| + λ₋|v₋⟩⟨v₋| − B', fixed(spec), spec < 1e-6);

      var notes = [];
      if (e.degenerate) notes.push('Degenerate case: B is a multiple of I, so it is diagonal in every basis and any orthonormal pair of columns works.');
      else if (Math.abs(br) < 1e-9 && Math.abs(bi) < 1e-9) notes.push('b = 0: B is already diagonal, so U only needs to sort the columns.');
      if (Math.abs(g) > 1e-9) notes.push('The phase e^{iγ} changed U but not U†BU: the diagonalising U is not unique.');
      if (swapped) notes.push('Swapping the columns swapped the eigenvalues on the diagonal.');
      notes.push('λ₊ + λ₋ = ' + fixed(e.lp + e.lm) + ' = Tr B and λ₊λ₋ = ' + fixed(e.lp * e.lm) + ' = det B.');
      $('cob-c-note').textContent = notes.join(' ');
    }
    [sa, sd, sbr, sbi, sg].forEach(function (s) { onInput(s, draw); });
    var pre = $('cob-c-presets');
    if (pre) pre.addEventListener('click', function (ev) {
      var btn = ev.target.closest('button');
      if (!btn) return;
      var p = btn.getAttribute('data-p').split(',').map(Number);
      sa.value = p[0]; sd.value = p[1]; sbr.value = p[2]; sbi.value = p[3];
      draw();
    });
    var sw = $('cob-c-swap');
    if (sw) sw.addEventListener('click', function () {
      swapped = !swapped;
      sw.setAttribute('aria-pressed', swapped ? 'true' : 'false');
      sw.textContent = swapped ? 'Columns swapped (click to undo)' : 'Swap the two columns';
      draw();
    });
    draw();
  })();

  /* ======================================================
     D. When diagonalising fails: B = [[0, 1], [eps, 0]]
     ====================================================== */
  (function () {
    var s = $('cob-d-eps'), svg = $('cob-d-svg');
    if (!s || !svg) return;
    var cx = 150, cy = 150, R = 100;
    function draw() {
      var eps = +s.value;
      $('cob-d-eps-out').textContent = eps.toFixed(2);
      var zero = eps < 0.005, herm = Math.abs(eps - 1) < 0.005;
      var r = Math.sqrt(eps), n = Math.sqrt(1 + eps);
      var vp = [1 / n, r / n], vm = [1 / n, -r / n];
      tex('cob-d-B', '\\begin{gathered} B = \\begin{pmatrix} 0 & 1 \\\\ ' + num(eps, 2) + ' & 0\\end{pmatrix} \\\\[4pt] \\det(B - \\lambda I) = \\lambda^2' +
        (zero ? '' : ' - ' + num(eps, 2)) + ' = 0 \\end{gathered}');
      if (zero) {
        tex('cob-d-ev', '\\lambda = 0 \\quad \\text{(a double root)}');
        tex('cob-d-vec', 'v = \\begin{pmatrix} 1 \\\\ 0 \\end{pmatrix} \\quad \\text{only (any } (a, b) \\text{ needs } b = 0)');
      } else {
        tex('cob-d-ev', '\\lambda_\\pm = \\pm\\sqrt{' + num(eps, 2) + '} = \\pm ' + num(r, 3));
        tex('cob-d-vec', 'v_+ = \\begin{pmatrix}' + num(vp[0]) + ' \\\\ ' + num(vp[1]) + '\\end{pmatrix}, \\quad v_- = \\begin{pmatrix}' +
          num(vm[0]) + ' \\\\ ' + num(vm[1]) + '\\end{pmatrix}');
      }
      var ang = 2 * Math.atan(r) / DEG;
      var ov = Math.abs(1 - eps) / (1 + eps);
      $('cob-d-angle').textContent = zero ? '0° (one arrow)' : ang.toFixed(1) + '°';
      $('cob-d-ov').textContent = zero ? '1.000' : fixed(ov);
      var v = $('cob-d-verdict');
      if (zero) {
        v.className = 'cob-verdict no';
        v.textContent = 'ε = 0 is S₊/ħ. Only one eigenvector direction exists, so no matrix at all (unitary or not) can make it diagonal.';
      } else if (herm) {
        v.className = 'cob-verdict ok';
        v.textContent = 'ε = 1 is σx: Hermitian (B† = B). The eigenvectors are at right angles, so a unitary U diagonalises it.';
      } else {
        v.className = 'cob-verdict mid';
        v.textContent = 'Not Hermitian (B† has ' + num(eps, 2) + ' and 1 swapped). There are two eigenvectors, but they are not at right angles, so they cannot be the columns of a unitary.';
      }

      var h = '<circle class="ring" cx="150" cy="150" r="' + R + '"/>';
      h += line(18, 150, 282, 150, 'old') + line(150, 282, 150, 18, 'old');
      h += label(286, 166, '|0⟩', '', 'end') + label(158, 22, '|1⟩', '', 'start');
      if (zero) {
        h += arrow(cx, cy, cx + R, cy, 'new', 'h-new');
        h += label(cx + R - 6, cy - 22, 'only v = (1, 0)', 't-new', 'end');
      } else {
        var a1 = Math.atan(r);
        /* angle arc between the two arrows */
        var ra = 36, x1 = cx + ra * Math.cos(-a1), y1 = cy - ra * Math.sin(-a1), x2 = cx + ra * Math.cos(a1), y2 = cy - ra * Math.sin(a1);
        h += '<path class="arc" d="M' + n2(x1) + ' ' + n2(y1) + ' A' + ra + ' ' + ra + ' 0 0 0 ' + n2(x2) + ' ' + n2(y2) + '"/>';
        h += label(cx + ra + 22, cy, n2(ang).replace(/\.\d$/, '') + '°', '', 'middle');
        h += arrow(cx, cy, cx + R * vp[0], cy - R * vp[1], 'new', 'h-new');
        h += arrow(cx, cy, cx + R * vm[0], cy - R * vm[1], 'ket', 'h-ket');
        h += label(cx + (R + 18) * vp[0], cy - (R + 18) * vp[1], 'v₊', 't-new');
        h += label(cx + (R + 18) * vm[0], cy - (R + 18) * vm[1], 'v₋', 't-ket');
      }
      h += dot(cx, cy, 'h-ink', 2.6);
      svg.innerHTML = h;
    }
    onInput(s, draw);
    var pre = $('cob-d-presets');
    if (pre) pre.addEventListener('click', function (e) {
      var b = e.target.closest('button');
      if (!b) return;
      s.value = b.getAttribute('data-e');
      draw();
    });
    draw();
  })();

  /* ======================================================
     E. Turn S_z into S_x (rotation about y)
     ====================================================== */
  (function () {
    var s = $('cob-e-th'), svg = $('cob-e-svg');
    if (!s || !svg) return;
    var cx = 150, cy = 150, R = 100;
    function draw() {
      var deg = +s.value, th = deg * DEG;
      $('cob-e-th-out').textContent = deg + '°';
      var c2 = Math.cos(th / 2), s2 = Math.sin(th / 2);
      var U = mreal([[c2, -s2], [s2, c2]]);
      var Sz = mreal([[0.5, 0], [0, -0.5]]);                 /* units of hbar */
      var S = mmul(mmul(U, Sz), mdag(U));
      tex('cob-e-U', 'U_y(\\theta) \\doteq ' + texMat(U, 3));
      tex('cob-e-S', 'U_y S_z U_y^\\dagger = \\cos\\theta\\,S_z + \\sin\\theta\\,S_x \\doteq \\frac{\\hbar}{2}' +
        texMat([[C(2 * S[0][0].r), C(2 * S[0][1].r)], [C(2 * S[1][0].r), C(2 * S[1][1].r)]], 3));
      /* eigenvalues from the matrix itself */
      var e = eigHerm(S[0][0].r, S[0][1], S[1][1].r);
      $('cob-e-ev').textContent = fixed(e.lp) + ', ' + fixed(e.lm);
      $('cob-e-tr').textContent = fixed(mtrace(S).r);
      $('cob-e-det').textContent = fixed(mdet(S).r);
      tex('cob-e-vec', '|\\hat n;+\\rangle \\doteq \\begin{pmatrix}' + num(c2) + ' \\\\ ' + num(s2) + '\\end{pmatrix}, \\quad |\\hat n;-\\rangle \\doteq \\begin{pmatrix}' +
        num(-s2) + ' \\\\ ' + num(c2) + '\\end{pmatrix}');
      var special = { 0: 'θ = 0°: no turn, this is Sz itself.', 90: 'θ = 90°: the turned observable is exactly Sx. So Sx and Sz are unitarily equivalent.',
        180: 'θ = 180°: this is −Sz. Its eigenvalues are still +ħ/2 and −ħ/2; only their eigenkets swap.',
        270: 'θ = 270°: this is −Sx.', 360: 'θ = 360°: Sz again. (U itself is now −I: a spin turned by 360° picks up a minus sign, which does not change the observable.)' };
      var note = special[deg] || ('θ = ' + deg + '°: this is the spin component along a direction in the x–z plane.');
      $('cob-e-note').textContent = note + ' Whatever the angle, the eigenvalues stay ±ħ/2, the trace stays 0 and the determinant stays −ħ²/4.';

      var h = '<circle class="ring" cx="150" cy="150" r="' + R + '"/>';
      h += line(18, 150, 282, 150, 'old') + line(150, 282, 150, 18, 'old');
      h += label(284, 166, 'x', '', 'end') + label(130, 22, 'z', '', 'end');
      var nx = Math.sin(th), nz = Math.cos(th);
      if (deg > 0 && deg < 360) {
        var ra = 34, ex = cx + ra * nx, ey = cy - ra * nz;
        h += '<path class="arc" d="M150 ' + (cy - ra) + ' A' + ra + ' ' + ra + ' 0 ' + (deg > 180 ? 1 : 0) + ' 1 ' + n2(ex) + ' ' + n2(ey) + '"/>';
        var mid = th / 2;
        h += label(cx + (ra + 14) * Math.sin(mid), cy - (ra + 14) * Math.cos(mid), 'θ', '', 'middle');
      }
      h += arrow(cx, cy, cx + R * nx, cy - R * nz, 'new', 'h-new');
      h += label(cx + (R + 18) * nx, cy - (R + 18) * nz, 'n̂', 't-new');
      h += dot(cx, cy, 'h-ink', 2.6);
      svg.innerHTML = h;
    }
    onInput(s, draw);
    var pre = $('cob-e-presets');
    if (pre) pre.addEventListener('click', function (e) {
      var b = e.target.closest('button');
      if (!b) return;
      s.value = b.getAttribute('data-t');
      draw();
    });
    draw();
  })();
})();
