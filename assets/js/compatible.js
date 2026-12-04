/* ==========================================================
   Quantum Wiki — Chapter 1.8 "Compatible and incompatible observables"
   Widgets:
     1. Which state is it?        (#cp-lm-…)   |l, m_l> labels
     2. Commutator checker        (#cp-cc-…)   AB, BA, [A,B], B in A's
                                               eigenbasis, shared eigenkets
     3. Measure, measure, measure (#cp-seq-…)  three-level toy model,
                                               degenerate projectors
     4. Filter bench              (#cp-abc-…)  spin-1/2 A–B–C chain,
                                               route amplitudes
   Plain JavaScript, no libraries. Spin numbers use ħ = 1.
   ========================================================== */
(function () {
  'use strict';

  var DEG = Math.PI / 180;
  var TOL = 1e-9;

  function $(id) { return document.getElementById(id); }
  function fmt(x, d) {
    x = Math.round(x * 1e9) / 1e9; // so that 0.1875 does not show as 0.188 and 0.187
    var s = (window.QW && QW.fmt) ? QW.fmt(x, d) : x.toFixed(d);
    if (s === '-' + (0).toFixed(d)) s = (0).toFixed(d);
    return s.replace(/^-/, '\u2212'); // proper minus sign
  }
  function tex(el, src, display) {
    if (!el) return;
    if (window.QW && QW.tex) QW.tex(el, src, display);
    else el.textContent = src;
  }
  function texStr(src) {
    if (window.katex) {
      try { return window.katex.renderToString(src, { throwOnError: false }); } catch (e) { /* fall through */ }
    }
    var span = document.createElement('span');
    span.textContent = src;
    return span.innerHTML;
  }
  function pressOnly(group, btn) {
    group.querySelectorAll('button').forEach(function (b) {
      b.setAttribute('aria-pressed', b === btn ? 'true' : 'false');
    });
  }
  function pressValue(group, v) {
    group.querySelectorAll('button').forEach(function (b) {
      b.setAttribute('aria-pressed', b.getAttribute('data-v') === String(v) ? 'true' : 'false');
    });
  }
  function pct(p) { return fmt(100 * p, 1) + '%'; }

  /* ---------- complex numbers and small matrices ---------- */
  function C(re, im) { return { re: re, im: im || 0 }; }
  function cadd(a, b) { return C(a.re + b.re, a.im + b.im); }
  function csub(a, b) { return C(a.re - b.re, a.im - b.im); }
  function cmul(a, b) { return C(a.re * b.re - a.im * b.im, a.re * b.im + a.im * b.re); }
  function cconj(a) { return C(a.re, -a.im); }
  function cabs2(a) { return a.re * a.re + a.im * a.im; }
  function cdiv(a, b) { var d = cabs2(b); return C((a.re * b.re + a.im * b.im) / d, (a.im * b.re - a.re * b.im) / d); }
  function cscale(a, s) { return C(a.re * s, a.im * s); }

  function M(rows) { // rows of numbers or complex
    return rows.map(function (r) { return r.map(function (x) { return typeof x === 'number' ? C(x) : x; }); });
  }
  function mmul(A, B) {
    var n = A.length, out = [];
    for (var i = 0; i < n; i++) {
      out.push([]);
      for (var j = 0; j < n; j++) {
        var s = C(0);
        for (var k = 0; k < n; k++) s = cadd(s, cmul(A[i][k], B[k][j]));
        out[i].push(s);
      }
    }
    return out;
  }
  function msub(A, B) { return A.map(function (r, i) { return r.map(function (x, j) { return csub(x, B[i][j]); }); }); }
  function isZero(A) { return A.every(function (r) { return r.every(function (x) { return cabs2(x) < TOL; }); }); }
  function matVec(A, v) {
    return A.map(function (r) { var s = C(0); r.forEach(function (x, k) { s = cadd(s, cmul(x, v[k])); }); return s; });
  }
  function inner(u, v) { // <u|v>
    var s = C(0);
    for (var k = 0; k < u.length; k++) s = cadd(s, cmul(cconj(u[k]), v[k]));
    return s;
  }
  function vnorm(v) { return Math.sqrt(v.reduce(function (s, x) { return s + cabs2(x); }, 0)); }
  function vnormalise(v) {
    var n = vnorm(v);
    // fix the global phase: first clearly nonzero entry real and positive
    var ph = C(1);
    for (var k = 0; k < v.length; k++) {
      if (cabs2(v[k]) > 1e-8) { var a = Math.sqrt(cabs2(v[k])); ph = C(v[k].re / a, -v[k].im / a); break; }
    }
    return v.map(function (x) { return cscale(cmul(x, ph), 1 / n); });
  }

  /* Null space of a (rows × n) complex matrix by Gaussian elimination. */
  function nullSpace(rows, n) {
    var R = rows.map(function (r) { return r.slice(); });
    var pivCols = [], r = 0;
    for (var c = 0; c < n && r < R.length; c++) {
      var best = -1, bv = 1e-9;
      for (var i = r; i < R.length; i++) if (cabs2(R[i][c]) > bv) { bv = cabs2(R[i][c]); best = i; }
      if (best < 0) continue;
      var tmp = R[r]; R[r] = R[best]; R[best] = tmp;
      var p = R[r][c];
      R[r] = R[r].map(function (x) { return cdiv(x, p); });
      for (i = 0; i < R.length; i++) {
        if (i === r) continue;
        var f = R[i][c];
        if (cabs2(f) < 1e-20) continue;
        R[i] = R[i].map(function (x, k) { return csub(x, cmul(f, R[r][k])); });
      }
      pivCols.push(c); r++;
    }
    var free = [];
    for (c = 0; c < n; c++) if (pivCols.indexOf(c) < 0) free.push(c);
    return free.map(function (fc) {
      var v = [];
      for (var k = 0; k < n; k++) v.push(C(k === fc ? 1 : 0));
      pivCols.forEach(function (pc, row) { v[pc] = cscale(R[row][fc], -1); });
      return v;
    });
  }
  function gramSchmidt(vs) {
    var out = [];
    vs.forEach(function (v) {
      var w = v.slice();
      out.forEach(function (u) {
        var c = inner(u, w);
        w = w.map(function (x, k) { return csub(x, cmul(c, u[k])); });
      });
      if (vnorm(w) > 1e-8) out.push(vnormalise(w));
    });
    return out;
  }

  /* ---------- nice number formatting ---------- */
  var R2 = Math.SQRT2, R3 = Math.sqrt(3);
  function near(x, y) { return Math.abs(x - y) < 1e-7; }
  // returns {tex, text} for a real number, or null if none fits
  function niceReal(x) {
    if (near(x, 0)) return { tex: '0', text: '0', one: false };
    var s = x < 0 ? '-' : '', a = Math.abs(x), sT = x < 0 ? '−' : '';
    var qs = [1, 2, 4, 8, 3, 6], i, n;
    for (i = 0; i < qs.length; i++) {
      n = a * qs[i];
      if (near(n, Math.round(n))) {
        n = Math.round(n);
        if (qs[i] === 1) return { tex: s + n, text: sT + n };
        return { tex: s + '\\tfrac{' + n + '}{' + qs[i] + '}', text: sT + n + '/' + qs[i] };
      }
    }
    var rq = [[R2, '\\sqrt2', '√2'], [2 * R2, '2\\sqrt2', '2√2'], [R3, '\\sqrt3', '√3'], [2 * R3, '2\\sqrt3', '2√3']];
    for (i = 0; i < rq.length; i++) {
      n = a * rq[i][0];
      if (near(n, Math.round(n)) && Math.round(n) > 0) {
        n = Math.round(n);
        return { tex: s + '\\tfrac{' + n + '}{' + rq[i][1] + '}', text: sT + n + '/' + rq[i][2] };
      }
    }
    return { tex: s + fmt(a, 3), text: sT + fmt(a, 3) };
  }
  function niceC(z, mode) { // mode 'tex' or 'text'
    var re = near(z.re, 0) ? 0 : z.re, im = near(z.im, 0) ? 0 : z.im;
    var R = niceReal(re), I = niceReal(Math.abs(im));
    var iPart = '';
    if (im !== 0) {
      var coef = I[mode];
      if (mode === 'tex' && coef.indexOf('\\tfrac{') === 0) {
        // \tfrac{n}{d} -> \tfrac{n i}{d}
        var m = coef.match(/^\\tfrac\{(\d+)\}\{(.+)\}$/);
        iPart = m ? '\\tfrac{' + (m[1] === '1' ? '' : m[1]) + 'i}{' + m[2] + '}' : coef + 'i';
      } else if (mode === 'text' && coef.indexOf('/') > 0) {
        var parts = coef.split('/');
        iPart = (parts[0] === '1' ? '' : parts[0]) + 'i/' + parts[1];
      } else {
        iPart = (coef === '1' ? '' : coef) + 'i';
      }
    }
    if (im === 0) return R[mode];
    if (re === 0) return (im < 0 ? (mode === 'tex' ? '-' : '−') : '') + iPart;
    return R[mode] + (im < 0 ? (mode === 'tex' ? ' - ' : ' − ') : ' + ') + iPart;
  }
  function matTex(A) {
    return '\\begin{pmatrix}' + A.map(function (r) {
      return r.map(function (x) { return niceC(x, 'tex'); }).join(' & ');
    }).join(' \\\\ ') + '\\end{pmatrix}';
  }

  /* ========================================================
     1. Which state is it?  |l, m_l>
     ======================================================== */
  function initLM() {
    var gl = $('cp-lm-l'), gm = $('cp-lm-m'), grid = $('cp-lm-grid');
    if (!gl || !gm || !grid) return;
    var count = $('cp-lm-count'), note = $('cp-lm-note');
    var L = -1, Mv = 99, LMAX = 3;
    var cells = [];

    function mtxt(m) { return m < 0 ? '−' + (-m) : String(m); }
    function build() {
      grid.innerHTML = '';
      var h = document.createElement('div'); h.className = 'hd'; h.textContent = 'ℓ \\ m'; grid.appendChild(h);
      for (var m = -3; m <= 3; m++) {
        var d = document.createElement('div'); d.className = 'hd'; d.textContent = mtxt(m); grid.appendChild(d);
      }
      for (var l = 0; l <= LMAX; l++) {
        var rh = document.createElement('div'); rh.className = 'hd'; rh.textContent = 'ℓ=' + l; grid.appendChild(rh);
        for (m = -3; m <= 3; m++) {
          var c = document.createElement('div');
          if (Math.abs(m) > l) { c.className = 'none'; c.setAttribute('aria-hidden', 'true'); grid.appendChild(c); continue; }
          c.className = 'cell';
          c.textContent = l + ',' + mtxt(m);
          c.setAttribute('role', 'button');
          c.setAttribute('tabindex', '0');
          c.setAttribute('aria-label', 'state l = ' + l + ', m = ' + m);
          c.dataset.l = l; c.dataset.m = m;
          c.addEventListener('click', pick);
          c.addEventListener('keydown', function (e) {
            if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick.call(this); }
          });
          cells.push(c);
          grid.appendChild(c);
        }
      }
    }
    function pick() {
      L = +this.dataset.l; Mv = +this.dataset.m;
      pressValue(gl, L); pressValue(gm, Mv);
      update();
    }
    function lval(l) { return l === 0 ? '0' : (l * (l + 1)) + 'ħ²'; }
    function update() {
      var n = 0, fits = [];
      cells.forEach(function (c) {
        var l = +c.dataset.l, m = +c.dataset.m;
        var ok = (L < 0 || l === L) && (Mv === 99 || m === Mv);
        c.classList.toggle('on', ok);
        if (ok) { n++; fits.push(c); }
      });
      count.textContent = String(n);
      var msg;
      if (L < 0 && Mv === 99) {
        msg = 'Nothing measured yet, so every state is possible (the grid stops at ℓ = 3, but the real list goes on for ever). Pick a value of L² or L_z.';
      } else if (L >= 0 && Mv === 99) {
        msg = 'L² = ' + lval(L) + ' means ℓ = ' + L + '. That leaves ' + n + (n === 1 ? ' state' : ' states') + ' (2ℓ + 1 = ' + (2 * L + 1) + '): this eigenvalue is ' + (n > 1 ? n + '-fold degenerate. Measure L_z too to tell them apart.' : 'not degenerate, so the state is already fixed.');
      } else if (L < 0) {
        msg = 'L_z = ' + (Mv === 0 ? '0' : (Math.abs(Mv) === 1 ? (Mv < 0 ? '−' : '') : mtxt(Mv)) + 'ħ') + ' fits ' + n + (n === 1 ? ' state' : ' states') + ' in the grid (every ℓ ≥ ' + Math.abs(Mv) + ', and more beyond ℓ = 3). Measure L² too.';
      } else if (n === 0) {
        msg = 'No such state: m_ℓ can only run from −ℓ to +ℓ, so |m_ℓ| = ' + Math.abs(Mv) + ' is impossible for ℓ = ' + L + '.';
      } else {
        msg = 'Exactly one state fits: |ℓ, m_ℓ⟩ = |' + L + ', ' + mtxt(Mv) + '⟩. ' + (L === 0 ? 'For ℓ = 0 the value of L² alone already fixes it (no degeneracy).' : 'Only the pair of numbers names it without doubt.');
      }
      note.textContent = msg;
    }
    gl.addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b) return;
      pressOnly(gl, b); L = +b.getAttribute('data-v'); update();
    });
    gm.addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b) return;
      pressOnly(gm, b); Mv = +b.getAttribute('data-v'); update();
    });
    build();
    update();
  }

  /* ========================================================
     2. Commutator checker
     ======================================================== */
  var h = 0.5, s2 = 1 / Math.SQRT2;
  var SYSTEMS = {
    spin: {
      n: 2,
      basisNames: ['|S_z;+\\rangle', '|S_z;-\\rangle'],
      ops: {
        S2: { short: 'S²', label: 'S² (total spin squared)', tex: '\\mathbf S^2', m: M([[0.75, 0], [0, 0.75]]) },
        Sx: { short: 'Sx', label: 'Sx', tex: 'S_x', m: M([[0, h], [h, 0]]) },
        Sy: { short: 'Sy', label: 'Sy', tex: 'S_y', m: M([[0, C(0, -h)], [C(0, h), 0]]) },
        Sz: { short: 'Sz', label: 'Sz', tex: 'S_z', m: M([[h, 0], [0, -h]]) }
      },
      order: ['S2', 'Sx', 'Sy', 'Sz'],
      named: [
        ['|S_z;+\\rangle', [C(1), C(0)]], ['|S_z;-\\rangle', [C(0), C(1)]],
        ['|S_x;+\\rangle', [C(s2), C(s2)]], ['|S_x;-\\rangle', [C(s2), C(-s2)]],
        ['|S_y;+\\rangle', [C(s2), C(0, s2)]], ['|S_y;-\\rangle', [C(s2), C(0, -s2)]]
      ],
      defA: 'S2', defB: 'Sx'
    },
    toy: {
      n: 3,
      basisNames: ['|1\\rangle', '|2\\rangle', '|3\\rangle'],
      ops: {
        A: { short: 'A', label: 'A = diag(1, 1, 2)', tex: 'A', m: M([[1, 0, 0], [0, 1, 0], [0, 0, 2]]) },
        B: { short: 'B', label: 'B = diag(1, −1, 1)', tex: 'B', m: M([[1, 0, 0], [0, -1, 0], [0, 0, 1]]) },
        C: { short: 'C', label: 'C (swaps |1⟩, |2⟩)', tex: 'C', m: M([[0, 1, 0], [1, 0, 0], [0, 0, 1]]) },
        D: { short: 'D', label: 'D (swaps |2⟩, |3⟩)', tex: 'D', m: M([[1, 0, 0], [0, 0, 1], [0, 1, 0]]) }
      },
      order: ['A', 'B', 'C', 'D'],
      named: [],
      defA: 'A', defB: 'C'
    }
  };

  /* Eigen-decomposition of a small Hermitian matrix from a list of
     candidate eigenvalues (all our operators have simple, known spectra). */
  function eigen(Mx) {
    var n = Mx.length;
    // characteristic values we might meet: ±1/2, 3/4, ±1, 2, 0
    var cands = [-1, -0.5, 0, 0.5, 0.75, 1, 2];
    var out = [];
    cands.forEach(function (lam) {
      var shifted = Mx.map(function (r, i) { return r.map(function (x, j) { return i === j ? csub(x, C(lam)) : x; }); });
      var ns = gramSchmidt(nullSpace(shifted, n));
      ns.forEach(function (v) { out.push({ val: lam, vec: v }); });
    });
    // keep equal eigenvalues together; order the groups by where they
    // live in the standard basis, then by value (largest first)
    function home(v) {
      var best = 0;
      v.forEach(function (x, k) { if (cabs2(x) > cabs2(v[best]) + 1e-9) best = k; });
      return best;
    }
    var key = {};
    out.forEach(function (e) {
      var k = String(e.val);
      key[k] = Math.min(key[k] == null ? 99 : key[k], home(e.vec));
    });
    out.sort(function (a, b) {
      return (key[String(a.val)] - key[String(b.val)]) || (b.val - a.val);
    });
    return out;
  }

  function ketTex(sys, v) {
    for (var k = 0; k < sys.named.length; k++) {
      if (cabs2(inner(sys.named[k][1], v)) > 1 - 1e-8) return sys.named[k][0];
    }
    // equal-magnitude real combination?
    var nz = v.filter(function (x) { return cabs2(x) > 1e-10; });
    var a = Math.sqrt(cabs2(nz[0]));
    var equal = nz.every(function (x) { return near(Math.sqrt(cabs2(x)), a) && near(x.im, 0); });
    if (nz.length === 1) return sys.basisNames[v.indexOf(nz[0])];
    var terms = [], first = true;
    v.forEach(function (x, k) {
      if (cabs2(x) < 1e-10) return;
      var c = equal ? cscale(x, 1 / a) : x;
      var t = niceC(c, 'tex');
      var neg = false;
      if (t.charAt(0) === '-' && t.indexOf(' ') < 0) { neg = true; t = t.slice(1); }
      if (t === '1') t = '';
      else if (t.indexOf(' ') >= 0) t = '(' + t + ')';
      terms.push((first ? (neg ? '-' : '') : (neg ? ' - ' : ' + ')) + t + sys.basisNames[k]);
      first = false;
    });
    var body = terms.join('');
    if (equal) {
      var pre = niceReal(a).tex;
      return pre + '\\bigl(' + body + '\\bigr)';
    }
    return body;
  }

  function initChecker() {
    var gs = $('cp-cc-sys'), sa = $('cp-cc-a'), sb = $('cp-cc-b');
    if (!gs || !sa || !sb) return;
    var sysKey = 'spin';

    function fill(sel, sys, def) {
      sel.innerHTML = '';
      sys.order.forEach(function (k) {
        var o = document.createElement('option');
        o.value = k; o.textContent = sys.ops[k].label;
        sel.appendChild(o);
      });
      sel.value = def;
    }
    function setSystem(k) {
      sysKey = k;
      var sys = SYSTEMS[k];
      fill(sa, sys, sys.defA); fill(sb, sys, sys.defB);
      pressValue(gs, k);
      update();
    }
    function update() {
      var sys = SYSTEMS[sysKey];
      var A = sys.ops[sa.value], B = sys.ops[sb.value];
      var AB = mmul(A.m, B.m), BA = mmul(B.m, A.m), CM = msub(AB, BA);
      var commute = isZero(CM);
      var units = sysKey === 'spin' ? '\\quad(\\hbar = 1)' : '';
      tex($('cp-cc-mats'), A.tex + ' \\doteq ' + matTex(A.m) + ',\\quad ' + B.tex + ' \\doteq ' + matTex(B.m), false);
      tex($('cp-cc-ab'), A.tex + B.tex + ' = ' + matTex(AB), false);
      tex($('cp-cc-ba'), B.tex + A.tex + ' = ' + matTex(BA), false);
      tex($('cp-cc-comm'), '[' + A.tex + ',' + B.tex + '] = ' + (commute ? '0' : matTex(CM)) + units, false);
      var verdict = $('cp-cc-verdict');
      verdict.className = 'cp-verdict ' + (commute ? 'ok' : 'no');
      verdict.textContent = commute ? 'Compatible: the commutator is zero.' : 'Incompatible: the commutator is not zero.';

      // B in the eigenbasis of A
      var eA = eigen(A.m), n = sys.n;
      var grid = $('cp-cc-grid');
      grid.innerHTML = '';
      grid.style.gridTemplateColumns = 'minmax(34px, auto) repeat(' + n + ', minmax(0, 1fr))';
      function cell(cls, txt, title) {
        var d = document.createElement('div'); d.className = cls; d.textContent = txt;
        if (title) d.title = title;
        grid.appendChild(d);
      }
      cell('hd', 'a =');
      eA.forEach(function (e) { cell('hd', niceReal(e.val).text); });
      var badCount = 0;
      eA.forEach(function (ei) {
        cell('hd', niceReal(ei.val).text);
        eA.forEach(function (ej) {
          var z = inner(ei.vec, matVec(B.m, ej.vec));
          var same = near(ei.val, ej.val);
          var nz = cabs2(z) > 1e-10;
          if (!same && nz) badCount++;
          cell(same ? 'in' : (nz ? 'bad' : 'off'), niceC(z, 'text'));
        });
      });

      // shared eigenkets: intersect every eigenspace of A with every eigenspace of B
      var valsA = [], valsB = [];
      eA.forEach(function (e) { if (!valsA.some(function (v) { return near(v, e.val); })) valsA.push(e.val); });
      eigen(B.m).forEach(function (e) { if (!valsB.some(function (v) { return near(v, e.val); })) valsB.push(e.val); });
      var rows = [], total = 0;
      valsA.forEach(function (a) {
        valsB.forEach(function (b) {
          var stack = [];
          A.m.forEach(function (r, i) { stack.push(r.map(function (x, j) { return i === j ? csub(x, C(a)) : x; })); });
          B.m.forEach(function (r, i) { stack.push(r.map(function (x, j) { return i === j ? csub(x, C(b)) : x; })); });
          var ns = gramSchmidt(nullSpace(stack, n));
          ns.forEach(function (v) { rows.push({ v: v, a: a, b: b, multi: ns.length > 1 }); });
          total += ns.length;
        });
      });
      var sh = $('cp-cc-shared');
      if (!rows.length) {
        sh.innerHTML = '<p class="cp-small"><strong>None.</strong> No ket is an eigenket of both.</p>';
      } else {
        var html = '<table class="cp-table"><thead><tr><th>Ket</th><th>' + texStr(A.tex) + ' value</th><th>' + texStr(B.tex) + ' value</th></tr></thead><tbody>';
        rows.forEach(function (r) {
          html += '<tr' + (r.multi ? ' class="rep"' : '') + '><td>' + texStr(ketTex(sys, r.v)) + '</td><td>' + niceReal(r.a).text + '</td><td>' + niceReal(r.b).text + '</td></tr>';
        });
        sh.innerHTML = html + '</tbody></table>';
      }
      var note;
      var same = sa.value === sb.value;
      if (commute) {
        note = 'Found ' + total + ' shared eigenkets out of ' + n + ': a complete basis, as the theorem promises. All entries outside the shaded blocks are zero.';
        if (rows.some(function (r) { return r.multi; })) note += ' The orange rows share both values, so any mix of them is also a shared eigenket: these two observables alone do not name every state.';
        else if (same) note += ' (Every operator commutes with itself.)';
        else note += ' Each pair of values appears only once, so {' + A.short + ', ' + B.short + '} names every state: it is a complete set of commuting observables.';
      } else if (total === 0) {
        note = 'No shared eigenkets at all. The red cells show that ' + B.short + ' links different eigenvalues of ' + A.short + ', which cannot happen for commuting operators.';
      } else {
        note = 'Only ' + total + ' shared eigenket' + (total > 1 ? 's' : '') + ' out of ' + n + ': not a complete basis, as expected for incompatible observables (compare the ℓ = 0 state of L_x and L_z).';
      }
      $('cp-cc-note').textContent = note;
    }

    gs.addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b) return;
      setSystem(b.getAttribute('data-v'));
    });
    sa.addEventListener('change', update);
    sb.addEventListener('change', update);
    setSystem('spin');
  }

  /* ========================================================
     3. Measure, measure, measure (three-level toy model)
     ======================================================== */
  function initSequence() {
    var w = [$('cp-seq-w1'), $('cp-seq-w2'), $('cp-seq-w3')];
    if (!w[0]) return;
    var wo = [$('cp-seq-w1o'), $('cp-seq-w2o'), $('cp-seq-w3o')];
    var sys = SYSTEMS.toy;
    var OPS = {};
    sys.order.forEach(function (k) {
      var e = eigen(sys.ops[k].m), groups = [];
      e.forEach(function (x) {
        var g = groups.filter(function (gg) { return near(gg.val, x.val); })[0];
        if (!g) { g = { val: x.val, vecs: [] }; groups.push(g); }
        g.vecs.push(x.vec);
      });
      OPS[k] = groups;
    });
    var start = null, psi = null, lastA = null, logEl = $('cp-seq-log');
    var buttons = ['A', 'B', 'C', 'D'].map(function (k) { return $('cp-seq-m' + k); });

    function startState() {
      var ws = w.map(function (s) { return +s.value; });
      var tot = ws[0] + ws[1] + ws[2];
      ws.forEach(function (x, i) { wo[i].textContent = tot > 0 ? Math.round(100 * x / tot) + '%' : '0%'; });
      if (tot <= 0) return null;
      return ws.map(function (x) { return C(Math.sqrt(x / tot)); });
    }
    function prob(state, g) { // <psi|E_g|psi>
      return g.vecs.reduce(function (s, v) { return s + cabs2(inner(v, state)); }, 0);
    }
    function project(state, g) {
      var out = [C(0), C(0), C(0)];
      g.vecs.forEach(function (v) {
        var c = inner(v, state);
        out = out.map(function (x, k) { return cadd(x, cmul(c, v[k])); });
      });
      // normalise and drop the (unmeasurable) global sign, so the first
      // nonzero amplitude is shown positive
      var n = vnorm(out), sg = 1;
      for (var k = 0; k < out.length; k++) if (cabs2(out[k]) > 1e-10) { sg = out[k].re < 0 ? -1 : 1; break; }
      return out.map(function (x) { return cscale(x, sg / n); });
    }
    function stateTex(state) {
      var terms = [], first = true;
      state.forEach(function (x, k) {
        if (cabs2(x) < 1e-10) return;
        var r = x.re;
        var nice = niceReal(Math.abs(r));
        var t = nice.tex.indexOf('.') >= 0 ? fmt(Math.abs(r), 3) : nice.tex;
        if (t === '1') t = '';
        terms.push((first ? (r < 0 ? '-' : '') : (r < 0 ? ' - ' : ' + ')) + t + '|' + (k + 1) + '\\rangle');
        first = false;
      });
      return '|\\psi\\rangle = ' + terms.join('');
    }
    function render() {
      var box = $('cp-seq-state');
      box.innerHTML = '';
      if (!psi) {
        box.innerHTML = '<p class="widget-note bad">All three weights are zero. Move a slider up to make a state.</p>';
      } else {
        psi.forEach(function (x, k) {
          var p = cabs2(x);
          var row = document.createElement('div'); row.className = 'state-row';
          row.innerHTML = '<span>|' + (k + 1) + '⟩</span><div class="state-track"><div class="state-fill" style="width:' + (100 * p).toFixed(1) + '%"></div></div><output>' + Math.round(100 * p) + '%</output>';
          box.appendChild(row);
        });
        var amp = document.createElement('div'); amp.className = 'cp-amp cp-mline';
        tex(amp, stateTex(psi), false);
        box.appendChild(amp);
      }
      buttons.forEach(function (b) { b.disabled = !psi; });
      $('cp-seq-run').disabled = !start;
      $('cp-seq-lastA').textContent = lastA == null ? '–' : niceReal(lastA).text;
      if (lastA == null || !psi) $('cp-seq-again').textContent = '–';
      else {
        var g = OPS.A.filter(function (gg) { return near(gg.val, lastA); })[0];
        $('cp-seq-again').textContent = pct(prob(psi, g));
      }
    }
    function reset() {
      start = startState();
      psi = start ? start.slice() : null;
      lastA = null;
      logEl.innerHTML = '';
      render();
    }
    function sample(groups, state) {
      var r = Math.random(), acc = 0;
      for (var i = 0; i < groups.length; i++) {
        acc += prob(state, groups[i]);
        if (r < acc) return groups[i];
      }
      for (i = groups.length - 1; i > 0; i--) if (prob(state, groups[i]) > 1e-12) break;
      return groups[i];
    }
    function measure(k) {
      if (!psi) return;
      var groups = OPS[k];
      var g = sample(groups, psi);
      var p = prob(psi, g);
      psi = project(psi, g);
      if (k === 'A') lastA = g.val;
      var li = document.createElement('li');
      var note = '';
      if (k === 'A' && g.vecs.length > 1) note = ' Rank-' + g.vecs.length + ' projector: it keeps the whole part of the state that lies in the ' + g.vecs.length + '-dimensional subspace with this value.';
      li.textContent = 'Measured ' + k + ': got ' + niceReal(g.val).text + ' (chance was ' + pct(p) + ').' + note;
      logEl.appendChild(li);
      while (logEl.children.length > 8) logEl.removeChild(logEl.firstChild);
      render();
    }
    buttons.forEach(function (b, i) {
      b.addEventListener('click', function () { measure(['A', 'B', 'C', 'D'][i]); });
    });
    $('cp-seq-reset').addEventListener('click', reset);
    w.forEach(function (s) { s.addEventListener('input', reset); });

    var X = 'B', gx = $('cp-seq-x');
    gx.addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b) return;
      pressOnly(gx, b); X = b.getAttribute('data-v');
      $('cp-seq-runout').textContent = X === 'D' ? 'D does not commute with A. Press Run.' : X + ' commutes with A. Press Run.';
    });
    $('cp-seq-run').addEventListener('click', function () {
      if (!start) return;
      // exact probability that the 3rd A agrees with the 1st
      var exact = 0;
      OPS.A.forEach(function (ga) {
        var pa = prob(start, ga); if (pa < 1e-12) return;
        var s1 = project(start, ga);
        OPS[X].forEach(function (gx2) {
          var px = prob(s1, gx2); if (px < 1e-12) return;
          exact += pa * px * prob(project(s1, gx2), ga);
        });
      });
      var N = 1000, same = 0;
      for (var t = 0; t < N; t++) {
        var g1 = sample(OPS.A, start), s = project(start, g1);
        var g2 = sample(OPS[X], s); s = project(s, g2);
        var g3 = sample(OPS.A, s);
        if (g3 === g1) same++;
      }
      $('cp-seq-runout').textContent = N + ' runs of A → ' + X + ' → A: the last A agreed with the first in ' + same + ' runs (' + pct(same / N) + '). Exact chance: ' + pct(exact) + '. ' +
        (X === 'D' ? 'D does not commute with A, so it can kick the state out of the A eigen-subspace.' : X + ' commutes with A, so the second A result always repeats the first.');
    });
    reset();
  }

  /* ========================================================
     4. A–B–C filter bench (spin 1/2)
     ======================================================== */
  function initBench() {
    var ids = ['ta', 'pa', 'tb', 'pb', 'tc', 'pc'];
    var S = {};
    ids.forEach(function (k) { S[k] = $('cp-abc-' + k); });
    if (!S.ta) return;
    var modeG = $('cp-abc-mode'), mode = 'all';
    var canvas = $('cp-abc-phasor');
    var cur = null;

    function up(th, ph) { // spin up along (th, ph)
      return [C(Math.cos(th / 2)), cscale(C(Math.cos(ph), Math.sin(ph)), Math.sin(th / 2))];
    }
    function down(th, ph) {
      return [C(Math.sin(th / 2)), cscale(C(Math.cos(ph), Math.sin(ph)), -Math.cos(th / 2))];
    }
    function nvec(th, ph) { return [Math.sin(th) * Math.cos(ph), Math.sin(th) * Math.sin(ph), Math.cos(th)]; }
    function dot(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }

    function compute() {
      var v = {};
      ids.forEach(function (k) { v[k] = +S[k].value * DEG; });
      var a = up(v.ta, v.pa), c = up(v.tc, v.pc);
      var bp = up(v.tb, v.pb), bm = down(v.tb, v.pb);
      var xp = cmul(inner(c, bp), inner(bp, a)), xm = cmul(inner(c, bm), inner(bm, a));
      var ca = inner(c, a);
      var na = nvec(v.ta, v.pa), nb = nvec(v.tb, v.pb), nc = nvec(v.tc, v.pc);
      return {
        xp: xp, xm: xm, ca: ca,
        pbA: cabs2(inner(bp, a)), pbM: cabs2(inner(bm, a)),
        pcP: cabs2(inner(c, bp)), pcM: cabs2(inner(c, bm)),
        pp: cabs2(xp), pm: cabs2(xm), ps: cabs2(xp) + cabs2(xm), pn: cabs2(ca),
        ab: dot(na, nb), bc: dot(nb, nc), ac: dot(na, nc)
      };
    }
    var LABEL = {
      absent: 'Probability of reaching the end (no B)',
      plus: 'Probability of reaching the end (B keeps b = +)',
      minus: 'Probability of reaching the end (B keeps b = −)',
      all: 'Probability of reaching the end (B in place, all b routes open)'
    };
    function update() {
      ids.forEach(function (k) { $('cp-abc-' + k + 'o').textContent = S[k].value + '°'; });
      cur = compute();
      var r = cur;
      $('cp-abc-pp').textContent = fmt(r.pp, 3);
      $('cp-abc-pm').textContent = fmt(r.pm, 3);
      $('cp-abc-ps').textContent = fmt(r.ps, 3);
      $('cp-abc-pn').textContent = fmt(r.pn, 3);
      var val = { absent: r.pn, plus: r.pp, minus: r.pm, all: r.ps }[mode];
      $('cp-abc-big').textContent = fmt(val, 3);
      $('cp-abc-curlabel').textContent = LABEL[mode];
      ['plus', 'minus', 'all', 'absent'].forEach(function (k) {
        $('cp-abc-s-' + k).classList.toggle('cur', k === mode);
      });
      var interf = r.pn - r.ps;
      $('cp-abc-int').textContent = 'Interference term: |x₊ + x₋|² − (|x₊|² + |x₋|²) = 2 Re(x₊ x₋*) = ' + fmt(interf, 3) +
        '.  Check with the formulas: ½[1 + (n_b·n_a)(n_b·n_c)] = ' + fmt(0.5 * (1 + r.ab * r.bc), 3) + ',  ½[1 + n_a·n_c] = ' + fmt(0.5 * (1 + r.ac), 3) + '.';
      var note;
      var abPar = Math.abs(Math.abs(r.ab) - 1) < 1e-6, bcPar = Math.abs(Math.abs(r.bc) - 1) < 1e-6;
      if (abPar || bcPar) {
        note = 'B points along the axis of ' + (abPar && bcPar ? 'both A and C' : (abPar ? 'A' : 'C')) + ', so B commutes with ' + (abPar && bcPar ? 'both' : (abPar ? 'A' : 'C')) +
          '. Only one route has a nonzero amplitude, so there are no cross terms: “All b routes” and “No B” agree.';
      } else if (Math.abs(interf) < 5e-4) {
        note = 'An accident: B commutes with neither A nor C, yet the cross terms add up to zero here, so “All b routes” and “No B” agree.';
      } else {
        note = 'B commutes with neither A nor C. The cross terms are not zero, so taking B out changes the chance of reaching the end from ' + fmt(r.ps, 3) + ' (all b routes) to ' + fmt(r.pn, 3) + ' (no B).';
      }
      $('cp-abc-note').textContent = note;
      // figure
      var fig = $('cp-abc-fig');
      if (fig) {
        $('cp-abc-bgroup').classList.toggle('faded', mode === 'absent');
        $('cp-abc-bypass').classList.toggle('hide', mode !== 'absent');
        $('cp-abc-blkp').classList.toggle('hide', mode !== 'minus');
        $('cp-abc-blkm').classList.toggle('hide', mode !== 'plus');
        $('cp-abc-rp').classList.toggle('faded', mode === 'minus');
        $('cp-abc-rm').classList.toggle('faded', mode === 'plus');
        $('cp-abc-rec').textContent = mode === 'all' ? 'b recorded' : (mode === 'plus' ? 'keeps b = +' : (mode === 'minus' ? 'keeps b = −' : ''));
      }
      draw();
      $('cp-abc-runout').textContent = '';
    }
    function draw() {
      if (!canvas || !cur) return;
      var dpr = window.devicePixelRatio || 1;
      var W = canvas.clientWidth, H = canvas.clientHeight;
      if (!W || !H) return;
      canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
      var g = canvas.getContext('2d');
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      g.clearRect(0, 0, W, H);
      var col = function (n) { return window.QW && QW.color ? QW.color(n) : '#888'; };
      var cx = W / 2, cy = H / 2, R = Math.min(W, H) * 0.42;
      g.font = '12px system-ui, sans-serif';
      // axes
      g.strokeStyle = col('line'); g.lineWidth = 1; g.setLineDash([]);
      g.beginPath(); g.moveTo(8, cy); g.lineTo(W - 8, cy); g.moveTo(cx, 8); g.lineTo(cx, H - 8); g.stroke();
      g.fillStyle = col('muted');
      g.fillText('Re', W - 26, cy - 6); g.fillText('Im', cx + 6, 18);
      // unit circle
      g.setLineDash([2, 4]);
      g.beginPath(); g.arc(cx, cy, R, 0, 2 * Math.PI); g.stroke();
      g.setLineDash([]);
      function P(z) { return [cx + R * z.re, cy - R * z.im]; }
      function arrow(z0, z1, color, dash, label) {
        var p0 = P(z0), p1 = P(z1);
        var dx = p1[0] - p0[0], dy = p1[1] - p0[1], L = Math.hypot(dx, dy);
        g.strokeStyle = color; g.fillStyle = color; g.lineWidth = 2.4;
        g.setLineDash(dash || []);
        g.beginPath(); g.moveTo(p0[0], p0[1]); g.lineTo(p1[0], p1[1]); g.stroke();
        g.setLineDash([]);
        if (L > 4) {
          var ux = dx / L, uy = dy / L, s = Math.min(9, L * 0.5);
          g.beginPath();
          g.moveTo(p1[0], p1[1]);
          g.lineTo(p1[0] - s * ux - s * 0.5 * uy, p1[1] - s * uy + s * 0.5 * ux);
          g.lineTo(p1[0] - s * ux + s * 0.5 * uy, p1[1] - s * uy - s * 0.5 * ux);
          g.closePath(); g.fill();
        } else {
          g.beginPath(); g.arc(p1[0], p1[1], 3, 0, 2 * Math.PI); g.fill();
        }
        if (label) {
          var mx = (p0[0] + p1[0]) / 2, my = (p0[1] + p1[1]) / 2;
          var ox = L > 1 ? -dy / L * 12 : 8, oy = L > 1 ? dx / L * 12 : -8;
          g.fillText(label, mx + ox - 8, my + oy + 4);
        }
      }
      var o = C(0), sum = cadd(cur.xp, cur.xm);
      var sumLen = Math.sqrt(cabs2(sum));
      if (sumLen * R > 4) arrow(o, sum, col('muted'), [6, 4], '⟨c|a⟩');
      else {
        g.fillStyle = col('muted'); g.beginPath(); g.arc(cx, cy, 3, 0, 2 * Math.PI); g.fill();
        g.fillText('⟨c|a⟩ = 0: the two routes cancel', 8, H - 10);
      }
      arrow(o, cur.xp, col('accent'), null, 'x₊');
      // when x₋ lies on the same line as x₊ (e.g. x₋ = −x₊), shift it a little
      // sideways so the two arrows do not hide each other
      var lp = Math.sqrt(cabs2(cur.xp)), lm = Math.sqrt(cabs2(cur.xm));
      var cross = cur.xp.re * cur.xm.im - cur.xp.im * cur.xm.re;
      var shift = C(0);
      if (lp * R > 4 && lm * R > 4 && Math.abs(cross) < 0.05 * lp * lm) {
        shift = cscale(C(cur.xm.im, -cur.xm.re), 7 / (R * lm));
      }
      arrow(cadd(cur.xp, shift), cadd(sum, shift), col('accent2'), null, 'x₋');
    }
    modeG.addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b) return;
      pressOnly(modeG, b); mode = b.getAttribute('data-v'); update();
    });
    ids.forEach(function (k) { S[k].addEventListener('input', update); });
    var PRESETS = {
      zxz: { ta: 0, pa: 0, tb: 90, pb: 0, tc: 180, pc: 0, mode: 'all' },
      lecture: { ta: 0, pa: 0, tb: 90, pb: 0, tc: 180, pc: 0, mode: 'plus' },
      sixty: { ta: 0, pa: 0, tb: 60, pb: 0, tc: 180, pc: 0, mode: 'all' },
      accident: { ta: 0, pa: 0, tb: 90, pb: 90, tc: 90, pc: 0, mode: 'all' },
      parallel: { ta: 0, pa: 0, tb: 0, pb: 0, tc: 120, pc: 0, mode: 'all' }
    };
    document.querySelectorAll('[data-preset]').forEach(function (b) {
      b.addEventListener('click', function () {
        var p = PRESETS[b.getAttribute('data-preset')]; if (!p) return;
        ids.forEach(function (k) { S[k].value = p[k]; });
        mode = p.mode; pressValue(modeG, mode);
        update();
      });
    });
    $('cp-abc-run').addEventListener('click', function () {
      var r = cur, N = 1000, n = 0, nb = [0, 0];
      for (var i = 0; i < N; i++) {
        if (mode === 'absent') { if (Math.random() < r.pn) n++; continue; }
        var plus = Math.random() < r.pbA;
        if ((mode === 'plus' && !plus) || (mode === 'minus' && plus)) continue;
        nb[plus ? 0 : 1]++;
        if (Math.random() < (plus ? r.pcP : r.pcM)) n++;
      }
      var exact = { absent: r.pn, plus: r.pp, minus: r.pm, all: r.ps }[mode];
      var extra = mode === 'absent' ? '' : ' At B: ' + (mode === 'minus' ? '' : nb[0] + ' went out as b = +') + (mode === 'all' ? ', ' : '') + (mode === 'plus' ? '' : nb[1] + ' went out as b = −') + (mode === 'all' ? '.' : ' (the others were absorbed).');
      $('cp-abc-runout').textContent = N + ' particles sent: ' + n + ' reached the end (' + pct(n / N) + '). Exact: ' + pct(exact) + '.' + extra;
    });
    var rt = null;
    window.addEventListener('resize', function () {
      if (rt) cancelAnimationFrame(rt);
      rt = requestAnimationFrame(draw);
    });
    // redraw when the colour theme changes
    new MutationObserver(function () { requestAnimationFrame(draw); })
      .observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    if (window.matchMedia) {
      var mq = window.matchMedia('(prefers-color-scheme: dark)');
      if (mq.addEventListener) mq.addEventListener('change', draw);
    }
    update();
  }

  function init() {
    initLM();
    initChecker();
    initSequence();
    initBench();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
