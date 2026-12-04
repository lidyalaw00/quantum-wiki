/* Quantum Wiki — The harmonic oscillator (Chapter 2.5)
   Widgets: energy floor (trial Gaussians), non-integer descent,
   ladder explorer, 6x6 matrix viewer, wave-function viewer.
   Units: hbar = m = omega = 1, so x is in units of x0 and E in units of hbar*omega. */
(function () {
  'use strict';

  function $(id) { return document.getElementById(id); }
  function tex(el, src, display) { if (el) QW.tex(el, src, display); }
  function col(name) { return QW.color(name); }
  function fmt(v, d) { return QW.fmt(v, d); }

  /* Redraw custom canvases on resize and theme change */
  var redrawers = [];
  function watchCanvas(canvas, draw) {
    redrawers.push(draw);
    if (window.ResizeObserver) new ResizeObserver(function () { draw(); }).observe(canvas);
  }
  function redrawAll() { redrawers.forEach(function (f) { f(); }); }
  if (window.MutationObserver) new MutationObserver(redrawAll).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  if (window.matchMedia) {
    var mq = window.matchMedia('(prefers-color-scheme: dark)');
    if (mq.addEventListener) mq.addEventListener('change', redrawAll);
  }
  function prepCanvas(c) {
    var w = c.clientWidth, h = c.clientHeight;
    if (!w || !h) return null;
    var dpr = window.devicePixelRatio || 1;
    if (c.width !== Math.round(w * dpr) || c.height !== Math.round(h * dpr)) {
      c.width = Math.round(w * dpr); c.height = Math.round(h * dpr);
    }
    var g = c.getContext('2d');
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, w, h);
    return { g: g, w: w, h: h, font: getComputedStyle(document.body).fontFamily };
  }

  /* sqrt(K) for a non-negative integer K, as simplified LaTeX: 2\sqrt3 etc. */
  function sqrtTex(K) {
    K = Math.round(K);
    if (K === 0) return '0';
    var a = 1, b = K;
    for (var f = Math.floor(Math.sqrt(K)); f >= 2; f--) {
      if (K % (f * f) === 0) { a = f; b = K / (f * f); break; }
    }
    if (b === 1) return String(a);
    return (a === 1 ? '' : String(a)) + '\\sqrt{' + b + '}';
  }
  /* A real number that is +-sqrt(integer) or a half-integer, as LaTeX */
  function numTex(v) {
    if (Math.abs(v) < 1e-9) return '0';
    var sign = v < 0 ? '-' : '';
    var a = Math.abs(v);
    var twice = a * 2;
    if (Math.abs(twice - Math.round(twice)) < 1e-9 && Math.round(twice) % 2 === 1) return sign + '\\tfrac{' + Math.round(twice) + '}{2}';
    var K = a * a;
    if (Math.abs(K - Math.round(K)) < 1e-7) return sign + sqrtTex(Math.round(K));
    return sign + fmt(a, 3);
  }

  function segGroup(id, cb) {
    var box = $(id);
    if (!box) return;
    var btns = Array.prototype.slice.call(box.querySelectorAll('button'));
    btns.forEach(function (b) {
      b.addEventListener('click', function () {
        btns.forEach(function (x) { x.setAttribute('aria-pressed', x === b ? 'true' : 'false'); });
        cb(b);
      });
    });
  }

  /* ---------- Oscillator wave functions (normalised, x in units of x0) ---------- */
  var PI14 = Math.pow(Math.PI, -0.25);
  function psiAll(nmax, z) {           // returns [psi_0(z) ... psi_nmax(z)]
    var out = new Array(nmax + 1);
    out[0] = PI14 * Math.exp(-z * z / 2);
    if (nmax >= 1) out[1] = Math.SQRT2 * z * out[0];
    for (var k = 1; k < nmax; k++) out[k + 1] = Math.sqrt(2 / (k + 1)) * z * out[k] - Math.sqrt(k / (k + 1)) * out[k - 1];
    return out;
  }
  function psi(n, z) { return psiAll(n, z)[n]; }
  function hermiteCoeffs(n) {           // coefficient arrays, c[k] multiplies z^k
    var Hm = [1], H = [1];
    if (n === 0) return H;
    H = [0, 2];
    for (var k = 1; k < n; k++) {
      var next = new Array(k + 2).fill(0);
      for (var i = 0; i < H.length; i++) next[i + 1] += 2 * H[i];
      for (var j = 0; j < Hm.length; j++) next[j] -= 2 * k * Hm[j];
      Hm = H; H = next;
    }
    return H;
  }
  function hermiteTex(n) {
    var c = hermiteCoeffs(n), parts = [];
    for (var k = c.length - 1; k >= 0; k--) {
      if (!c[k]) continue;
      var a = Math.abs(c[k]), s = c[k] < 0 ? '-' : '+';
      var mono = k === 0 ? '' : (k === 1 ? 'z' : 'z^{' + k + '}');
      var num = (a === 1 && k > 0) ? '' : String(a);
      parts.push({ s: s, t: num + mono });
    }
    var str = '';
    parts.forEach(function (p, i) {
      if (i === 0) str += (p.s === '-' ? '-' : '') + p.t;
      else str += ' ' + p.s + ' ' + p.t;
    });
    return 'H_{' + n + '}(z) = ' + str;
  }

  /* ======================================================
     1. Energy floor: trial Gaussians
     ====================================================== */
  (function () {
    var cv = $('ho-floor-plot');
    if (!cv) return;
    var sIn = $('ho-floor-s'), dIn = $('ho-floor-d');
    function T(s) { return 1 / (4 * s * s); }
    function V(s, d) { return s * s / 4 + d * d / 2; }
    var p = QW.plot(cv, {
      x: [0.2, 3], y: [0, 2.5], xLabel: 'width s / x₀', yLabel: 'energy / ħω', legend: true,
      series: [], hlines: [{ y: 0.5, color: 'bad', dash: [6, 4] }]
    });
    function update() {
      var s = parseFloat(sIn.value), d = parseFloat(dIn.value);
      $('ho-floor-s-o').textContent = fmt(s, 2);
      $('ho-floor-d-o').textContent = fmt(d, 2);
      var t = T(s), v = V(s, d), h = t + v;
      p.set({
        series: [
          { f: function (x) { return T(x); }, color: 'accent2', width: 1.8, dash: [5, 4], label: '⟨T⟩' },
          { f: function (x) { return V(x, d); }, color: 'diagram', width: 1.8, dash: [2, 3], label: '⟨V⟩' },
          { f: function (x) { return T(x) + V(x, d); }, color: 'accent', width: 2.6, label: '⟨H⟩' }
        ],
        points: [{ x: s, y: h, r: 6, color: 'accent' }]
      });
      $('ho-floor-t').textContent = fmt(t, 3);
      $('ho-floor-v').textContent = fmt(v, 3);
      $('ho-floor-h').textContent = fmt(h, 3);
      var note = $('ho-floor-note');
      if (Math.abs(s - 1) < 0.005 && Math.abs(d) < 0.005) {
        note.className = 'widget-note';
        note.textContent = 'You hit the floor: ⟨H⟩ = ½ħω exactly. This Gaussian (width x₀, centred at 0) is the true ground state.';
      } else {
        note.className = 'widget-note';
        note.textContent = '⟨H⟩ is ' + fmt(h - 0.5, 3) + ' ħω above the floor ½ħω (red dashed line). No Gaussian, and no state at all, can go below it.';
      }
    }
    sIn.addEventListener('input', update);
    dIn.addEventListener('input', update);
    $('ho-floor-best').addEventListener('click', function () { sIn.value = 1; dIn.value = 0; update(); });
    update();
  })();

  /* ======================================================
     2. Descent: what if n were not an integer?
     ====================================================== */
  (function () {
    var nIn = $('ho-desc-n');
    if (!nIn) return;
    var body = $('ho-desc-table').querySelector('tbody');
    var note = $('ho-desc-note');
    var stepBtn = $('ho-desc-step'), allBtn = $('ho-desc-all');
    var n0, k, norm, done;
    function addRow(kk, eig, nsq, cls, eigText) {
      var tr = document.createElement('tr');
      if (cls) tr.className = cls;
      tr.innerHTML = '<td>' + kk + '</td><td>' + (eigText || fmt(eig, 2)) + '</td><td>' + fmt(nsq, 3) + '</td>';
      body.appendChild(tr);
      var wrap = body.parentNode.parentNode; wrap.scrollTop = wrap.scrollHeight;
    }
    function reset() {
      n0 = parseFloat(nIn.value); k = 0; norm = 1; done = false;
      $('ho-desc-n-o').textContent = fmt(n0, 2);
      body.innerHTML = '';
      addRow(0, n0, 1);
      stepBtn.disabled = false; allBtn.disabled = false;
      var isInt = Math.abs(n0 - Math.round(n0)) < 1e-9;
      note.className = 'widget-note';
      note.textContent = 'Start: |n⟩ with n = ' + fmt(n0, 2) + (isInt ? ' (a whole number).' : ' (not a whole number).') + ' Press Apply a.';
    }
    function step() {
      if (done) return;
      var factor = n0 - k;            // a acting on eigenvalue (n0-k) multiplies the squared length by (n0-k)
      k += 1;
      norm *= factor;
      if (Math.abs(norm) < 1e-9) {
        norm = 0;
        addRow(k, 0, 0, 'ok', '— (null ket)');
        note.className = 'widget-note';
        note.textContent = 'The squared length is exactly 0: a acting on |0⟩ gives the null ket, and the ladder stops cleanly. This only happens because n is a whole number.';
        done = true;
      } else if (n0 - k < -1e-9) {
        addRow(k, n0 - k, norm, 'bad');
        note.className = 'widget-note bad';
        note.textContent = 'Impossible! This ket is not zero, yet its eigenvalue ' + fmt(n0 - k, 2) + ' is negative. Every eigenvalue of N is a squared length ‖a|n⟩‖² ≥ 0 (the next step would even give a negative squared length, ' + fmt(norm * (n0 - k), 3) + '). So a non-integer n cannot exist.';
        done = true;
      } else {
        addRow(k, n0 - k, norm);
        note.className = 'widget-note';
        note.textContent = 'a lowered the eigenvalue by 1 and multiplied the squared length by ' + fmt(factor, 2) + '.';
      }
      if (done) { stepBtn.disabled = true; allBtn.disabled = true; }
    }
    nIn.addEventListener('input', reset);
    stepBtn.addEventListener('click', step);
    allBtn.addEventListener('click', function () { var guard = 0; while (!done && guard++ < 20) step(); });
    $('ho-desc-reset').addEventListener('click', reset);
    reset();
  })();

  /* ======================================================
     3. Ladder explorer
     ====================================================== */
  (function () {
    var cv = $('ho-lad-canvas');
    if (!cv) return;
    var NMAX = 15;
    var CH = {
      free: { start: 0 },
      c1: { start: 0, n: 3, K: 6, best: 3, text: 'Goal: \\sqrt6\\,|3\\rangle' },
      c2: { start: 2, n: 2, K: 9, best: 2, text: 'Goal: 3\\,|2\\rangle' },
      c3: { start: 4, n: 2, K: 12, best: 2, text: 'Goal: 2\\sqrt3\\,|2\\rangle' },
      c4: { start: 2, nul: true, best: 3 }
    };
    var mode = 'free', st;
    function reset() {
      var c = CH[mode];
      st = { n: c.start, K: 1, F: [0, 0, 0, 0, 0, 0], nul: false, moves: 0, hist: [], prev: null, start: c.start, won: false };
      var goal = $('ho-lad-goal');
      if (mode === 'free') goal.textContent = 'Free play: press the buttons and watch the coefficient build up.';
      else {
        goal.textContent = '';
        tex(goal, (c.nul ? '\\text{Goal: the null ket }0' : c.text.replace('Goal: ', '\\text{Goal: }')) + '\\quad\\text{(best: ' + c.best + ' moves)}', false);
      }
      $('ho-lad-note').textContent = '';
      render();
    }
    /* The coefficient is sqrt(K); K is a product of integers <= NMAX+1, so we
       keep it as prime exponents. This stays exact and fast however often
       the buttons are pressed (a plain number would overflow and make the
       square-root simplification loop for ages). */
    var PR = [2, 3, 5, 7, 11, 13];
    function mulK(m) {
      st.K = (st.K * m > 1e15) ? Infinity : st.K * m;
      for (var i = 0; i < PR.length; i++) while (m % PR[i] === 0) { st.F[i]++; m /= PR[i]; }
    }
    function coefTex() {
      var out = 1, inn = 1, big = false;
      for (var i = 0; i < PR.length; i++) {
        out *= Math.pow(PR[i], Math.floor(st.F[i] / 2));
        if (st.F[i] % 2) inn *= PR[i];
      }
      if (out > 1e9) {
        var ex = Math.floor(Math.log10(out)), man = out / Math.pow(10, ex);
        return fmt(man, 2) + '\\times10^{' + ex + '}' + (inn > 1 ? '\\sqrt{' + inn + '}' : '') + '\\,';
      }
      if (out === 1 && inn === 1) return '';
      return (out === 1 ? '' : String(out)) + (inn > 1 ? '\\sqrt{' + inn + '}' : '') + '\\,';
    }
    function ketTex() {
      if (st.nul) return '0 \\quad(\\text{null ket})';
      return coefTex() + '|' + st.n + '\\rangle';
    }
    function render() {
      tex($('ho-lad-ket'), ketTex(), false);
      var ops = st.hist.slice().reverse().map(function (o) { return o === 'up' ? '\\boldsymbol a^\\dagger' : (o === 'down' ? '\\boldsymbol a' : '\\boldsymbol N'); }).join('\\,');
      tex($('ho-lad-hist'), (ops ? ops + '\\,' : '') + '|' + st.start + '\\rangle = ' + (st.nul ? '0' : ketTex()), false);
      $('ho-lad-level').textContent = st.nul ? '—' : String(st.n);
      $('ho-lad-energy').textContent = st.nul ? '—' : String(st.n + 0.5);
      $('ho-lad-moves').textContent = String(st.moves);
      $('ho-lad-up').disabled = st.nul || st.won;
      $('ho-lad-down').disabled = st.nul || st.won;
      $('ho-lad-n').disabled = st.nul || st.won;
      draw();
    }
    function check() {
      var c = CH[mode];
      if (mode === 'free') return false;
      var ok = c.nul ? st.nul : (!st.nul && st.n === c.n && st.K === c.K);
      if (ok) {
        st.won = true;
        var note = $('ho-lad-note');
        note.className = 'widget-note';
        note.textContent = 'Solved in ' + st.moves + ' move' + (st.moves === 1 ? '' : 's') + (st.moves <= c.best ? ' — the best possible!' : ' (best possible: ' + c.best + '). Try again for fewer moves.');
      }
      return ok;
    }
    function apply(op) {
      if (st.nul || st.won) return;
      var note = $('ho-lad-note'); note.className = 'widget-note';
      var n = st.n;
      st.prev = n;
      if (op === 'up') {
        if (n >= NMAX) { note.textContent = 'The ladder goes on forever, but this picture stops at n = ' + NMAX + '.'; return; }
        mulK(n + 1); st.n = n + 1;
        note.textContent = 'a† on |' + n + '⟩ gives √' + (n + 1) + ' |' + (n + 1) + '⟩: up one rung, energy +ħω.';
      } else if (op === 'down') {
        if (n === 0) {
          st.nul = true; st.K = 0;
          note.className = 'widget-note bad';
          note.textContent = 'a|0⟩ = 0: the null ket. There is no rung below the ground state, and every operator applied to the null ket gives the null ket again.';
        } else {
          mulK(n); st.n = n - 1;
          note.textContent = 'a on |' + n + '⟩ gives √' + n + ' |' + (n - 1) + '⟩: down one rung, energy −ħω.';
        }
      } else {
        if (n === 0) {
          st.nul = true; st.K = 0;
          note.className = 'widget-note bad';
          note.textContent = 'N|0⟩ = 0·|0⟩ = 0: the null ket. (The ground state |0⟩ is a real state, but N gives it eigenvalue 0.)';
        } else {
          mulK(n); mulK(n);
          note.textContent = 'N|' + n + '⟩ = ' + n + '|' + n + '⟩: N does not move you, it multiplies by the number of quanta.';
        }
      }
      st.moves += 1;
      st.hist.push(op);
      check();
      render();
    }
    function draw() {
      var P = prepCanvas(cv); if (!P) return;
      var g = P.g, w = P.w, h = P.h;
      var top = Math.max(6, (st.nul ? 0 : st.n) + 1.6);
      var L = Math.sqrt(2 * top) + 0.4;
      var padL = 44, padR = 12, padT = 10, padB = 14;
      function sx(x) { return padL + (x + L) / (2 * L) * (w - padL - padR); }
      function sy(E) { return padT + (1 - E / top) * (h - padT - padB); }
      g.font = '12px ' + P.font;
      // parabola
      g.strokeStyle = col('muted'); g.lineWidth = 1.5; g.beginPath();
      for (var i = 0; i <= 120; i++) { var x = -L + 2 * L * i / 120, E = x * x / 2; if (i === 0) g.moveTo(sx(x), sy(E)); else g.lineTo(sx(x), sy(E)); }
      g.stroke();
      // E = 0 line
      g.setLineDash([4, 4]); g.strokeStyle = col('line'); g.beginPath(); g.moveTo(padL, sy(0)); g.lineTo(w - padR, sy(0)); g.stroke(); g.setLineDash([]);
      var nTop = Math.floor(top - 0.5);
      var every = nTop > 10 ? 2 : 1;
      for (var n = 0; n <= nTop; n++) {
        var En = n + 0.5, A = Math.sqrt(2 * En), y = sy(En);
        var cur = !st.nul && n === st.n;
        g.strokeStyle = cur ? col('accent') : col('line');
        g.lineWidth = cur ? 5 : 2;
        g.globalAlpha = st.nul ? 0.4 : 1;
        g.beginPath(); g.moveTo(sx(-A), y); g.lineTo(sx(A), y); g.stroke();
        g.globalAlpha = 1;
        if (cur || n % every === 0) {
          g.fillStyle = cur ? col('accent') : col('muted');
          g.textAlign = 'right'; g.textBaseline = 'middle';
          g.fillText('n=' + n, padL - 6, y);
        }
      }
      // arrow for the last move
      if (!st.nul && st.prev !== null && st.prev !== st.n) {
        var y1 = sy(st.prev + 0.5), y2 = sy(st.n + 0.5), xa = sx(0);
        g.strokeStyle = col('accent2'); g.fillStyle = col('accent2'); g.lineWidth = 2.2;
        var dir = y2 < y1 ? 1 : -1;
        g.beginPath(); g.moveTo(xa, y1); g.lineTo(xa, y2 + dir * 7); g.stroke();
        g.beginPath(); g.moveTo(xa, y2); g.lineTo(xa - 6, y2 + dir * 10); g.lineTo(xa + 6, y2 + dir * 10); g.closePath(); g.fill();
      }
      if (!st.nul) {
        g.fillStyle = col('accent'); g.textAlign = 'left'; g.textBaseline = 'bottom';
        g.fillText('E = ' + (st.n + 0.5) + ' ħω', sx(Math.sqrt(2 * (st.n + 0.5))) + 6 > w - 80 ? w - 80 : sx(Math.sqrt(2 * (st.n + 0.5))) + 6, sy(st.n + 0.5) - 2);
      } else {
        g.fillStyle = col('bad'); g.textAlign = 'center'; g.textBaseline = 'middle';
        g.font = '15px ' + P.font;
        g.fillText('null ket: no state at all', (padL + w - padR) / 2, h / 2);
      }
    }
    watchCanvas(cv, draw);
    $('ho-lad-up').addEventListener('click', function () { apply('up'); });
    $('ho-lad-down').addEventListener('click', function () { apply('down'); });
    $('ho-lad-n').addEventListener('click', function () { apply('N'); });
    $('ho-lad-reset').addEventListener('click', reset);
    $('ho-lad-mode').addEventListener('change', function () { mode = this.value; reset(); });
    reset();
  })();

  /* ======================================================
     4. Matrix viewer (6 x 6)
     ====================================================== */
  (function () {
    var grid = $('ho-mat-grid');
    if (!grid) return;
    var D = 6;
    function zeros() { var m = []; for (var i = 0; i < D; i++) { m.push(new Array(D).fill(0)); } return m; }
    function mul(A, B) { var C = zeros(); for (var i = 0; i < D; i++) for (var j = 0; j < D; j++) { var s = 0; for (var k = 0; k < D; k++) s += A[i][k] * B[k][j]; C[i][j] = s; } return C; }
    function add(A, B, sa, sb) { var C = zeros(); for (var i = 0; i < D; i++) for (var j = 0; j < D; j++) C[i][j] = sa * A[i][j] + sb * B[i][j]; return C; }
    var a = zeros(), ad = zeros(), I = zeros();
    for (var n = 1; n < D; n++) { a[n - 1][n] = Math.sqrt(n); ad[n][n - 1] = Math.sqrt(n); }
    for (var i = 0; i < D; i++) I[i][i] = 1;
    var Nm = mul(ad, a), aad = mul(a, ad);
    var X = add(a, ad, 1, 1), Pm = add(ad, a, 1, -1);
    var OPS = {
      a: { M: a, name: '\\boldsymbol a', pref: '', say: 'a' },
      ad: { M: ad, name: '\\boldsymbol a^\\dagger', pref: '', say: 'a†' },
      N: { M: Nm, name: '\\boldsymbol N', pref: '', say: 'N = a†a (computed as a product)' },
      H: { M: add(Nm, I, 1, 0.5), name: '\\boldsymbol H', pref: '\\hbar\\omega', say: 'H = ħω(N + ½)' },
      aad: { M: aad, name: '\\boldsymbol a\\boldsymbol a^\\dagger', pref: '', say: 'a a† (product of the cut-off matrices)', art: 6 },
      comm: { M: add(aad, Nm, 1, -1), name: '[\\boldsymbol a,\\boldsymbol a^\\dagger]', pref: '', say: '[a, a†] = a a† − a† a', art: 1 },
      x: { M: X, name: '\\boldsymbol x', pref: '\\sqrt{\\tfrac{\\hbar}{2m\\omega}}', say: 'x = √(ħ/2mω)(a + a†)' },
      p: { M: Pm, name: '\\boldsymbol p', pref: 'i\\sqrt{\\tfrac{m\\hbar\\omega}{2}}', say: 'p = i√(mħω/2)(a† − a)' },
      x2: { M: mul(X, X), name: '\\boldsymbol x^2', pref: '\\tfrac{\\hbar}{2m\\omega}', say: 'x² = (ħ/2mω)(a + a†)²', art: 11 },
      p2: { M: add(mul(Pm, Pm), I, -1, 0), name: '\\boldsymbol p^2', pref: '\\tfrac{m\\hbar\\omega}{2}', say: 'p² = (mħω/2)·[−(a† − a)²]', art: 11 }
    };
    var cur = 'a', sel = null;
    function prefTex(op) { return op.pref ? op.pref + '\\,' : ''; }
    function render() {
      var op = OPS[cur];
      tex($('ho-mat-pref'), op.name + ' \\doteq ' + (op.pref ? op.pref + '\\times' : '') + '\\big(\\text{matrix below}\\big)', false);
      grid.innerHTML = '';
      var corner = document.createElement('div'); corner.className = 'h'; corner.innerHTML = 'n′ \\ n'; grid.appendChild(corner);
      for (var j = 0; j < D; j++) { var hd = document.createElement('div'); hd.className = 'h'; hd.textContent = j; grid.appendChild(hd); }
      for (var r = 0; r < D; r++) {
        var rh = document.createElement('div'); rh.className = 'h'; rh.textContent = r; grid.appendChild(rh);
        for (var c = 0; c < D; c++) {
          var v = op.M[r][c];
          var b = document.createElement('button');
          b.type = 'button';
          var isArt = op.art != null && r === D - 1 && c === D - 1;
          b.className = (Math.abs(v) < 1e-9 ? 'zero' : 'nz') + (isArt ? ' art' : '') + (sel && sel[0] === r && sel[1] === c ? ' sel' : '');
          b.setAttribute('data-r', r); b.setAttribute('data-c', c);
          b.setAttribute('aria-label', 'Row ' + r + ', column ' + c);
          tex(b, numTex(v), false);
          grid.appendChild(b);
        }
      }
      var note = $('ho-mat-note');
      var msgs = {
        a: 'a has 1, √2, √3, … just above the diagonal: it moves |n⟩ one rung down.',
        ad: 'a† has the same numbers just below the diagonal: it moves |n⟩ one rung up.',
        N: 'N = a†a is diagonal with the numbers 0, 1, 2, …: each |n⟩ is an eigenket.',
        H: 'H is diagonal with ½, 3/2, 5/2, … (times ħω): equally spaced energies.',
        aad: 'a a† = N + 1 would be diag(1, 2, …, 6). The dashed last entry is 0 instead of 6: a truncation artefact.',
        comm: '[a, a†] should be the identity. The 6×6 cut-off gives diag(1, 1, 1, 1, 1, −5): the trace of a finite commutator is always 0.',
        x: 'x only connects neighbours n ↔ n±1, so it is not diagonal: energy eigenstates are not position eigenstates.',
        p: 'p is i times a real antisymmetric matrix, so it is Hermitian. Like x it only connects n ↔ n±1.',
        x2: 'x² has the diagonal 2n+1 (times ħ/2mω), giving ⟨x²⟩ = (ħ/mω)(n+½), plus entries two steps off the diagonal. The dashed corner should be 11.',
        p2: 'p² has the same diagonal 2n+1 (times mħω/2), giving ⟨p²⟩ = mħω(n+½). The dashed corner should be 11.'
      };
      note.textContent = msgs[cur];
      explain();
    }
    function explain() {
      var cell = $('ho-mat-cell'), ex = $('ho-mat-explain');
      if (!sel) { cell.textContent = ''; ex.textContent = 'Click an entry of the matrix.'; return; }
      var op = OPS[cur], r = sel[0], c = sel[1], v = op.M[r][c];
      // column c is op acting on |c>
      var terms = [];
      for (var k = 0; k < D; k++) {
        var e = op.M[k][c];
        if (Math.abs(e) < 1e-9) continue;
        var t = numTex(e);
        var coef = t === '1' ? '' : (t === '-1' ? '-' : t + '\\,');
        terms.push({ neg: coef.charAt(0) === '-', s: coef + '|' + k + '\\rangle' });
      }
      var sum = terms.length ? terms.map(function (t, i) { return (i > 0 && !t.neg ? '+ ' : '') + t.s; }).join(' ') : '0';
      var col = op.name + '|' + c + '\\rangle \\doteq ' + (op.pref ? op.pref + '\\big(' + sum + '\\big)' : sum);
      var el = '\\langle ' + r + '|' + op.name + '|' + c + '\\rangle = ' + (Math.abs(v) < 1e-9 ? '0' : prefTex(op) + numTex(v));
      tex(cell, col + ' \\quad\\Rightarrow\\quad ' + el, false);
      var art = op.art != null && r === D - 1 && c === D - 1;
      ex.className = art ? 'widget-note bad' : 'widget-note';
      ex.textContent = art
        ? 'Truncation artefact: in the true infinite matrix this entry is ' + op.art + '. The cut-off matrices have no |6⟩, so the step through |6⟩ is missing.'
        : 'Read the column: the operator acting on |' + c + '⟩ gives the combination shown, and row ' + r + ' picks the part along |' + r + '⟩' + (Math.abs(v) < 1e-9 ? ' (none here).' : '.') + ' (Here: ' + op.say + '.)';
    }
    grid.addEventListener('click', function (e) {
      var b = e.target.closest('button');
      if (!b) return;
      sel = [parseInt(b.getAttribute('data-r'), 10), parseInt(b.getAttribute('data-c'), 10)];
      render();
    });
    segGroup('ho-mat-op', function (b) { cur = b.getAttribute('data-op'); render(); });
    sel = [1, 2];
    render();
  })();

  /* ======================================================
     5. Wave-function viewer
     ====================================================== */
  (function () {
    var cv = $('ho-wf-canvas');
    if (!cv) return;
    var nIn = $('ho-wf-n');
    var mode = 'psi', N = 0, cache = null;
    function compute(n) {
      var A = Math.sqrt(2 * n + 1);
      var L = Math.max(4, A + 2.5);
      var M = 1200, zs = [], ps = [];
      for (var i = 0; i <= M; i++) { var z = -L + 2 * L * i / M; zs.push(z); ps.push(psi(n, z)); }
      // nodes: sign changes where the function is not negligibly small
      var nodes = 0, maxAbs = 0;
      for (i = 0; i <= M; i++) maxAbs = Math.max(maxAbs, Math.abs(ps[i]));
      var last = 0;
      for (i = 0; i <= M; i++) {
        if (Math.abs(ps[i]) < 1e-6 * maxAbs) continue;
        var s = ps[i] > 0 ? 1 : -1;
        if (last && s !== last) nodes++;
        last = s;
      }
      // probability outside the classical region (symmetric): 1 - 2*int_0^A |psi|^2
      var K = 4000, h = A / K, sum = 0;
      for (var k = 0; k <= K; k++) { var q = psi(n, k * h); var wgt = (k === 0 || k === K) ? 1 : (k % 2 ? 4 : 2); sum += wgt * q * q; }
      var inside = 2 * sum * h / 3;
      return { n: n, A: A, L: L, zs: zs, ps: ps, nodes: nodes, out: Math.max(0, 1 - inside), maxAbs: maxAbs };
    }
    function draw() {
      if (!cache) return;
      var P = prepCanvas(cv); if (!P) return;
      var g = P.g, w = P.w, h = P.h, c = cache, n = c.n, En = n + 0.5;
      var prob = mode === 'prob';
      // Height given to the curve: grows with n so high levels are not squashed flat
      var amp = prob ? Math.max(1.25, 0.3 * (En + 0.5)) : Math.max(0.8, 0.25 * (En + 0.5));
      var top = En + 1.12 * amp + 0.4;
      var L = c.L;
      var padL = 40, padR = 10, padT = 10, padB = 36;
      function sx(x) { return padL + (x + L) / (2 * L) * (w - padL - padR); }
      function sy(E) { return padT + (1 - E / top) * (h - padT - padB); }
      g.font = '12px ' + P.font;
      g.save(); g.beginPath(); g.rect(padL, padT, w - padL - padR, h - padT - padB); g.clip();
      // forbidden regions
      g.fillStyle = col('soft');
      g.fillRect(padL, padT, sx(-c.A) - padL, h - padT - padB);
      g.fillRect(sx(c.A), padT, w - padR - sx(c.A), h - padT - padB);
      // parabola
      g.strokeStyle = col('muted'); g.lineWidth = 1.5; g.beginPath();
      for (var i = 0; i <= 160; i++) { var x = -L + 2 * L * i / 160; if (i === 0) g.moveTo(sx(x), sy(x * x / 2)); else g.lineTo(sx(x), sy(x * x / 2)); }
      g.stroke();
      // other levels
      if ($('ho-wf-levels').checked) {
        g.strokeStyle = col('line'); g.lineWidth = 1; g.setLineDash([3, 4]);
        for (var m = 0; m + 0.5 < top; m++) {
          if (m === n) continue;
          var Am = Math.sqrt(2 * m + 1);
          g.beginPath(); g.moveTo(sx(-Am), sy(m + 0.5)); g.lineTo(sx(Am), sy(m + 0.5)); g.stroke();
        }
        g.setLineDash([]);
      }
      // baseline at E_n
      g.strokeStyle = col('muted'); g.lineWidth = 1; g.beginPath(); g.moveTo(padL, sy(En)); g.lineTo(w - padR, sy(En)); g.stroke();
      // the curve
      var peak = prob ? c.maxAbs * c.maxAbs : c.maxAbs;
      var scale = amp / peak;
      function val(k) { var p = c.ps[k]; return prob ? p * p : p; }
      g.beginPath(); g.moveTo(sx(c.zs[0]), sy(En));
      for (i = 0; i < c.zs.length; i++) g.lineTo(sx(c.zs[i]), sy(En + scale * val(i)));
      g.lineTo(sx(c.zs[c.zs.length - 1]), sy(En)); g.closePath();
      g.fillStyle = col('accent'); g.globalAlpha = 0.18; g.fill(); g.globalAlpha = 1;
      g.strokeStyle = col('accent'); g.lineWidth = 2.2; g.lineJoin = 'round'; g.beginPath();
      for (i = 0; i < c.zs.length; i++) { if (i === 0) g.moveTo(sx(c.zs[i]), sy(En + scale * val(i))); else g.lineTo(sx(c.zs[i]), sy(En + scale * val(i))); }
      g.stroke();
      // classical density, same scale as |psi|^2
      if (prob && $('ho-wf-classical').checked) {
        g.strokeStyle = col('accent2'); g.lineWidth = 2; g.setLineDash([5, 4]); g.beginPath();
        var started = false;
        for (i = 0; i <= 400; i++) {
          var z = -c.A * 0.995 + 2 * c.A * 0.995 * i / 400;
          var pc = 1 / (Math.PI * Math.sqrt(c.A * c.A - z * z));
          var yy = sy(En + scale * pc);
          if (!started) { g.moveTo(sx(z), yy); started = true; } else g.lineTo(sx(z), yy);
        }
        g.stroke(); g.setLineDash([]);
      }
      // turning points
      g.strokeStyle = col('accent2'); g.lineWidth = 1.4; g.setLineDash([4, 4]);
      [-c.A, c.A].forEach(function (z) { g.beginPath(); g.moveTo(sx(z), padT); g.lineTo(sx(z), h - padB); g.stroke(); });
      g.setLineDash([]);
      g.restore();
      // axes labels
      g.fillStyle = col('muted'); g.textAlign = 'center'; g.textBaseline = 'top';
      var step = L > 7 ? 2 : 1;
      for (var t = -Math.floor(L / step) * step; t <= L; t += step) g.fillText(String(t), sx(t), h - padB + 4);
      g.textAlign = 'right'; g.textBaseline = 'middle';
      g.fillStyle = col('accent'); g.fillText('E' + subscript(n), padL - 5, sy(En));
      g.fillStyle = col('muted'); g.textAlign = 'right'; g.textBaseline = 'bottom';
      g.fillText('x / x₀', w - padR, h - 1);
    }
    function subscript(n) { var s = '₀₁₂₃₄₅₆₇₈₉'; return String(n).split('').map(function (d) { return s[+d]; }).join(''); }
    function update(n) {
      N = n;
      nIn.value = n;
      $('ho-wf-n-o').textContent = String(n);
      cache = compute(n);
      $('ho-wf-e').textContent = String(n + 0.5);
      $('ho-wf-nodes').textContent = String(cache.nodes);
      $('ho-wf-par').textContent = n % 2 ? 'odd' : 'even';
      $('ho-wf-tp').textContent = fmt(cache.A, 3);
      $('ho-wf-unc').textContent = String(n + 0.5);
      $('ho-wf-out').textContent = fmt(100 * cache.out, 1) + '%';
      tex($('ho-wf-poly'), hermiteTex(n), false);
      draw();
    }
    nIn.addEventListener('input', function () { $('ho-wf-note').textContent = ''; update(parseInt(nIn.value, 10)); });
    $('ho-wf-up').addEventListener('click', function () {
      var note = $('ho-wf-note'); note.className = 'widget-note';
      if (N >= 20) { note.textContent = 'This viewer stops at n = 20 (the real ladder goes on forever).'; return; }
      note.textContent = 'a† multiplied by √' + (N + 1) + ' and moved up to |' + (N + 1) + '⟩ (the plot shows the normalised ψ). One more node, parity flipped.';
      update(N + 1);
    });
    $('ho-wf-down').addEventListener('click', function () {
      var note = $('ho-wf-note');
      if (N === 0) { note.className = 'widget-note bad'; note.textContent = 'a|0⟩ = 0: the null ket. There is no wave function below the ground state.'; return; }
      note.className = 'widget-note';
      note.textContent = 'a multiplied by √' + N + ' and moved down to |' + (N - 1) + '⟩.';
      update(N - 1);
    });
    segGroup('ho-wf-mode', function (b) { mode = b.getAttribute('data-m'); draw(); });
    $('ho-wf-classical').addEventListener('change', function () {
      if (this.checked && mode !== 'prob') {
        var b = $('ho-wf-mode').querySelector('[data-m="prob"]'); if (b) b.click(); return;
      }
      draw();
    });
    $('ho-wf-levels').addEventListener('change', draw);
    watchCanvas(cv, draw);
    update(0);
  })();
})();
