/* ==========================================================
   Quantum Wiki — Chapter 1.4 "Operators and observables"
   Widgets:
     1. op-…   2×2 operator playground (adjoint, Hermitian test, duality)
     2. bt-…   boundary-term lab for p = −i d/dx on [0, 1] (ħ = 1)
     3. ord-…  order matters: XY vs YX, (XY)† = Y†X†
     4. out-…  outer-product builder |β⟩⟨α| (real 2D picture)
     5. eig-…  eigen-hunter (real 2D picture)
     6. dg-…   mini-game: Dirac grammar (number, ket, bra, operator or not allowed?)
   ========================================================== */
(function () {
  'use strict';

  var QW = window.QW || {};
  var $ = function (id) { return document.getElementById(id); };
  var MINUS = '−';

  /* ---------------- complex numbers ---------------- */
  function C(re, im) { return { re: re, im: im || 0 }; }
  function add(a, b) { return C(a.re + b.re, a.im + b.im); }
  function sub(a, b) { return C(a.re - b.re, a.im - b.im); }
  function mul(a, b) { return C(a.re * b.re - a.im * b.im, a.re * b.im + a.im * b.re); }
  function div(a, b) {
    var d = b.re * b.re + b.im * b.im;
    if (d === 0) throw new Error('division by zero');
    return C((a.re * b.re + a.im * b.im) / d, (a.im * b.re - a.re * b.im) / d);
  }
  function conj(a) { return C(a.re, -a.im); }
  function cabs(a) { return Math.hypot(a.re, a.im); }
  function scale(a, s) { return C(a.re * s, a.im * s); }
  function cexp(a) { var e = Math.exp(a.re); return C(e * Math.cos(a.im), e * Math.sin(a.im)); }
  function clog(a) { return C(Math.log(cabs(a)), Math.atan2(a.im, a.re)); }
  function csqrt(a) {
    var r = cabs(a);
    var re = Math.sqrt(Math.max(0, (r + a.re) / 2));
    var im = Math.sqrt(Math.max(0, (r - a.re) / 2));
    return C(re, a.im < 0 ? -im : im);
  }
  function cpow(b, e) {
    if (e.im === 0 && Math.round(e.re) === e.re && Math.abs(e.re) <= 64) {
      var r = C(1, 0), n = Math.abs(e.re);
      for (var k = 0; k < n; k++) r = mul(r, b);
      return e.re < 0 ? div(C(1, 0), r) : r;
    }
    if (cabs(b) === 0) return C(0, 0);
    return cexp(mul(e, clog(b)));
  }
  function ccos(z) { var iz = mul(C(0, 1), z); return scale(add(cexp(iz), cexp(scale(iz, -1))), 0.5); }
  function csin(z) { var iz = mul(C(0, 1), z); return div(sub(cexp(iz), cexp(scale(iz, -1))), C(0, 2)); }
  function near(a, b, tol) { return cabs(sub(a, b)) < (tol || 1e-9); }

  /* Parse things like 1+2i, -i, 0.5, (1+i)/sqrt(2), 3i/5, e^(i*pi/4) */
  function parseC(str) {
    var s = String(str).replace(/[−–]/g, '-').replace(/×/g, '*').replace(/π/g, 'pi')
      .replace(/√/g, 'sqrt').replace(/\s+/g, '').toLowerCase();
    if (!s) throw new Error('empty');
    var pos = 0;
    function peek() { return s.charAt(pos); }
    function expr() {
      var v = term();
      while (peek() === '+' || peek() === '-') {
        var op = s.charAt(pos++);
        var t = term();
        v = op === '+' ? add(v, t) : sub(v, t);
      }
      return v;
    }
    function term() {
      var v = unary();
      for (;;) {
        var c = peek();
        if (c === '*' || c === '/') {
          pos++;
          var f = unary();
          v = c === '*' ? mul(v, f) : div(v, f);
        } else if (c && /[0-9.a-z(]/.test(c)) {
          v = mul(v, power()); // implicit multiplication: 2i, 3(1+i)
        } else break;
      }
      return v;
    }
    function unary() {
      if (peek() === '-') { pos++; return scale(unary(), -1); }
      if (peek() === '+') { pos++; return unary(); }
      return power();
    }
    function power() {
      var b = atom();
      if (peek() === '^') { pos++; return cpow(b, unary()); }
      return b;
    }
    function atom() {
      var c = peek();
      if (c === '(') {
        pos++;
        var v = expr();
        if (peek() !== ')') throw new Error('missing )');
        pos++;
        return v;
      }
      var m = /^(\d+\.?\d*|\.\d+)/.exec(s.slice(pos));
      if (m) { pos += m[0].length; return C(parseFloat(m[0]), 0); }
      var w = /^(sqrt|exp|cos|sin|pi|e|i|j)/.exec(s.slice(pos));
      if (w) {
        pos += w[0].length;
        var nm = w[0];
        if (nm === 'i' || nm === 'j') return C(0, 1);
        if (nm === 'pi') return C(Math.PI, 0);
        if (nm === 'e') return C(Math.E, 0);
        if (peek() !== '(') throw new Error('write ' + nm + '(…)');
        pos++;
        var arg = expr();
        if (peek() !== ')') throw new Error('missing )');
        pos++;
        if (nm === 'sqrt') return csqrt(arg);
        if (nm === 'exp') return cexp(arg);
        if (nm === 'cos') return ccos(arg);
        return csin(arg);
      }
      throw new Error(c ? 'unexpected “' + c + '”' : 'unexpected end');
    }
    var v = expr();
    if (pos !== s.length) throw new Error('unexpected “' + s.charAt(pos) + '”');
    if (!isFinite(v.re) || !isFinite(v.im)) throw new Error('not a finite number');
    return v;
  }

  /* number formatting: style 'text' (Unicode minus), 'tex', 'input' (ASCII) */
  function fnum(x, d) {
    var s = x.toFixed(d);
    if (s.indexOf('.') !== -1) s = s.replace(/0+$/, '').replace(/\.$/, '');
    if (s === '-0') s = '0';
    return s;
  }
  function fmtC(z, d, style) {
    d = d == null ? 3 : d;
    style = style || 'text';
    var eps = 0.5 * Math.pow(10, -d);
    var re = Math.abs(z.re) < eps ? 0 : z.re;
    var im = Math.abs(z.im) < eps ? 0 : z.im;
    var minus = style === 'text' ? MINUS : '-';
    var sp = style === 'input' ? '' : ' ';
    function r(x) { var t = fnum(Math.abs(x), d); return (x < 0 ? minus : '') + t; }
    if (im === 0) return r(re);
    var mag = fnum(Math.abs(im), d);
    var ipart = (mag === '1' ? '' : mag) + 'i';
    if (re === 0) return (im < 0 ? minus : '') + ipart;
    return r(re) + sp + (im < 0 ? minus : '+') + sp + ipart;
  }

  /* ---------------- 2×2 matrices and kets ---------------- */
  function M(a, b, c, d) { return [[a, b], [c, d]]; }
  function R(x) { return C(x, 0); }
  function mm(A, B) {
    return [[add(mul(A[0][0], B[0][0]), mul(A[0][1], B[1][0])), add(mul(A[0][0], B[0][1]), mul(A[0][1], B[1][1]))],
            [add(mul(A[1][0], B[0][0]), mul(A[1][1], B[1][0])), add(mul(A[1][0], B[0][1]), mul(A[1][1], B[1][1]))]];
  }
  function mv(A, v) { return [add(mul(A[0][0], v[0]), mul(A[0][1], v[1])), add(mul(A[1][0], v[0]), mul(A[1][1], v[1]))]; }
  function rowTimes(r, A) { return [add(mul(r[0], A[0][0]), mul(r[1], A[1][0])), add(mul(r[0], A[0][1]), mul(r[1], A[1][1]))]; }
  function dag(A) { return [[conj(A[0][0]), conj(A[1][0])], [conj(A[0][1]), conj(A[1][1])]]; }
  function msub(A, B) { return [[sub(A[0][0], B[0][0]), sub(A[0][1], B[0][1])], [sub(A[1][0], B[1][0]), sub(A[1][1], B[1][1])]]; }
  function madd(A, B) { return [[add(A[0][0], B[0][0]), add(A[0][1], B[0][1])], [add(A[1][0], B[1][0]), add(A[1][1], B[1][1])]]; }
  function mscale(A, s) { return [[scale(A[0][0], s), scale(A[0][1], s)], [scale(A[1][0], s), scale(A[1][1], s)]]; }
  function mnorm(A) { var t = 0; for (var i = 0; i < 2; i++) for (var j = 0; j < 2; j++) t += Math.pow(cabs(A[i][j]), 2); return Math.sqrt(t); }
  function meq(A, B) { return mnorm(msub(A, B)) < 1e-9 * Math.max(1, mnorm(A), mnorm(B)); }
  function veq(u, v) { return near(u[0], v[0], 1e-9) && near(u[1], v[1], 1e-9); }
  function vnorm(v) { return Math.hypot(cabs(v[0]), cabs(v[1])); }
  function vconj(v) { return [conj(v[0]), conj(v[1])]; }
  /* are two kets on the same ray (one is a non-zero multiple of the other)? */
  function sameRay(u, v) {
    var nu = vnorm(u), nv = vnorm(v);
    if (nu < 1e-12 || nv < 1e-12) return false;
    var ip = add(mul(conj(u[0]), v[0]), mul(conj(u[1]), v[1]));
    return Math.abs(cabs(ip) - nu * nv) < 1e-9 * nu * nv;
  }

  function texM(A, d) {
    return '\\begin{pmatrix}' + fmtC(A[0][0], d, 'tex') + ' & ' + fmtC(A[0][1], d, 'tex') + ' \\\\ ' +
      fmtC(A[1][0], d, 'tex') + ' & ' + fmtC(A[1][1], d, 'tex') + '\\end{pmatrix}';
  }
  function texV(v, d) { return '\\begin{pmatrix}' + fmtC(v[0], d, 'tex') + ' \\\\ ' + fmtC(v[1], d, 'tex') + '\\end{pmatrix}'; }
  function textRow(v, d) { return '(' + fmtC(v[0], d) + ', ' + fmtC(v[1], d) + ')'; }
  function tex(el, src, display) { if (el && QW.tex) QW.tex(el, src, display); }

  /* ---------------- canvas helpers ---------------- */
  var redrawers = [];
  function col(name) { return QW.color ? QW.color(name) : '#888'; }
  function fontFamily() { return getComputedStyle(document.body).fontFamily; }
  function prep(cv) {
    var w = cv.clientWidth, h = cv.clientHeight;
    if (!w || !h) return null;
    var dpr = window.devicePixelRatio || 1;
    if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) {
      cv.width = Math.round(w * dpr);
      cv.height = Math.round(h * dpr);
    }
    var g = cv.getContext('2d');
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, w, h);
    g.lineCap = 'round';
    g.lineJoin = 'round';
    return { g: g, w: w, h: h };
  }
  function arrow(g, x0, y0, x1, y1, color, width) {
    var dx = x1 - x0, dy = y1 - y0, L = Math.hypot(dx, dy);
    g.strokeStyle = color;
    g.fillStyle = color;
    g.lineWidth = width || 2.4;
    if (L < 1.5) { g.beginPath(); g.arc(x0, y0, 3.2, 0, 2 * Math.PI); g.fill(); return; }
    var hl = Math.min(11, L * 0.45), ux = dx / L, uy = dy / L;
    g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1 - ux * hl * 0.7, y1 - uy * hl * 0.7); g.stroke();
    g.beginPath();
    g.moveTo(x1, y1);
    g.lineTo(x1 - ux * hl - uy * hl * 0.45, y1 - uy * hl + ux * hl * 0.45);
    g.lineTo(x1 - ux * hl + uy * hl * 0.45, y1 - uy * hl - ux * hl * 0.45);
    g.closePath(); g.fill();
  }
  function label(g, text, x, y, color, align) {
    g.fillStyle = color;
    g.textAlign = align || 'center';
    g.textBaseline = 'middle';
    g.fillText(text, x, y);
  }
  function watch(cv, fn) {
    redrawers.push(fn);
    if (window.ResizeObserver) new ResizeObserver(function () { fn(); }).observe(cv);
  }
  function redrawAll() { redrawers.forEach(function (fn) { fn(); }); }
  if (window.MutationObserver) new MutationObserver(redrawAll).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  if (window.matchMedia) {
    var mq = window.matchMedia('(prefers-color-scheme: dark)');
    if (mq.addEventListener) mq.addEventListener('change', redrawAll);
  }
  function setPressed(group, attr, value) {
    Array.prototype.forEach.call(group.querySelectorAll('button'), function (b) {
      b.setAttribute('aria-pressed', String(b.getAttribute(attr) === value));
    });
  }
  /* pointer dragging on a canvas: cb(x, y) in CSS pixels */
  function drag(cv, cb) {
    var down = false;
    function at(e) { var r = cv.getBoundingClientRect(); cb(e.clientX - r.left, e.clientY - r.top); }
    cv.addEventListener('pointerdown', function (e) { down = true; if (cv.setPointerCapture) cv.setPointerCapture(e.pointerId); at(e); e.preventDefault(); });
    cv.addEventListener('pointermove', function (e) { if (down) at(e); });
    cv.addEventListener('pointerup', function () { down = false; });
    cv.addEventListener('pointercancel', function () { down = false; });
  }

  /* =========================================================
     1. Operator playground
     ========================================================= */
  (function () {
    var root = $('op-m11');
    if (!root) return;
    var ids = ['op-m11', 'op-m12', 'op-m21', 'op-m22'];
    var kids = ['op-k1', 'op-k2'];
    var MPRE = {
      sx: ['0', '1', '1', '0'], sy: ['0', '-i', 'i', '0'], sz: ['1', '0', '0', '-1'],
      up: ['0', '1', '0', '0'], mix: ['1', '2i', '3', '4-i']
    };
    var KPRE = { zp: ['1', '0'], zm: ['0', '1'], xp: ['1/sqrt(2)', '1/sqrt(2)'], yp: ['1/sqrt(2)', 'i/sqrt(2)'] };
    var mpre = $('op-mpre'), kpre = $('op-kpre'), dagBtn = $('op-dag'), hermBtn = $('op-herm'), makeBtn = $('op-make');
    var cv = $('op-canvas');
    var st = { X: M(R(0), R(1), R(0), R(0)), k: [R(0), R(1)], showDag: false, herm: false, ok: true };

    function read() {
      var vals = [], bad = [];
      ids.concat(kids).forEach(function (id) {
        var el = $(id);
        try { vals.push(parseC(el.value)); el.removeAttribute('aria-invalid'); }
        catch (e) { bad.push({ el: el, msg: e.message }); el.setAttribute('aria-invalid', 'true'); vals.push(null); }
      });
      if (bad.length) { st.ok = false; st.err = bad[0]; return; }
      st.ok = true;
      st.X = M(vals[0], vals[1], vals[2], vals[3]);
      st.k = [vals[4], vals[5]];
    }
    function syncPresets() {
      var m = ids.map(function (id) { return $(id).value.replace(/\s+/g, ''); }).join('|');
      var k = kids.map(function (id) { return $(id).value.replace(/\s+/g, ''); }).join('|');
      Array.prototype.forEach.call(mpre.querySelectorAll('button'), function (b) {
        b.setAttribute('aria-pressed', String(MPRE[b.getAttribute('data-m')].join('|') === m));
      });
      Array.prototype.forEach.call(kpre.querySelectorAll('button'), function (b) {
        b.setAttribute('aria-pressed', String(KPRE[b.getAttribute('data-k')].join('|') === k));
      });
    }
    var SUB = ['₁', '₂'];
    function hermVerdict(X) {
      var D = msub(X, dag(X));
      if (mnorm(D) < 1e-9) {
        return { yes: true, html: '<strong>Yes, Hermitian.</strong> X equals its conjugate transpose: both diagonal entries are real and X' + SUB[0] + SUB[1] +
          ' = (X' + SUB[1] + SUB[0] + ')*. In a finite-dimensional space this also means self-adjoint, so X could be an observable.' };
      }
      var why = [];
      for (var i = 0; i < 2; i++) {
        if (Math.abs(X[i][i].im) > 1e-9) why.push('X' + SUB[i] + SUB[i] + ' = ' + fmtC(X[i][i]) + ' is not real');
      }
      if (!near(X[0][1], conj(X[1][0]))) why.push('X' + SUB[0] + SUB[1] + ' = ' + fmtC(X[0][1]) + ', but (X' + SUB[1] + SUB[0] + ')* = ' + fmtC(conj(X[1][0])));
      return { yes: false, html: '<strong>No, not Hermitian:</strong> ' + why.join('; ') + '. So X ≠ X† and X cannot be an observable.' };
    }
    function render() {
      read();
      syncPresets();
      var mat = $('op-mat'), act = $('op-act'), msg = $('op-msg'), hv = $('op-hv');
      if (!st.ok) {
        mat.textContent = '';
        act.textContent = '';
        ['op-b0', 'op-b1', 'op-b2'].forEach(function (id) { $(id).textContent = '—'; });
        if (hv) hv.textContent = '';
        msg.className = 'widget-note bad';
        msg.textContent = 'Could not read “' + st.err.el.value + '” (' + st.err.msg + '). Try forms like 1+2i, -i, 0.5 or (1+i)/sqrt(2).';
        draw();
        return;
      }
      var X = st.X, k = st.k, Xd = dag(X), Xk = mv(X, k);
      tex(mat, st.showDag
        ? '\\begin{aligned}\\mathbf X &\\doteq ' + texM(X) + ' \\\\[4pt] \\mathbf X^\\dagger &\\doteq ' + texM(Xd) + '\\end{aligned}'
        : '\\mathbf X \\doteq ' + texM(X), true);
      tex(act, '\\begin{aligned}\\mathbf X|\\psi\\rangle &\\doteq ' + texM(X) + texV(k) + ' \\\\[4pt] &= ' + texV(Xk) + '\\end{aligned}', true);

      var b0 = vconj(Xk), b1 = rowTimes(vconj(k), Xd), b2 = rowTimes(vconj(k), X);
      var ok1 = veq(b0, b1), ok2 = veq(b0, b2);
      $('op-b0').textContent = textRow(b0);
      $('op-b1').innerHTML = '';
      $('op-b2').innerHTML = '';
      $('op-b1').appendChild(document.createTextNode(textRow(b1) + ' '));
      $('op-b2').appendChild(document.createTextNode(textRow(b2) + ' '));
      var m1 = document.createElement('span'); m1.className = ok1 ? 'ok' : 'no'; m1.textContent = ok1 ? '✓ match' : '✗ no';
      var m2 = document.createElement('span'); m2.className = ok2 ? 'ok' : 'no'; m2.textContent = ok2 ? '✓ match' : '✗ no';
      $('op-b1').appendChild(m1);
      $('op-b2').appendChild(m2);

      var isH = meq(X, Xd);
      var text;
      if (vnorm(k) < 1e-12) text = 'That ket is the null ket (all zeros). It is not a physical state, and every bra above is zero.';
      else if (isH) text = 'X is self-adjoint (X = X†), so ⟨ψ|X and ⟨ψ|X† are the same bra: both are the partner of X|ψ⟩.';
      else if (ok2) text = 'For this particular ket ⟨ψ|X happens to match, but X ≠ X†. Pick another ket and it fails. ⟨ψ|X† is the partner for every ket.';
      else text = '⟨ψ|X is the wrong partner, because X is not self-adjoint. The right partner is always ⟨ψ|X†.';
      msg.className = 'widget-note';
      msg.textContent = text;
      if (hv) {
        if (st.herm) {
          var v = hermVerdict(X);
          hv.innerHTML = v.html;
          hv.className = 'widget-note' + (v.yes ? ' op-yes' : ' op-no');
          hv.hidden = false;
        } else { hv.hidden = true; }
      }
      draw();
    }
    function draw() {
      var c = prep(cv);
      if (!c) return;
      var g = c.g, w = c.w, h = c.h;
      g.font = '12px ' + fontFamily();
      var pw = w / 2, top = 20, ph = h - top - 6;
      var vecs = st.ok ? [st.k, mv(st.X, st.k)] : [[R(0), R(0)], [R(0), R(0)]];
      var Rm = 1;
      vecs.forEach(function (v) { Rm = Math.max(Rm, cabs(v[0]), cabs(v[1])); });
      var rad = Math.min(pw / 2 - 16, ph / 2 - 6);
      var s = rad / (Rm * 1.08);
      for (var i = 0; i < 2; i++) {
        var cx = pw * i + pw / 2, cy = top + ph / 2;
        g.strokeStyle = col('line'); g.lineWidth = 1;
        g.beginPath(); g.moveTo(cx - rad - 6, cy); g.lineTo(cx + rad + 6, cy); g.moveTo(cx, cy - rad - 4); g.lineTo(cx, cy + rad + 4); g.stroke();
        g.strokeStyle = col('muted'); g.setLineDash([3, 4]);
        g.beginPath(); g.arc(cx, cy, s, 0, 2 * Math.PI); g.stroke(); g.setLineDash([]);
        label(g, 'component ' + (i + 1), cx, 9, col('ink'));
        label(g, 'Re', cx + rad + 4, cy + 11, col('muted'), 'right');
        label(g, 'Im', cx + 6, cy - rad + 2, col('muted'), 'left');
        if (!st.ok) continue;
        var a = vecs[0][i], b = vecs[1][i];
        arrow(g, cx, cy, cx + a.re * s, cy - a.im * s, col('accent2'), 2.6);
        arrow(g, cx, cy, cx + b.re * s, cy - b.im * s, col('accent'), 2.6);
      }
      if (i === 2) {
        g.strokeStyle = col('line'); g.lineWidth = 1;
        g.beginPath(); g.moveTo(pw, top); g.lineTo(pw, h - 6); g.stroke();
      }
    }
    function setInputs(list, vals) { list.forEach(function (id, j) { $(id).value = vals[j]; }); }

    mpre.addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b) return;
      setInputs(ids, MPRE[b.getAttribute('data-m')]);
      render();
    });
    kpre.addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b) return;
      setInputs(kids, KPRE[b.getAttribute('data-k')]);
      render();
    });
    ids.concat(kids).forEach(function (id) { $(id).addEventListener('input', render); });
    dagBtn.addEventListener('click', function () {
      st.showDag = !st.showDag;
      dagBtn.setAttribute('aria-pressed', String(st.showDag));
      dagBtn.textContent = st.showDag ? 'Hide X†' : 'Show X†';
      render();
    });
    hermBtn.addEventListener('click', function () { st.herm = true; render(); });
    makeBtn.addEventListener('click', function () {
      read();
      if (!st.ok) { render(); return; }
      var H = mscale(madd(st.X, dag(st.X)), 0.5);
      setInputs(ids, [H[0][0], H[0][1], H[1][0], H[1][1]].map(function (z) { return fmtC(z, 4, 'input'); }));
      st.herm = true;
      render();
    });
    watch(cv, draw);
    render();
    QW.opPlayground = { state: st, render: render, parse: parseC };
  })();

  /* =========================================================
     2. Boundary-term lab (ħ = 1, interval [0, 1])
     ========================================================= */
  (function () {
    var fSel = $('bt-f'), gSel = $('bt-g'), cv = $('bt-plot');
    if (!fSel || !gSel) return;
    var P = Math.PI;
    var FUNCS = [
      { id: 'x', name: 'x', f: function (x) { return R(x); }, d: function () { return R(1); } },
      { id: 'one', name: '1  (a constant)', f: function () { return R(1); }, d: function () { return R(0); } },
      { id: 'x2', name: 'x²', f: function (x) { return R(x * x); }, d: function (x) { return R(2 * x); } },
      { id: 'sin', name: 'sin(πx)  · zero at both ends', f: function (x) { return R(Math.sin(P * x)); }, d: function (x) { return R(P * Math.cos(P * x)); } },
      { id: 'bump', name: '4x(1 − x)  · zero at both ends', f: function (x) { return R(4 * x * (1 - x)); }, d: function (x) { return R(4 - 8 * x); } },
      { id: 'cos', name: 'cos(2πx)  · periodic', f: function (x) { return R(Math.cos(2 * P * x)); }, d: function (x) { return R(-2 * P * Math.sin(2 * P * x)); } },
      { id: 'wave', name: 'e^(2πix)  · periodic', f: function (x) { return C(Math.cos(2 * P * x), Math.sin(2 * P * x)); }, d: function (x) { return C(-2 * P * Math.sin(2 * P * x), 2 * P * Math.cos(2 * P * x)); } },
      { id: 'twist', name: 'e^(iπx)  · twisted: g(1) = −g(0)', f: function (x) { return C(Math.cos(P * x), Math.sin(P * x)); }, d: function (x) { return C(-P * Math.sin(P * x), P * Math.cos(P * x)); } }
    ];
    var byId = {};
    FUNCS.forEach(function (F) {
      byId[F.id] = F;
      [fSel, gSel].forEach(function (sel) {
        var o = document.createElement('option');
        o.value = F.id; o.textContent = F.name;
        sel.appendChild(o);
      });
    });
    fSel.value = 'x';
    gSel.value = 'one';
    var MI = C(0, -1); // −i  (ħ = 1)
    function simpson(h) {
      var N = 400, dx = 1 / N, s = C(0, 0);
      for (var n = 0; n <= N; n++) {
        var wgt = (n === 0 || n === N) ? 1 : (n % 2 ? 4 : 2);
        s = add(s, scale(h(n * dx), wgt));
      }
      return scale(s, dx / 3);
    }
    var plot = null;
    function update() {
      var F = byId[fSel.value], G = byId[gSel.value];
      // ⟨f|p g⟩ = ∫ f* (−i g') dx ;  ⟨p f|g⟩ = ∫ (−i f')* g dx
      var L = simpson(function (x) { return mul(conj(F.f(x)), mul(MI, G.d(x))); });
      var Rr = simpson(function (x) { return mul(conj(mul(MI, F.d(x))), G.f(x)); });
      var f0 = F.f(0), f1 = F.f(1), g0 = G.f(0), g1 = G.f(1);
      var B = mul(MI, sub(mul(conj(f1), g1), mul(conj(f0), g0)));
      var diff = sub(L, Rr);
      $('bt-l').textContent = fmtC(L, 3);
      $('bt-r').textContent = fmtC(Rr, 3);
      $('bt-b').textContent = fmtC(B, 3);
      $('bt-fe').textContent = fmtC(f0, 3) + ', ' + fmtC(f1, 3);
      $('bt-ge').textContent = fmtC(g0, 3) + ', ' + fmtC(g1, 3);
      var same = near(diff, B, 1e-5);
      $('bt-diff').innerHTML = '';
      var sp = document.createElement('span');
      sp.className = same ? 'ok' : 'no';
      sp.textContent = same ? '✓ both ' + fmtC(B, 3) : '✗';
      $('bt-diff').appendChild(sp);
      var herm = cabs(diff) < 1e-5;
      $('bt-herm').innerHTML = '';
      var hp = document.createElement('span');
      hp.className = herm ? 'ok' : 'no';
      hp.textContent = herm ? '✓ yes' : '✗ no';
      $('bt-herm').appendChild(hp);

      var zero = function (a, b) { return cabs(a) < 1e-9 && cabs(b) < 1e-9; };
      var gz = zero(g0, g1), fz = zero(f0, f1);
      var per = function (a, b) { return near(a, b, 1e-9); };
      var tw = function (a, b) { return near(b, scale(a, -1), 1e-9); };
      var msg;
      if (cabs(B) < 1e-9) {
        if (gz) msg = 'g is pinned to zero at both ends, so the boundary term vanishes whatever f does at the ends. That is the domain g(a) = g(b) = 0: p is Hermitian, but p† accepts every f, so p is not self-adjoint.';
        else if (fz) msg = 'This time f is the one pinned to zero at both ends, so the boundary term vanishes whatever g does.';
        else if (per(f0, f1) && per(g0, g1)) msg = 'Both functions take the same value at both ends (periodic). What leaks out at x = 1 comes back in at x = 0, so the boundary term cancels. With this rule p and p† have the same domain: p is self-adjoint.';
        else if (tw(f0, f1) && tw(g0, g1)) msg = 'Both functions obey the same twisted rule, value at 1 = −(value at 0). The boundary term cancels again: this rule also makes p self-adjoint.';
        else msg = 'The boundary term happens to vanish for this pair.';
      } else {
        msg = 'The boundary term is not zero, so p cannot be moved across the bracket: ⟨f|pg⟩ ≠ ⟨pf|g⟩. The gap is exactly the boundary term.';
        if ((per(f0, f1) && tw(g0, g1)) || (tw(f0, f1) && per(g0, g1))) msg += ' (One function is periodic and the other twisted: they obey different rules at the ends, so they do not belong to the same domain.)';
        else msg += ' Without a suitable boundary condition p is not even Hermitian.';
      }
      $('bt-msg').textContent = msg;

      if (cv && QW.plot) {
        var lo = -1.1, hi = 1.1;
        for (var n = 0; n <= 50; n++) {
          var x = n / 50, a = F.f(x), b = G.f(x);
          lo = Math.min(lo, a.re, a.im, b.re, b.im);
          hi = Math.max(hi, a.re, a.im, b.re, b.im);
        }
        lo -= 0.1; hi += 0.1;
        var series = [
          { f: function (x) { return F.f(x).re; }, color: 'accent', width: 2.4 },
          { f: function (x) { return G.f(x).re; }, color: 'accent2', width: 2.4, dash: F.id === G.id ? [7, 5] : [] }
        ];
        var hasIm = function (Fn) { for (var n2 = 0; n2 <= 20; n2++) { if (Math.abs(Fn.f(n2 / 20).im) > 1e-9) return true; } return false; };
        if (hasIm(F)) series.push({ f: function (x) { return F.f(x).im; }, color: 'diagram', width: 1.8, dash: [5, 4] });
        if (hasIm(G)) series.push({ f: function (x) { return G.f(x).im; }, color: 'diagram', width: 1.8, dash: [2, 4] });
        var opts = {
          x: [0, 1], y: [lo, hi], xTicks: [0, 0.25, 0.5, 0.75, 1], yTicks: 4, series: series,
          points: [{ x: 0, y: f0.re, color: 'accent', r: 4.5 }, { x: 1, y: f1.re, color: 'accent', r: 4.5 },
                   { x: 0, y: g0.re, color: 'accent2', r: 3.5 }, { x: 1, y: g1.re, color: 'accent2', r: 3.5 }],
          xLabel: 'x'
        };
        if (!plot) plot = QW.plot(cv, opts); else plot.set(opts);
      }
    }
    fSel.addEventListener('change', update);
    gSel.addEventListener('change', update);
    update();
  })();

  /* =========================================================
     3. Order matters
     ========================================================= */
  (function () {
    var xs = $('ord-x'), ys = $('ord-y'), ks = $('ord-k');
    if (!xs || !ys || !ks) return;
    var h = 0.5, s2 = Math.SQRT1_2;
    var OPS = [
      { id: 'one', name: '1 (identity)', M: M(R(1), R(0), R(0), R(1)) },
      { id: 'sx', name: 'σx', M: M(R(0), R(1), R(1), R(0)) },
      { id: 'sy', name: 'σy', M: M(R(0), C(0, -1), C(0, 1), R(0)) },
      { id: 'sz', name: 'σz', M: M(R(1), R(0), R(0), R(-1)) },
      { id: 'up', name: '|+z⟩⟨−z| = [0 1; 0 0]', M: M(R(0), R(1), R(0), R(0)) },
      { id: 'dn', name: '|−z⟩⟨+z| = [0 0; 1 0]', M: M(R(0), R(0), R(1), R(0)) },
      { id: 'px', name: '|+x⟩⟨+x| = ½[1 1; 1 1]', M: M(R(h), R(h), R(h), R(h)) },
      { id: 'iy', name: '[1 i; 0 2]', M: M(R(1), C(0, 1), R(0), R(2)) }
    ];
    var KETS = [
      { id: 'zp', name: '|+z⟩ = (1, 0)', v: [R(1), R(0)] },
      { id: 'zm', name: '|−z⟩ = (0, 1)', v: [R(0), R(1)] },
      { id: 'xp', name: '|+x⟩ = (1, 1)/√2', v: [R(s2), R(s2)] },
      { id: 'yp', name: '|+y⟩ = (1, i)/√2', v: [R(s2), C(0, s2)] }
    ];
    var opById = {}, ketById = {};
    function fill(sel, list, map) {
      list.forEach(function (o) {
        map[o.id] = o;
        var e = document.createElement('option');
        e.value = o.id; e.textContent = o.name;
        sel.appendChild(e);
      });
    }
    fill(xs, OPS, opById); fill(ys, OPS, {}); fill(ks, KETS, ketById);
    xs.value = 'up'; ys.value = 'sx'; ks.value = 'xp';

    /* is B = c·A for some number c (A, B not zero)? */
    function mProp(A, B) {
      var a = [A[0][0], A[0][1], A[1][0], A[1][1]], b = [B[0][0], B[0][1], B[1][0], B[1][1]], k = -1;
      for (var i = 0; i < 4; i++) if (cabs(a[i]) > 1e-9) { k = i; break; }
      if (k < 0 || mnorm(B) < 1e-9) return false;
      var c = div(b[k], a[k]);
      return meq(B, mscale2(A, c));
    }
    function mscale2(A, c) { return [[mul(A[0][0], c), mul(A[0][1], c)], [mul(A[1][0], c), mul(A[1][1], c)]]; }
    function update() {
      var Xo = opById[xs.value], Yo = opById[ys.value], k = ketById[ks.value].v;
      var X = Xo.M, Y = Yo.M;
      var XY = mm(X, Y), YX = mm(Y, X), Cm = msub(XY, YX);
      var XYk = mv(XY, k), YXk = mv(YX, k);
      var adjXY = dag(XY), YdXd = mm(dag(Y), dag(X)), XdYd = mm(dag(X), dag(Y));
      tex($('ord-prod'), '\\begin{aligned}\\mathbf X\\mathbf Y &\\doteq ' + texM(XY) + ' \\\\[4pt] \\mathbf Y\\mathbf X &\\doteq ' + texM(YX) + '\\end{aligned}', true);
      tex($('ord-ket'), '\\begin{aligned}\\mathbf X\\mathbf Y|\\psi\\rangle &\\doteq ' + texV(XYk) + ' \\\\[4pt] \\mathbf Y\\mathbf X|\\psi\\rangle &\\doteq ' + texV(YXk) + '\\end{aligned}', true);
      tex($('ord-comm'), '\\mathbf X\\mathbf Y - \\mathbf Y\\mathbf X \\doteq ' + texM(Cm), true);
      tex($('ord-adj'), '\\begin{aligned}(\\mathbf X\\mathbf Y)^\\dagger &\\doteq ' + texM(adjXY) + ' \\\\[4pt] \\mathbf Y^\\dagger\\mathbf X^\\dagger &\\doteq ' + texM(YdXd) + ' \\\\[4pt] \\mathbf X^\\dagger\\mathbf Y^\\dagger &\\doteq ' + texM(XdYd) + '\\end{aligned}', true);
      function mark(id, yes) {
        var el = $(id); el.innerHTML = '';
        var sp = document.createElement('span');
        sp.className = yes ? 'ok' : 'no';
        sp.textContent = yes ? '✓ yes' : '✗ no';
        el.appendChild(sp);
      }
      var commute = meq(XY, YX);
      mark('ord-c1', meq(adjXY, YdXd));
      mark('ord-c2', meq(adjXY, XdYd));
      mark('ord-c3', commute);
      var msg;
      if (commute) {
        if (Xo.id === 'one' || Yo.id === 'one') msg = 'The identity commutes with every operator, so here the order does not matter. Pick two other operators.';
        else if (Xo.id === Yo.id) msg = 'Any operator commutes with itself. Pick two different operators.';
        else msg = 'These two commute: XY = YX, so the commutator is the zero matrix. That is the exception, not the rule.';
        msg += ' When they commute, X†Y† is right too, because it equals (YX)† = (XY)†.';
      } else {
        if (meq(XY, mscale(YX, -1))) msg = 'These two anticommute: XY = −YX. On every ket the two results differ only by a factor −1 (the same ray), but as operators XY ≠ YX.';
        else if (mProp(XY, YX)) msg = 'Here one product is a number times the other (YX = c·XY with c ≠ 1). So on every ket the two results lie on the same ray, but as operators XY ≠ YX.';
        else if (veq(XYk, YXk)) msg = 'On this one ket both orders happen to agree, but XY ≠ YX as operators: equal operators must agree on every ket. Try another ket.';
        else if (sameRay(XYk, YXk)) msg = 'Here the two results differ only by a number in front, but XY ≠ YX as operators. Try another ket.';
        else msg = 'Different orders give different kets: order matters.';
        msg += ' The tempting guess (XY)† = X†Y† fails here; the reversed order Y†X† is always right.';
      }
      $('ord-msg').textContent = msg;
    }
    [xs, ys, ks].forEach(function (s) { s.addEventListener('change', update); });
    $('ord-swap').addEventListener('click', function () { var t = xs.value; xs.value = ys.value; ys.value = t; update(); });
    update();
  })();

  /* =========================================================
     4. Outer-product builder (real unit vectors in the plane)
     ========================================================= */
  (function () {
    var cv = $('out-canvas');
    if (!cv) return;
    var bS = $('out-b'), aS = $('out-a'), cS = $('out-c'), modeG = $('out-mode'), sweepB = $('out-sweep');
    var st = { mode: 'x', trace: [], anim: 0 };
    var D = Math.PI / 180;
    function vec(deg) { return [Math.cos(deg * D), Math.sin(deg * D)]; }
    function dot(u, v) { return u[0] * v[0] + u[1] * v[1]; }
    function current() {
      var b = vec(+bS.value), a = vec(+aS.value), c = vec(+cS.value);
      // mode x: |β⟩⟨α| ; mode xd: adjoint |α⟩⟨β|
      var ket = st.mode === 'x' ? b : a, bra = st.mode === 'x' ? a : b;
      var ip = dot(bra, c);
      return { b: b, a: a, c: c, ket: ket, bra: bra, ip: ip, out: [ket[0] * ip, ket[1] * ip] };
    }
    function update() {
      $('out-b-o').textContent = bS.value + '°';
      $('out-a-o').textContent = aS.value + '°';
      $('out-c-o').textContent = cS.value + '°';
      var s = current();
      var K = st.mode === 'x' ? '|\\beta\\rangle\\langle\\alpha|' : '|\\alpha\\rangle\\langle\\beta|';
      var Mt = M(R(s.ket[0] * s.bra[0]), R(s.ket[0] * s.bra[1]), R(s.ket[1] * s.bra[0]), R(s.ket[1] * s.bra[1]));
      tex($('out-mat'), K + ' \\doteq ' + texM(Mt, 2), true);
      tex($('out-ip-l'), st.mode === 'x' ? '\\langle\\alpha|\\chi\\rangle' : '\\langle\\beta|\\chi\\rangle', false);
      $('out-ip').textContent = fmtC(R(s.ip), 3);
      $('out-v').textContent = '(' + fmtC(R(s.out[0]), 3) + ', ' + fmtC(R(s.out[1]), 3) + ')';
      var along = st.mode === 'x' ? '|β⟩' : '|α⟩';
      var msg;
      if (Math.abs(s.ip) < 0.005) msg = '|χ⟩ is orthogonal to the bra part, so the number is 0 and the output is the null ket.';
      else msg = 'Output = ' + along + ' × ' + fmtC(R(s.ip), 3) + '. It always lies on the dashed line through ' + along + '; only its length and sign change.';
      if (st.mode === 'xd') msg += ' This is the adjoint |α⟩⟨β|: ket and bra swapped, matrix transposed.';
      $('out-msg').textContent = msg;
      draw();
    }
    function draw() {
      var c = prep(cv);
      if (!c) return;
      var g = c.g, w = c.w, h = c.h, cx = w / 2, cy = h / 2, r = Math.min(w, h) * 0.38;
      g.font = '13px ' + fontFamily();
      var s = current();
      g.strokeStyle = col('line'); g.lineWidth = 1;
      g.beginPath(); g.moveTo(cx - r - 14, cy); g.lineTo(cx + r + 14, cy); g.moveTo(cx, cy - r - 14); g.lineTo(cx, cy + r + 14); g.stroke();
      g.strokeStyle = col('muted'); g.setLineDash([3, 4]);
      g.beginPath(); g.arc(cx, cy, r, 0, 2 * Math.PI); g.stroke();
      // the line through the ket part
      var L = Math.max(w, h);
      g.strokeStyle = col('accent'); g.globalAlpha = 0.55; g.setLineDash([6, 5]); g.lineWidth = 1.4;
      g.beginPath(); g.moveTo(cx - s.ket[0] * L, cy + s.ket[1] * L); g.lineTo(cx + s.ket[0] * L, cy - s.ket[1] * L); g.stroke();
      g.globalAlpha = 1; g.setLineDash([]);
      // trace from a sweep
      g.fillStyle = col('accent');
      st.trace.forEach(function (p) { g.globalAlpha = 0.35; g.beginPath(); g.arc(cx + p[0] * r, cy - p[1] * r, 2.4, 0, 2 * Math.PI); g.fill(); });
      g.globalAlpha = 1;
      arrow(g, cx, cy, cx + s.c[0] * r, cy - s.c[1] * r, col('muted'), 2);
      arrow(g, cx, cy, cx + s.a[0] * r, cy - s.a[1] * r, col('accent2'), 2.4);
      arrow(g, cx, cy, cx + s.b[0] * r, cy - s.b[1] * r, col('ink'), 2.4);
      arrow(g, cx, cy, cx + s.out[0] * r, cy - s.out[1] * r, col('accent'), 4);
      var tag = function (v, t, color, extra) { var rr = r + 13 + (extra || 0); label(g, t, cx + v[0] * rr, cy - v[1] * rr, color); };
      var close = function (u, v) { return u[0] * v[0] + u[1] * v[1] > Math.cos(14 * D); };
      tag(s.b, 'β', col('ink'));
      tag(s.a, 'α', col('accent2'), close(s.a, s.b) ? 11 : 0);
      tag(s.c, 'χ', col('muted'), (close(s.c, s.a) || close(s.c, s.b)) ? (close(s.a, s.b) ? 22 : 11) : 0);
    }
    function stopSweep() {
      if (st.anim) cancelAnimationFrame(st.anim);
      st.anim = 0;
      sweepB.textContent = 'Sweep |χ⟩ around the circle';
    }
    modeG.addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b) return;
      st.mode = b.getAttribute('data-mode');
      setPressed(modeG, 'data-mode', st.mode);
      st.trace = [];
      update();
    });
    [bS, aS].forEach(function (el) { el.addEventListener('input', function () { st.trace = []; update(); }); });
    cS.addEventListener('input', update);
    sweepB.addEventListener('click', function () {
      if (st.anim) { stopSweep(); return; }
      st.trace = [];
      var start = null, c0 = +cS.value, dur = 3600;
      sweepB.textContent = 'Stop';
      function step(t) {
        if (start === null) start = t;
        var f = Math.min(1, (t - start) / dur);
        var deg = Math.round(c0 + 360 * f) % 360;
        cS.value = deg;
        var s = current();
        st.trace.push(s.out);
        update();
        if (f < 1) st.anim = requestAnimationFrame(step); else stopSweep();
      }
      st.anim = requestAnimationFrame(step);
    });
    drag(cv, function (x, y) {
      var w = cv.clientWidth, h = cv.clientHeight;
      var deg = Math.round(Math.atan2(h / 2 - y, x - w / 2) / D);
      cS.value = (deg + 360) % 360;
      update();
    });
    watch(cv, draw);
    update();
    QW.outerBuilder = { current: current };
  })();

  /* =========================================================
     5. Eigen-hunter
     ========================================================= */
  (function () {
    var cv = $('eig-canvas'), pre = $('eig-pre'), tS = $('eig-t'), snap = $('eig-snap'), pc = $('eig-plot');
    if (!cv || !pre || !tS) return;
    var MATS = {
      sz: { A: [[1, 0], [0, -1]], tex: '\\sigma_z', eig: [0, 90] },
      sx: { A: [[0, 1], [1, 0]], tex: '\\sigma_x', eig: [45, 135] },
      sym: { A: [[2, 1], [1, 2]], tex: '\\mathbf A', eig: [45, 135] },
      shear: { A: [[1, 1], [0, 1]], tex: '\\mathbf A', eig: [0] },
      rot: { A: [[0, -1], [1, 0]], tex: '\\mathbf A', eig: [] }
    };
    var st = { m: 'sx' };
    var D = Math.PI / 180;
    function Av(A, v) { return [A[0][0] * v[0] + A[0][1] * v[1], A[1][0] * v[0] + A[1][1] * v[1]]; }
    function side(A, th) { // sideways part of A v: component along v rotated by +90°
      var v = [Math.cos(th * D), Math.sin(th * D)], w = Av(A, v);
      return -v[1] * w[0] + v[0] * w[1];
    }
    var plot = null;
    function state() {
      var A = MATS[st.m].A, th = +tS.value, v = [Math.cos(th * D), Math.sin(th * D)], w = Av(A, v);
      var sd = -v[1] * w[0] + v[0] * w[1], along = v[0] * w[0] + v[1] * w[1];
      var nw = Math.hypot(w[0], w[1]);
      var eig = Math.abs(sd) < 1e-9 * Math.max(1, nw);
      return { A: A, th: th, v: v, w: w, side: sd, along: along, eig: eig };
    }
    function update() {
      var s = state(), m = MATS[st.m];
      $('eig-t-o').textContent = s.th + '°';
      var Am = M(R(s.A[0][0]), R(s.A[0][1]), R(s.A[1][0]), R(s.A[1][1]));
      var vt = texV([R(s.v[0]), R(s.v[1])], 3), wt = texV([R(s.w[0]), R(s.w[1])], 3);
      var line2 = s.eig
        ? '\\mathbf A|v\\rangle = \\lambda|v\\rangle, \\quad \\lambda = ' + fmtC(R(s.along), 3, 'tex')
        : '\\text{sideways part} = ' + fmtC(R(s.side), 3, 'tex');
      tex($('eig-tex'), '\\begin{aligned}\\mathbf A &\\doteq ' + texM(Am) + ', \\quad |v\\rangle \\doteq ' + vt + ' \\\\[4pt] \\mathbf A|v\\rangle &\\doteq ' + wt +
        ' \\\\[4pt] & ' + line2 + '\\end{aligned}', true);
      var msg, el = $('eig-msg');
      if (s.eig) {
        msg = 'Eigen-direction! A only stretches |v⟩, by the factor λ = ' + fmtC(R(s.along), 3) + '. ' +
          (s.along < 0 ? 'The minus sign flips the arrow, but it stays on the same line. ' : '') +
          'Every non-zero multiple of |v⟩ is an eigenket too.';
        el.className = 'widget-note op-yes';
      } else {
        var ang = Math.atan2(s.side, s.along) / D;
        msg = 'Not an eigenket: A turns |v⟩ by ' + Math.round(Math.abs(ang)) + '°. Keep turning the slider.';
        if (st.m === 'rot') msg = 'This matrix turns every real vector by 90°, so no real direction is an eigen-direction. (Its eigenvalues are ±i, with complex eigenkets.) It is not self-adjoint.';
        else if (st.m === 'shear') msg += ' This matrix is not self-adjoint and has only one eigen-direction (along x).';
        el.className = 'widget-note';
      }
      el.textContent = msg;
      if (pc && QW.plot) {
        var A = s.A;
        var opts = {
          x: [0, 180], y: [-1.3, 1.3], xTicks: [0, 45, 90, 135, 180], yTicks: [-1, 0, 1],
          xFormat: function (v) { return v + '°'; },
          xLabel: 'direction of v',
          series: [{ f: function (th) { return side(A, th); }, color: 'accent', width: 2.4 }],
          vlines: [{ x: s.th, color: 'accent2', dash: [4, 4] }],
          points: m.eig.concat(m.eig.indexOf(0) !== -1 ? [180] : []).map(function (e) { return { x: e, y: 0, color: 'good', r: 5 }; })
        };
        if (!plot) {
          plot = QW.plot(pc, opts);
          drag(pc, function (x) {
            var d = plot.toData ? plot.toData(x, 0)[0] : 0;
            tS.value = Math.max(0, Math.min(180, Math.round(d)));
            update();
          });
        } else plot.set(opts);
      }
      draw();
    }
    function draw() {
      var c = prep(cv);
      if (!c) return;
      var g = c.g, w = c.w, h = c.h, cx = w / 2, cy = h / 2;
      var s = state();
      var big = Math.max(1, Math.hypot(s.w[0], s.w[1]));
      var r = Math.min(w, h) * 0.4 / big;
      g.font = '13px ' + fontFamily();
      g.strokeStyle = col('line'); g.lineWidth = 1;
      g.beginPath(); g.moveTo(10, cy); g.lineTo(w - 10, cy); g.moveTo(cx, 10); g.lineTo(cx, h - 10); g.stroke();
      g.strokeStyle = col('muted'); g.setLineDash([3, 4]);
      g.beginPath(); g.arc(cx, cy, r, 0, 2 * Math.PI); g.stroke();
      // the line (ray) of v
      var L = Math.max(w, h);
      g.strokeStyle = s.eig ? col('good') : col('muted');
      g.globalAlpha = s.eig ? 0.8 : 0.45; g.setLineDash([6, 5]);
      g.beginPath(); g.moveTo(cx - s.v[0] * L, cy + s.v[1] * L); g.lineTo(cx + s.v[0] * L, cy - s.v[1] * L); g.stroke();
      g.globalAlpha = 1; g.setLineDash([]);
      var cw = s.eig ? col('good') : col('accent');
      arrow(g, cx, cy, cx + s.w[0] * r, cy - s.w[1] * r, cw, 4);
      arrow(g, cx, cy, cx + s.v[0] * r, cy - s.v[1] * r, col('accent2'), 2.6);
      label(g, 'v', cx + s.v[0] * (r + 14), cy - s.v[1] * (r + 14), col('accent2'));
      var nw = Math.hypot(s.w[0], s.w[1]);
      if (nw > 1e-6) label(g, 'Av', cx + s.w[0] * r + s.w[0] / nw * 16, cy - s.w[1] * r - s.w[1] / nw * 16, cw);
    }
    pre.addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b) return;
      st.m = b.getAttribute('data-e');
      setPressed(pre, 'data-e', st.m);
      update();
    });
    tS.addEventListener('input', update);
    snap.addEventListener('click', function () {
      var list = MATS[st.m].eig;
      if (!list.length) { update(); return; }
      var t = +tS.value, next = null;
      for (var i = 0; i < list.length; i++) if (list[i] > t) { next = list[i]; break; }
      if (next === null) next = list[0];
      tS.value = next;
      update();
    });
    drag(cv, function (x, y) {
      var w = cv.clientWidth, h = cv.clientHeight;
      var deg = Math.round(Math.atan2(h / 2 - y, x - w / 2) / D);
      deg = ((deg % 180) + 180) % 180; // a direction: v and −v are the same line
      tS.value = deg;
      update();
    });
    watch(cv, draw);
    update();
    QW.eigenHunter = { state: state };
  })();

  /* =========================================================
     6. Mini-game: Dirac grammar
     ========================================================= */
  (function () {
    var exprEl = $('dg-expr'), opts = $('dg-opts'), nextB = $('dg-next'), resetB = $('dg-reset');
    if (!exprEl || !opts) return;
    var NAME = { number: 'a number', ket: 'a ket', bra: 'a bra', operator: 'an operator', illegal: 'not allowed' };
    var POOL = [
      { e: '\\langle\\varphi|\\psi\\rangle', t: 'number', why: 'Bra then ket: the inner product, a complex number.' },
      { e: '|\\psi\\rangle\\langle\\varphi|', t: 'operator', why: 'Ket then bra: the outer product. It eats a ket and gives a ket, so it is an operator.' },
      { e: '\\mathbf X|\\psi\\rangle', t: 'ket', why: 'An operator acting on a ket from the left gives a new ket.' },
      { e: '\\langle\\psi|\\mathbf X', t: 'bra', why: 'An operator acting on a bra from the right gives a new bra.' },
      { e: '\\langle\\varphi|\\mathbf X|\\psi\\rangle', t: 'number', why: 'A bra times the ket X|ψ⟩ (or the bra ⟨φ|X times |ψ⟩: same thing by associativity). A matrix element is a number.' },
      { e: '|\\psi\\rangle\\langle\\varphi|\\chi\\rangle', t: 'ket', why: 'Group it as |ψ⟩ times the number ⟨φ|χ⟩: a ket.' },
      { e: '\\langle\\chi|\\psi\\rangle\\langle\\varphi|', t: 'bra', why: 'The number ⟨χ|ψ⟩ times the bra ⟨φ|: a bra.' },
      { e: '|\\psi\\rangle|\\varphi\\rangle', t: 'illegal', why: 'Two kets side by side are not defined in a single space. (They only make sense for a system with two parts, Axiom #5.)' },
      { e: '\\langle\\psi|\\langle\\varphi|', t: 'illegal', why: 'Two bras side by side are not defined in a single space.' },
      { e: '\\mathbf X\\langle\\psi|', t: 'illegal', why: 'An operator acts on a bra from the right, never from the left.' },
      { e: '|\\psi\\rangle\\mathbf X', t: 'illegal', why: 'An operator acts on a ket from the left, never from the right.' },
      { e: '|\\psi\\rangle + \\langle\\varphi|', t: 'illegal', why: 'A ket and a bra live in different spaces, so they cannot be added.' },
      { e: '\\mathbf X\\mathbf Y', t: 'operator', why: 'A product of operators is an operator: first Y, then X.' },
      { e: '\\mathbf X\\mathbf Y|\\psi\\rangle', t: 'ket', why: 'Two operators acting one after the other on a ket give a ket.' },
      { e: '\\langle\\psi|\\mathbf X^\\dagger\\mathbf Y', t: 'bra', why: 'A bra followed by operators is still a bra.' },
      { e: '|\\alpha\\rangle\\langle\\beta|\\,\\mathbf X', t: 'operator', why: 'An outer product (an operator) times another operator is an operator.' },
      { e: '\\mathbf X|\\alpha\\rangle\\langle\\beta|\\mathbf Y', t: 'operator', why: 'Kets and bras pair up as X|α⟩ and ⟨β|Y: a ket followed by a bra, i.e. an outer product, so an operator.' },
      { e: '\\langle\\alpha|\\mathbf X|\\beta\\rangle\\,\\langle\\gamma|', t: 'bra', why: 'The matrix element ⟨α|X|β⟩ is a number; a number times the bra ⟨γ| is a bra.' },
      { e: '\\big(\\langle\\varphi|\\mathbf X|\\psi\\rangle\\big)^{*}', t: 'number', why: 'The complex conjugate of a number is a number. It equals ⟨ψ|X†|φ⟩.' },
      { e: '|\\beta\\rangle\\langle\\alpha|\\psi\\rangle + |\\gamma\\rangle', t: 'ket', why: 'The first term is the ket |β⟩ times a number; adding the ket |γ⟩ gives a ket.' },
      { e: '\\mathbf X + |\\psi\\rangle\\langle\\varphi|', t: 'operator', why: 'Both terms are operators on the same space, so their sum is an operator.' },
      { e: '\\langle\\psi|\\psi\\rangle\\,|\\chi\\rangle\\langle\\chi|', t: 'operator', why: 'A number times the outer product |χ⟩⟨χ|: an operator.' },
      { e: '\\langle\\psi|\\mathbf X^\\dagger\\mathbf X|\\psi\\rangle', t: 'number', why: 'Bra … ket: a number. It is the squared length of the ket X|ψ⟩, because the bra of X|ψ⟩ is ⟨ψ|X†.' },
      { e: '|\\varphi\\rangle\\langle\\varphi|\\psi\\rangle\\langle\\psi|', t: 'operator', why: 'It starts with a ket and ends with a bra, with the number ⟨φ|ψ⟩ in the middle: a number times |φ⟩⟨ψ|, an operator.' },
      { e: '\\langle\\varphi|\\,\\mathbf X\\,\\mathbf Y^\\dagger|\\psi\\rangle', t: 'number', why: 'It starts with a bra and ends with a ket: a number.' },
      { e: '\\mathbf X^\\dagger|\\varphi\\rangle\\langle\\psi|\\chi\\rangle', t: 'ket', why: 'X†|φ⟩ is a ket and ⟨ψ|χ⟩ is a number: a ket.' }
    ];
    var st = { order: [], pos: 0, score: 0, total: 0, streak: 0, best: 0, answered: false };
    function shuffle() {
      st.order = POOL.map(function (_, i) { return i; });
      for (var i = st.order.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var t = st.order[i]; st.order[i] = st.order[j]; st.order[j] = t; }
      st.pos = 0;
    }
    function cur() { return POOL[st.order[st.pos]]; }
    function buttons() { return Array.prototype.slice.call(opts.querySelectorAll('button')); }
    function show() {
      st.answered = false;
      tex(exprEl, cur().e, true);
      buttons().forEach(function (b) { b.classList.remove('is-right', 'is-wrong'); b.disabled = false; });
      $('dg-msg').className = 'widget-note';
      $('dg-msg').textContent = 'Expression ' + (st.pos + 1) + ' of ' + POOL.length + '. Pick an answer.';
      $('dg-why').textContent = '';
    }
    function stats() {
      $('dg-score').textContent = st.score + ' / ' + st.total;
      $('dg-streak').textContent = String(st.streak);
    }
    function answer(t) {
      if (st.answered) return;
      st.answered = true;
      var q = cur(), ok = t === q.t;
      st.total++;
      if (ok) { st.score++; st.streak++; st.best = Math.max(st.best, st.streak); } else st.streak = 0;
      buttons().forEach(function (b) {
        var bt = b.getAttribute('data-t');
        if (bt === q.t) b.classList.add('is-right');
        else if (bt === t) b.classList.add('is-wrong');
        b.disabled = true;
      });
      var m = $('dg-msg');
      m.className = 'widget-note ' + (ok ? 'op-yes' : 'op-no');
      m.textContent = (ok ? 'Right: it is ' : 'Not quite: it is ') + NAME[q.t] + '.' + (st.streak >= 3 && ok ? ' Streak ' + st.streak + '!' : '');
      $('dg-why').textContent = q.why;
      stats();
    }
    function next() {
      st.pos++;
      if (st.pos >= POOL.length) {
        var done = 'You went through all ' + POOL.length + ' expressions: ' + st.score + ' / ' + st.total + ' right, best streak ' + st.best + '. Here they come again in a new order.';
        shuffle();
        show();
        $('dg-msg').textContent = done;
        return;
      }
      show();
    }
    opts.addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b || b.disabled) return;
      answer(b.getAttribute('data-t'));
    });
    nextB.addEventListener('click', next);
    resetB.addEventListener('click', function () { st.score = 0; st.total = 0; st.streak = 0; st.best = 0; shuffle(); stats(); show(); });
    shuffle();
    stats();
    show();
    QW.diracGrammar = { state: st, pool: POOL, current: cur };
  })();
})();
