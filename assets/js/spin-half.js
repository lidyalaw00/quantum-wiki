/* ==========================================================
   Quantum Wiki — Chapter 1.7 "Spin ½ operators"
   Widgets:
     1. sh-lad-…    spin ladder playground (apply S±, Sx, Sy, Sz to a ket)
     2. sh-xsteps…  step-by-step reveal of the |Sx;±> derivation
     3. sh-sg-…     sequential Stern–Gerlach bench (random counts vs Born's rule)
     4. sh-ph-…     phase detective (δx, δy, overall phase α0)
     5. sh-dir-…    spin-direction explorer (S·n, eigenkets, probabilities)
     6. sh-eps-…    Levi-Civita picker
     7. sh-cm-…     commutator / anticommutator calculator
   All matrices use ħ = 1 internally; powers of ħ are tracked separately.
   ========================================================== */
(function () {
  'use strict';

  var QW = window.QW || {};
  var $ = function (id) { return document.getElementById(id); };
  var EPS = 1e-9;

  function tex(el, src, display) {
    if (!el) return;
    if (QW.tex) QW.tex(el, src, display);
    else el.textContent = src;
  }
  function col(name) { return QW.color ? QW.color(name) : '#888'; }
  // Redraw custom canvases when the light/dark theme changes (button or system setting).
  function onTheme(fn) {
    if (window.MutationObserver) new MutationObserver(fn).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    if (window.matchMedia) {
      var mq = window.matchMedia('(prefers-color-scheme: dark)');
      if (mq.addEventListener) mq.addEventListener('change', fn); else if (mq.addListener) mq.addListener(fn);
    }
  }

  /* ---------------- complex numbers and 2×2 matrices ---------------- */
  function C(re, im) { return { re: re, im: im || 0 }; }
  function add(a, b) { return C(a.re + b.re, a.im + b.im); }
  function sub(a, b) { return C(a.re - b.re, a.im - b.im); }
  function mul(a, b) { return C(a.re * b.re - a.im * b.im, a.re * b.im + a.im * b.re); }
  function scl(a, s) { return C(a.re * s, a.im * s); }
  function conj(a) { return C(a.re, -a.im); }
  function cabs(a) { return Math.hypot(a.re, a.im); }
  function isZero(a) { return cabs(a) < EPS; }
  var I = C(0, 1);

  function M(a, b, c, d) { return [[a, b], [c, d]]; }
  function mmul(A, B) {
    return M(add(mul(A[0][0], B[0][0]), mul(A[0][1], B[1][0])), add(mul(A[0][0], B[0][1]), mul(A[0][1], B[1][1])),
             add(mul(A[1][0], B[0][0]), mul(A[1][1], B[1][0])), add(mul(A[1][0], B[0][1]), mul(A[1][1], B[1][1])));
  }
  function mop(A, B, f) { return M(f(A[0][0], B[0][0]), f(A[0][1], B[0][1]), f(A[1][0], B[1][0]), f(A[1][1], B[1][1])); }
  function mvec(A, v) { return [add(mul(A[0][0], v[0]), mul(A[0][1], v[1])), add(mul(A[1][0], v[0]), mul(A[1][1], v[1]))]; }
  function mIsZero(A) { return isZero(A[0][0]) && isZero(A[0][1]) && isZero(A[1][0]) && isZero(A[1][1]); }

  var h = 0.5, Z = C(0), ONE = C(1);
  var OPS = {
    I:  { m: M(ONE, Z, Z, ONE), p: 0, tex: '\\mathbb I', name: 'I (identity)' },
    Sx: { m: M(Z, C(h), C(h), Z), p: 1, tex: '\\mathbf S_x', name: 'Sx' },
    Sy: { m: M(Z, C(0, -h), C(0, h), Z), p: 1, tex: '\\mathbf S_y', name: 'Sy' },
    Sz: { m: M(C(h), Z, Z, C(-h)), p: 1, tex: '\\mathbf S_z', name: 'Sz' },
    Sp: { m: M(Z, ONE, Z, Z), p: 1, tex: '\\mathbf S_+', name: 'S₊ (raising)' },
    Sm: { m: M(Z, Z, ONE, Z), p: 1, tex: '\\mathbf S_-', name: 'S₋ (lowering)' },
    S2: { m: M(C(0.75), Z, Z, C(0.75)), p: 2, tex: '\\boldsymbol S^2', name: 'S² (total spin squared)' }
  };

  /* ---------------- number formatting (LaTeX) ---------------- */
  // Exact-looking fractions, including multiples of 1/√2.
  function frac(x) {
    if (Math.abs(x) < EPS) return '0';
    var s = x < 0 ? '-' : '', a = Math.abs(x), q, p;
    var dens = [1, 2, 3, 4, 8, 16];
    for (var i = 0; i < dens.length; i++) {
      q = dens[i]; p = Math.round(a * q);
      if (p > 0 && Math.abs(p / q - a) < 1e-9) return s + (q === 1 ? String(p) : '\\tfrac{' + p + '}{' + q + '}');
    }
    var b = a * Math.SQRT2; // a = p/(q√2)
    for (i = 0; i < dens.length; i++) {
      q = dens[i]; p = Math.round(b * q);
      if (p > 0 && Math.abs(p / q - b) < 1e-9) return s + '\\tfrac{' + p + '}{' + (q === 1 ? '' : q) + '\\sqrt2}';
    }
    if (a >= 0.01) return s + (Math.round(a * 1000) / 1000).toString();
    // very small numbers (e.g. after many operators): scientific notation, never a bare "0"
    var ex = Math.floor(Math.log10(a)), mant = Math.round(a / Math.pow(10, ex) * 100) / 100;
    if (mant >= 10) { mant = Math.round(mant) / 10; ex += 1; }
    return s + mant + '\\times 10^{' + ex + '}';
  }
  // Complex number; paren=true wraps "a+bi" in brackets.
  function cnum(z, paren) {
    var re = Math.abs(z.re) < EPS ? 0 : z.re, im = Math.abs(z.im) < EPS ? 0 : z.im;
    if (im === 0) return frac(re);
    var ims = frac(Math.abs(im));
    // put the i inside a fraction: \tfrac{1}{2} i -> \tfrac{i}{2}
    var imPart = ims === '1' ? 'i' : (/^\\tfrac\{\d+\}/.test(ims) ? ims.replace(/^\\tfrac\{(\d+)\}/, function (m, q) { return '\\tfrac{' + (q === '1' ? '' : q) + 'i}'; }) : ims + 'i');
    if (re === 0) return (im < 0 ? '-' : '') + imPart;
    var s = frac(re) + (im < 0 ? ' - ' : ' + ') + imPart;
    return paren ? '(' + s + ')' : s;
  }
  function hpow(p) { return p === 0 ? '' : (p === 1 ? '\\hbar' : '\\hbar^{' + p + '}'); }
  // A linear combination: list of [coef, texOfThing]; thing '' means a pure number.
  function combo(terms) {
    var out = '';
    terms.forEach(function (t) {
      var c = t[0], thing = t[1];
      if (isZero(c)) return;
      var s;
      if (thing && Math.abs(c.re - 1) < EPS && Math.abs(c.im) < EPS) s = thing;
      else if (thing && Math.abs(c.re + 1) < EPS && Math.abs(c.im) < EPS) s = '-' + thing;
      else s = cnum(c, !!thing) + (thing ? '\\,' + thing : '');
      if (!out) out = s;
      else if (s.charAt(0) === '-') out += ' - ' + s.slice(1);
      else out += ' + ' + s;
    });
    return out || '0';
  }
  function matTex(A, p) {
    return hpow(p) + '\\begin{pmatrix} ' + cnum(A[0][0]) + ' & ' + cnum(A[0][1]) + ' \\\\ ' + cnum(A[1][0]) + ' & ' + cnum(A[1][1]) + ' \\end{pmatrix}';
  }
  function dec(x, d) { return QW.fmt ? QW.fmt(x, d == null ? 3 : d) : x.toFixed(d == null ? 3 : d); }
  function cdec(z, d) {
    var cut = 0.5 * Math.pow(10, -(d == null ? 3 : d));
    var re = Math.abs(z.re) < cut ? 0 : z.re, im = Math.abs(z.im) < cut ? 0 : z.im;
    if (im === 0) return dec(re, d);
    if (re === 0) return dec(im, d) + 'i';
    return dec(re, d) + (im < 0 ? ' - ' : ' + ') + dec(Math.abs(im), d) + 'i';
  }

  /* Write a matrix (ħ = 1 numbers, true power p of ħ) back in terms of I, S_x, S_y, S_z or S_± */
  function recognise(A, p) {
    var c0 = scl(add(A[0][0], A[1][1]), 0.5);
    var cx = scl(add(A[0][1], A[1][0]), 0.5);
    var cy = mul(I, scl(sub(A[0][1], A[1][0]), 0.5));
    var cz = scl(sub(A[0][0], A[1][1]), 0.5);
    // A = c0 I + Σ c_k σ_k = c0 ħ^p I + Σ 2c_k ħ^(p−1) S_k
    var Cx = scl(cx, 2), Cy = scl(cy, 2), Cz = scl(cz, 2);
    var hp = hpow(p), hs = hpow(Math.max(p - 1, 0));
    var idT = (hp ? hp + '\\,' : '') + '\\mathbb I';
    var xyz = combo([[c0, idT], [Cx, hs + '\\mathbf S_x'], [Cy, hs + '\\mathbf S_y'], [Cz, hs + '\\mathbf S_z']]);
    // ladder form: Cx Sx + Cy Sy = a+ S+ + a- S-
    var ap = scl(sub(Cx, mul(I, Cy)), 0.5), am = scl(add(Cx, mul(I, Cy)), 0.5);
    var nXY = (isZero(Cx) ? 0 : 1) + (isZero(Cy) ? 0 : 1);
    var nPM = (isZero(ap) ? 0 : 1) + (isZero(am) ? 0 : 1);
    if (nPM < nXY) return combo([[c0, idT], [ap, hs + '\\mathbf S_+'], [am, hs + '\\mathbf S_-'], [Cz, hs + '\\mathbf S_z']]);
    return xyz;
  }

  /* ---------------- named kets ---------------- */
  var r2 = Math.SQRT1_2;
  var KETS = {
    '0':  { v: [C(1), C(0)], t: '|0\\rangle' },
    '1':  { v: [C(0), C(1)], t: '|1\\rangle' },
    'p':  { v: [C(r2), C(r2)], t: '|+\\rangle' },
    'm':  { v: [C(r2), C(-r2)], t: '|-\\rangle' },
    'pi': { v: [C(r2), C(0, r2)], t: '|+i\\rangle' },
    'mi': { v: [C(r2), C(0, -r2)], t: '|-i\\rangle' }
  };
  function identify(v) {
    var n = Math.hypot(cabs(v[0]), cabs(v[1]));
    if (n < EPS) return null;
    for (var k in KETS) {
      var w = KETS[k].v;
      var ip = add(mul(conj(w[0]), v[0]), mul(conj(w[1]), v[1]));
      if (Math.abs(cabs(ip) / n - 1) < 1e-9) return { key: k, factor: ip };
    }
    return null;
  }

  /* ================= 1. Spin ladder playground ================= */
  (function () {
    var startSeg = $('sh-lad-start'); if (!startSeg) return;
    var start = '0', v = KETS['0'].v.slice(), n = 0, hist = [];

    function render() {
      var lhs = hist.slice().reverse().map(function (k) { return OPS[k].tex; });
      if (lhs.length > 8) lhs = ['\\cdots'].concat(lhs.slice(lhs.length - 8));
      var ketT = KETS[start].t;
      var right;
      var nullKet = isZero(v[0]) && isZero(v[1]);
      if (nullKet) right = '0';
      else {
        var inner = combo([[v[0], '|0\\rangle'], [v[1], '|1\\rangle']]);
        var single = (isZero(v[0]) || isZero(v[1]));
        if (!n) right = inner;
        // one term: number first, then the power of ħ, then the ket (e.g. −½ ħ|1⟩)
        else if (single) right = isZero(v[1]) ? combo([[v[0], hpow(n) + '|0\\rangle']]) : combo([[v[1], hpow(n) + '|1\\rangle']]);
        else right = hpow(n) + '\\big(' + inner + '\\big)';
      }
      tex($('sh-lad-expr'), lhs.join('') + ketT + ' = ' + right, true);
      tex($('sh-lad-col'), nullKet ? '\\begin{pmatrix} 0 \\\\ 0 \\end{pmatrix}' : '\\doteq ' + hpow(n) + '\\begin{pmatrix} ' + cnum(v[0]) + ' \\\\ ' + cnum(v[1]) + ' \\end{pmatrix}', true);
      var msg = $('sh-lad-msg');
      msg.classList.remove('bad');
      if (nullKet) {
        msg.textContent = 'This is the null ket 0. It is not a physical state: it cannot be normalised. Press Reset or pick a new start.';
        msg.classList.add('bad');
      } else if (!hist.length) {
        msg.textContent = 'Pick an operator to apply.';
      } else {
        var id = identify(v);
        var opName = hist[hist.length - 1];
        if (id) {
          var same = id.key === start && hist.length === 1;
          msg.textContent = 'Apart from a number in front, this is the state ' + KETS[id.key].t.replace(/\\rangle/g, '⟩').replace(/\\/g, '').replace('-', '−') + '.' +
            (same ? ' The start ket is an eigenket of ' + OPS[opName].name + ': the operator only multiplied it by a number.' : '');
        } else {
          msg.textContent = 'Once normalised, this is a new spin state (not one of the six named ones).';
        }
      }
    }
    function setStart(k) {
      start = k; v = KETS[k].v.slice(); n = 0; hist = [];
      Array.prototype.forEach.call(startSeg.querySelectorAll('button'), function (b) {
        b.setAttribute('aria-pressed', b.getAttribute('data-k') === k ? 'true' : 'false');
      });
      render();
    }
    startSeg.addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (b) setStart(b.getAttribute('data-k'));
    });
    $('sh-lad-ops').addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b) return;
      if (isZero(v[0]) && isZero(v[1])) return render();
      var k = b.getAttribute('data-op');
      v = mvec(OPS[k].m, v); n += 1; hist.push(k);
      render();
    });
    $('sh-lad-reset').addEventListener('click', function () { setStart(start); });
    render();
  })();

  /* ================= 2. Step reveal for the |Sx;±> derivation ================= */
  (function () {
    var list = $('sh-xsteps'), ctrl = $('sh-xsteps-ctrl'); if (!list || !ctrl) return;
    var items = list.querySelectorAll('li'), shown = items.length;
    ctrl.hidden = false;
    function apply() {
      Array.prototype.forEach.call(items, function (li, i) { li.classList.toggle('sh-hidden', i >= shown); });
      $('sh-xsteps-next').disabled = shown >= items.length;
      $('sh-xsteps-next').textContent = shown >= items.length ? 'All steps shown' : 'Show step ' + (shown + 1) + ' of ' + items.length;
    }
    $('sh-xsteps-next').addEventListener('click', function () { shown = Math.min(items.length, shown + 1); apply(); });
    $('sh-xsteps-all').addEventListener('click', function () { shown = items.length; apply(); });
    $('sh-xsteps-restart').addEventListener('click', function () { shown = 1; apply(); });
    apply();
  })();

  /* ================= 3. Sequential SG bench ================= */
  (function () {
    var pre = $('sh-sg-pre'); if (!pre) return;
    var mid = $('sh-sg-mid'), keep = $('sh-sg-keep'), last = $('sh-sg-last');
    var tot = { n: 0, reach: 0, up: 0, down: 0 };
    var HAT = { x: 'x̂', y: 'ŷ', z: 'ẑ' };
    var AX = { x: [1, 0, 0], y: [0, 1, 0], z: [0, 0, 1] };
    function dot(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }
    function binom(N, p) { var k = 0; for (var i = 0; i < N; i++) if (Math.random() < p) k++; return k; }
    function theory() {
      var s = +keep.value;
      var pMid = 0.5 * (1 + s * dot(AX.z, AX[mid.value]));   // S_z+ → second magnet keeps s
      var pUp = 0.5 * (1 + s * dot(AX[mid.value], AX[last.value]));  // state s·â → "+" along last
      return { pMid: pMid, pUp: pUp };
    }
    function render() {
      var s = +keep.value > 0 ? '+' : '−';
      $('sh-sg-chain').innerHTML = '<span>Oven</span><span class="arrow">→</span><span>SG ẑ (keep +)</span><span class="arrow">→</span><span>SG ' +
        HAT[mid.value] + ' (keep ' + s + ')</span><span class="arrow">→</span><span>SG ' + HAT[last.value] + '</span>';
      $('sh-sg-l1').textContent = 'S' + last.value + ' +';
      $('sh-sg-l2').textContent = 'S' + last.value + ' −';
      var th = theory();
      $('sh-sg-th').textContent = th.pMid === 0 ? '–' : dec(th.pUp, 2);
      $('sh-sg-n').textContent = tot.n;
      $('sh-sg-reach').textContent = tot.reach;
      var r = tot.reach || 1;
      $('sh-sg-b1').style.width = (100 * tot.up / r) + '%';
      $('sh-sg-b2').style.width = (100 * tot.down / r) + '%';
      $('sh-sg-o1').textContent = tot.reach ? tot.up : '–';
      $('sh-sg-o2').textContent = tot.reach ? tot.down : '–';
      var msg = $('sh-sg-msg');
      if (!tot.reach) msg.textContent = th.pMid === 0 ? 'No atom can pass the 2nd magnet: an S_z+ atom never comes out of SG ẑ in the − beam.' : 'Press “Fire” to send atoms through.';
      else msg.textContent = 'Measured fraction “+”: ' + dec(tot.up / tot.reach, 3) + '   (Born’s rule: ' + dec(th.pUp, 2) + ').';
    }
    function clear() { tot = { n: 0, reach: 0, up: 0, down: 0 }; render(); }
    function setPre(p) {
      mid.value = p.charAt(1); last.value = p.charAt(2); keep.value = '1';
      Array.prototype.forEach.call(pre.querySelectorAll('button'), function (b) {
        b.setAttribute('aria-pressed', b.getAttribute('data-p') === p ? 'true' : 'false');
      });
      clear();
    }
    function custom() {
      var p = 'z' + mid.value + last.value;
      Array.prototype.forEach.call(pre.querySelectorAll('button'), function (b) {
        b.setAttribute('aria-pressed', (b.getAttribute('data-p') === p && keep.value === '1') ? 'true' : 'false');
      });
      clear();
    }
    pre.addEventListener('click', function (e) { var b = e.target.closest('button'); if (b) setPre(b.getAttribute('data-p')); });
    [mid, keep, last].forEach(function (el) { el.addEventListener('change', custom); });
    $('sh-sg-fire').addEventListener('click', function () {
      var th = theory();
      var N = 1000;
      var afterZ = binom(N, 0.5);
      var reach = binom(afterZ, th.pMid);
      var up = binom(reach, th.pUp);
      tot.n += N; tot.reach += reach; tot.up += up; tot.down += reach - up;
      render();
    });
    $('sh-sg-clear').addEventListener('click', clear);
    render();
  })();

  /* ================= 4. Phase detective ================= */
  (function () {
    var sdx = $('sh-ph-dx'); if (!sdx) return;
    var sdy = $('sh-ph-dy'), sa0 = $('sh-ph-a0'), cv = $('sh-ph-canvas');
    var D = Math.PI / 180;
    function wrap(d) { d = ((d % 360) + 360) % 360; return d > 180 ? d - 360 : d; }
    function drawPhasors(dx, dy, a0) {
      if (!cv) return;
      var w = cv.clientWidth, hgt = cv.clientHeight; if (!w || !hgt) return;
      var dpr = window.devicePixelRatio || 1;
      cv.width = Math.round(w * dpr); cv.height = Math.round(hgt * dpr);
      var g = cv.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, w, hgt);
      var R = Math.min(w / 4 - 14, hgt / 2 - 24);
      var sets = [
        { x: w / 4, lab: '|Sx;+⟩', c1: dx },
        { x: 3 * w / 4, lab: '|Sy;+⟩', c1: dy }
      ];
      sets.forEach(function (s) {
        var cx = s.x, cy = hgt / 2 + 6;
        g.strokeStyle = col('line'); g.lineWidth = 1;
        g.beginPath(); g.arc(cx, cy, R, 0, 2 * Math.PI); g.stroke();
        g.beginPath(); g.moveTo(cx - R - 4, cy); g.lineTo(cx + R + 4, cy); g.moveTo(cx, cy - R - 4); g.lineTo(cx, cy + R + 4); g.stroke();
        g.fillStyle = col('muted'); g.font = '12px system-ui, sans-serif'; g.textAlign = 'center';
        g.fillText(s.lab, cx, 14);
        g.fillText('Re', cx + R + 2, cy + 13); g.fillText('Im', cx + 11, cy - R - 2);
        var arrows = [[a0, col('accent2')], [a0 + s.c1, col('accent')]];
        arrows.forEach(function (a, i) {
          var ang = a[0] * D, len = R * (i === 0 ? 0.98 : 0.9);
          var ex = cx + len * Math.cos(ang), ey = cy - len * Math.sin(ang);
          g.strokeStyle = a[1]; g.fillStyle = a[1]; g.lineWidth = 2.6;
          g.beginPath(); g.moveTo(cx, cy); g.lineTo(ex, ey); g.stroke();
          var hx = Math.cos(ang), hy = -Math.sin(ang);
          g.beginPath(); g.moveTo(ex + 4 * hx, ey + 4 * hy);
          g.lineTo(ex - 7 * hx - 4 * hy, ey - 7 * hy + 4 * hx); g.lineTo(ex - 7 * hx + 4 * hy, ey - 7 * hy - 4 * hx); g.closePath(); g.fill();
        });
      });
    }
    function update() {
      var dx = +sdx.value, dy = +sdy.value, a0 = +sa0.value;
      function deg(a) { return (a < 0 ? '−' + (-a) : a) + '°'; }
      $('sh-ph-dx-o').textContent = deg(dx); $('sh-ph-dy-o').textContent = deg(dy); $('sh-ph-a0-o').textContent = deg(a0);
      // probabilities computed from the kets (overall phase included, so it visibly cancels)
      function ket(d) { return [cpol(a0, 0), cpol(a0, d)]; }
      function cpol(a, d) { var t = (a + d) * D; return C(r2 * Math.cos(t), r2 * Math.sin(t)); }
      function ip(u, w) { return add(mul(conj(u[0]), w[0]), mul(conj(u[1]), w[1])); }
      var xp = ket(dx), yp = ket(dy);
      var ym = [yp[0], scl(yp[1], -1)];
      var z0 = [C(1), C(0)];
      var p = [Math.pow(cabs(ip(z0, xp)), 2), Math.pow(cabs(ip(z0, yp)), 2), Math.pow(cabs(ip(yp, xp)), 2), Math.pow(cabs(ip(ym, xp)), 2)];
      for (var i = 0; i < 4; i++) {
        $('sh-ph-b' + (i + 1)).style.width = (100 * p[i]) + '%';
        $('sh-ph-p' + (i + 1)).textContent = dec(p[i], 3);
      }
      var diff = wrap(dx - dy);
      $('sh-ph-diff').textContent = (diff > 0 ? '+' : diff < 0 ? '−' : '') + Math.abs(diff) + '°';
      var ok = Math.abs(p[2] - 0.5) < 0.01;
      var okEl = $('sh-ph-ok');
      okEl.textContent = ok ? 'Yes ✓' : 'No ✗';
      okEl.style.color = ok ? col('good') : col('bad');
      var msg = $('sh-ph-msg');
      if (ok) msg.textContent = 'All four predictions are ½, as measured. This needs δx − δy = ±90°' + (Math.abs(Math.abs(diff) - 90) > 0.5 ? ' (within a degree).' : '.');
      else msg.textContent = 'The first two rows are ½ for any phases, so SG ẑ cannot see them. The x → y experiment can: it predicts ' + dec(p[2], 3) + ' instead of ½.';
      drawPhasors(dx, dy, a0);
    }
    [sdx, sdy, sa0].forEach(function (s) { s.addEventListener('input', update); });
    $('sh-ph-right').addEventListener('click', function () { sdx.value = 0; sdy.value = 90; update(); });
    $('sh-ph-left').addEventListener('click', function () { sdx.value = 0; sdy.value = -90; update(); });
    if (window.ResizeObserver && cv) new ResizeObserver(update).observe(cv);
    onTheme(update);
    update();
  })();

  /* ================= 5. Spin-direction explorer ================= */
  (function () {
    var sth = $('sh-dir-th'); if (!sth) return;
    var sph = $('sh-dir-ph'), cv = $('sh-dir-canvas'), pre = $('sh-dir-pre');
    var D = Math.PI / 180;
    function proj(v, cx, cy, R) {
      // right-handed oblique view: x toward viewer (lower-left), y right, z up
      return [cx + R * (v[1] - 0.5 * v[0]), cy - R * (v[2] - 0.38 * v[0])];
    }
    function arrow(g, a, b, color, w) {
      g.strokeStyle = color; g.fillStyle = color; g.lineWidth = w;
      g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.stroke();
      var dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy) || 1; dx /= L; dy /= L;
      g.beginPath(); g.moveTo(b[0] + 3 * dx, b[1] + 3 * dy);
      g.lineTo(b[0] - 8 * dx - 4 * dy, b[1] - 8 * dy + 4 * dx); g.lineTo(b[0] - 8 * dx + 4 * dy, b[1] - 8 * dy - 4 * dx); g.closePath(); g.fill();
    }
    function draw(n) {
      var w = cv.clientWidth, hgt = cv.clientHeight; if (!w || !hgt) return;
      var dpr = window.devicePixelRatio || 1;
      cv.width = Math.round(w * dpr); cv.height = Math.round(hgt * dpr);
      var g = cv.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, w, hgt);
      var R = Math.min(w * 0.36, hgt * 0.4), cx = w / 2, cy = hgt / 2 + 4;
      var O = [cx, cy];
      // sphere outline and equator
      g.strokeStyle = col('line'); g.lineWidth = 1;
      g.beginPath(); g.arc(cx, cy, R * 1.0, 0, 2 * Math.PI); g.stroke();
      g.beginPath();
      for (var k = 0; k <= 72; k++) {
        var t = k * 5 * D, p = proj([Math.cos(t), Math.sin(t), 0], cx, cy, R);
        if (k === 0) g.moveTo(p[0], p[1]); else g.lineTo(p[0], p[1]);
      }
      g.stroke();
      var labs = [['x', [1.25, 0, 0]], ['y', [0, 1.25, 0]], ['z', [0, 0, 1.25]]];
      labs.forEach(function (l) {
        var e = proj(l[1], cx, cy, R);
        g.setLineDash([]); arrow(g, O, e, col('muted'), 1.3);
        g.fillStyle = col('ink'); g.font = 'italic 14px system-ui, sans-serif'; g.textAlign = 'center';
        g.fillText(l[0], e[0] + (l[0] === 'x' ? -8 : 10), e[1] + (l[0] === 'z' ? -4 : 14));
      });
      // projection of n onto the equator plane
      var tip = proj(n, cx, cy, R), foot = proj([n[0], n[1], 0], cx, cy, R);
      g.setLineDash([4, 4]); g.strokeStyle = col('muted'); g.lineWidth = 1;
      g.beginPath(); g.moveTo(cx, cy); g.lineTo(foot[0], foot[1]); g.lineTo(tip[0], tip[1]); g.stroke();
      g.setLineDash([]);
      arrow(g, O, tip, col('accent'), 3);
      g.fillStyle = col('accent'); g.font = 'bold 14px system-ui, sans-serif';
      g.fillText('n̂', tip[0] + 12, tip[1] - 6);
    }
    function update() {
      var th = +sth.value, ph = +sph.value;
      $('sh-dir-th-o').textContent = th + '°'; $('sh-dir-ph-o').textContent = ph + '°';
      var t = th * D, f = ph * D;
      var n = [Math.sin(t) * Math.cos(f), Math.sin(t) * Math.sin(f), Math.cos(t)];
      // matrix in units of ħ/2: n·σ
      var A = M(C(n[2]), C(n[0], -n[1]), C(n[0], n[1]), C(-n[2]));
      tex($('sh-dir-mat'), '\\begin{gathered} \\hat n = (' + dec(n[0], 2) + ',\\ ' + dec(n[1], 2) + ',\\ ' + dec(n[2], 2) + ') \\\\ \\mathbf S\\cdot\\hat n \\doteq \\\\ \\tfrac{\\hbar}{2}\\begin{pmatrix} ' +
        cdec(A[0][0], 2) + ' & ' + cdec(A[0][1], 2) + ' \\\\ ' + cdec(A[1][0], 2) + ' & ' + cdec(A[1][1], 2) + ' \\end{pmatrix} \\end{gathered}', true);
      var up = [C(Math.cos(t / 2)), C(Math.sin(t / 2) * Math.cos(f), Math.sin(t / 2) * Math.sin(f))];
      var dn = [C(Math.sin(t / 2)), C(-Math.cos(t / 2) * Math.cos(f), -Math.cos(t / 2) * Math.sin(f))];
      tex($('sh-dir-kets'), '\\begin{aligned} +\\tfrac{\\hbar}{2}:\\ \\ |\\hat n;+\\rangle &\\doteq \\begin{pmatrix} ' + cdec(up[0]) + ' \\\\ ' + cdec(up[1]) + ' \\end{pmatrix} \\\\ -\\tfrac{\\hbar}{2}:\\ \\ |\\hat n;-\\rangle &\\doteq \\begin{pmatrix} ' + cdec(dn[0]) + ' \\\\ ' + cdec(dn[1]) + ' \\end{pmatrix} \\end{aligned}', true);
      // numerical check of the eigen-equation
      var Av = mvec(A, up), res = Math.hypot(cabs(sub(Av[0], up[0])), cabs(sub(Av[1], up[1])));
      var Aw = mvec(A, dn), res2 = Math.hypot(cabs(add(Aw[0], dn[0])), cabs(add(Aw[1], dn[1])));
      var pz = Math.pow(Math.cos(t / 2), 2), px = 0.5 * (1 + n[0]), py = 0.5 * (1 + n[1]);
      [['z', pz], ['x', px], ['y', py]].forEach(function (q) {
        $('sh-dir-b' + q[0]).style.width = (100 * q[1]) + '%';
        $('sh-dir-p' + q[0]).textContent = dec(q[1], 3);
      });
      var msg = (res < 1e-9 && res2 < 1e-9) ? 'Check: (S·n̂)|n̂;±⟩ = ±(ħ/2)|n̂;±⟩ holds for these numbers. ' : 'Eigen-equation check failed! ';
      if (th === 0) msg += 'n̂ = +z: |n̂;+⟩ = |0⟩, an S_z eigenket.';
      else if (th === 180) msg += 'n̂ = −z: |n̂;+⟩ is |1⟩ (φ only changes an overall phase).';
      else if (th === 90 && ph === 0) msg += 'n̂ = +x: |n̂;+⟩ = |+⟩, and S_z gives + half the time.';
      else if (th === 90 && ph === 90) msg += 'n̂ = +y: |n̂;+⟩ = |+i⟩. Note the i: that is δy = +90°.';
      else msg += 'Chance of + along any axis m̂ is ½(1 + n̂·m̂).';
      $('sh-dir-msg').textContent = msg;
      Array.prototype.forEach.call(pre.querySelectorAll('button'), function (b) {
        b.setAttribute('aria-pressed', (+b.getAttribute('data-t') === th && +b.getAttribute('data-p') === ph) ? 'true' : 'false');
      });
      draw(n);
    }
    sth.addEventListener('input', update); sph.addEventListener('input', update);
    pre.addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b) return;
      sth.value = b.getAttribute('data-t'); sph.value = b.getAttribute('data-p'); update();
    });
    if (window.ResizeObserver) new ResizeObserver(update).observe(cv);
    onTheme(update);
    update();
  })();

  /* ================= 6. Levi-Civita picker ================= */
  (function () {
    var gj = $('sh-eps-j'); if (!gj) return;
    var gk = $('sh-eps-k'), gl = $('sh-eps-l');
    var sel = { j: 'x', k: 'y', l: 'z' };
    function eps(a, b, c) {
      if (a === b || b === c || a === c) return 0;
      var s = a + b + c;
      return (s === 'xyz' || s === 'yzx' || s === 'zxy') ? 1 : -1;
    }
    function swaps(a, b, c) {
      // fewest swaps of two indices that turn xyz into a,b,c:
      // 0 for xyz, 2 for the other cyclic orders, 1 for the anticyclic ones
      var s = a + b + c;
      if (s === 'xyz') return 0;
      return (s === 'yzx' || s === 'zxy') ? 2 : 1;
    }
    function render() {
      var e = eps(sel.j, sel.k, sel.l);
      tex($('sh-eps-val'), '\\epsilon_{' + sel.j + sel.k + sel.l + '} = ' + (e > 0 ? '+1' : e < 0 ? '-1' : '0'), true);
      var why;
      if (e === 0) why = 'An index repeats, so the symbol is 0.' + (sel.j !== sel.k ? ' (The commutator below needs only j and k: in the sum, only the one ℓ different from both survives.)' : '');
      else {
        var n = swaps(sel.j, sel.k, sel.l);
        why = 'Reaching ' + sel.j + sel.k + sel.l + ' from xyz takes ' + n + ' swap' + (n === 1 ? '' : 's') + ' (' + (n % 2 ? 'odd' : 'even') + '): ' +
          (e > 0 ? 'cyclic order, with the arrows on the wheel.' : 'anticyclic order, against the arrows.');
      }
      $('sh-eps-why').textContent = why;
      var j = sel.j, k = sel.k, c;
      if (j === k) c = '[\\mathbf S_' + j + ',\\mathbf S_' + k + '] = 0';
      else {
        var l = 'xyz'.replace(j, '').replace(k, '');
        var s = eps(j, k, l);
        c = '[\\mathbf S_' + j + ',\\mathbf S_' + k + '] = \\sum_\\ell i\\hbar\\,\\epsilon_{' + j + k + '\\ell}\\mathbf S_\\ell = ' + (s < 0 ? '-' : '') + 'i\\hbar\\,\\mathbf S_' + l;
      }
      tex($('sh-eps-comm'), c, true);
    }
    [['j', gj], ['k', gk], ['l', gl]].forEach(function (pair) {
      pair[1].addEventListener('click', function (e) {
        var b = e.target.closest('button'); if (!b) return;
        sel[pair[0]] = b.getAttribute('data-v');
        Array.prototype.forEach.call(pair[1].querySelectorAll('button'), function (x) { x.setAttribute('aria-pressed', x === b ? 'true' : 'false'); });
        render();
      });
    });
    render();
  })();

  /* ================= 7. Commutator calculator ================= */
  (function () {
    var sa = $('sh-cm-a'); if (!sa) return;
    var sb = $('sh-cm-b');
    var keys = ['Sx', 'Sy', 'Sz', 'Sp', 'Sm', 'S2', 'I'];
    keys.forEach(function (k) {
      [sa, sb].forEach(function (s) { var o = document.createElement('option'); o.value = k; o.textContent = OPS[k].name; s.appendChild(o); });
    });
    sa.value = 'Sx'; sb.value = 'Sy';
    function render() {
      var A = OPS[sa.value], B = OPS[sb.value], p = A.p + B.p;
      var AB = mmul(A.m, B.m), BA = mmul(B.m, A.m);
      var Cm = mop(AB, BA, sub), Am = mop(AB, BA, add);
      tex($('sh-cm-ab'), A.tex + B.tex + ' \\doteq ' + matTex(AB, p) + ' = ' + recognise(AB, p), true);
      tex($('sh-cm-ba'), B.tex + A.tex + ' \\doteq ' + matTex(BA, p) + ' = ' + recognise(BA, p), true);
      tex($('sh-cm-c'), '[' + A.tex + ',' + B.tex + '] \\doteq ' + matTex(Cm, p) + ' = ' + recognise(Cm, p), true);
      tex($('sh-cm-a2'), '\\{' + A.tex + ',' + B.tex + '\\} \\doteq ' + matTex(Am, p) + ' = ' + recognise(Am, p), true);
      var commute = mIsZero(Cm);
      var badge = $('sh-cm-badge');
      badge.textContent = commute ? 'They commute' : 'They do not commute';
      badge.className = 'sh-badge ' + (commute ? 'ok' : 'no');
      var herm = function (k) { return k !== 'Sp' && k !== 'Sm'; };
      var msg;
      if (!herm(sa.value) || !herm(sb.value)) msg = 'S₊ and S₋ are not Hermitian, so they are not observables; we only ask whether the order matters.';
      else if (commute) msg = 'Compatible observables: the order does not matter.';
      else msg = 'Incompatible observables: measuring one disturbs the other (see Chapter 1.8).';
      if (sa.value === sb.value && OPS[sa.value].p === 1 && herm(sa.value)) msg += ' The anticommutator is 2' + OPS[sa.value].name + '² = ½ħ² I.';
      $('sh-cm-msg').textContent = msg;
    }
    sa.addEventListener('change', render); sb.addEventListener('change', render);
    $('sh-cm-swap').addEventListener('click', function () { var t = sa.value; sa.value = sb.value; sb.value = t; render(); });
    $('sh-cm-rand').addEventListener('click', function () {
      sa.value = keys[Math.floor(Math.random() * keys.length)];
      sb.value = keys[Math.floor(Math.random() * keys.length)];
      render();
    });
    render();
  })();
})();
