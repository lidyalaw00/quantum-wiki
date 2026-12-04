/* Quantum Wiki — Quantum Circuit Challenge page: one-qubit circuit lab. */
(function () {
  'use strict';

  /* ---------- complex numbers as [re, im] ---------- */
  function c(re, im) { return [re, im || 0]; }
  function cadd(a, b) { return [a[0] + b[0], a[1] + b[1]]; }
  function cmul(a, b) { return [a[0] * b[0] - a[1] * b[1], a[0] * b[1] + a[1] * b[0]]; }
  function cconj(a) { return [a[0], -a[1]]; }
  function cabs2(a) { return a[0] * a[0] + a[1] * a[1]; }

  var r2 = Math.SQRT1_2;
  var GATES = {
    I: [[c(1), c(0)], [c(0), c(1)]],
    X: [[c(0), c(1)], [c(1), c(0)]],
    Y: [[c(0), c(0, -1)], [c(0, 1), c(0)]],
    Z: [[c(1), c(0)], [c(0), c(-1)]],
    H: [[c(r2), c(r2)], [c(r2), c(-r2)]],
    S: [[c(1), c(0)], [c(0), c(0, 1)]],
    SDG: [[c(1), c(0)], [c(0), c(0, -1)]],
    T: [[c(1), c(0)], [c(0), c(r2, r2)]],
    TDG: [[c(1), c(0)], [c(0), c(r2, -r2)]]
  };
  var NAME = { I: 'I', X: 'X', Y: 'Y', Z: 'Z', H: 'H', S: 'S', SDG: 'S^\\dagger', T: 'T', TDG: 'T^\\dagger' };
  var PLAIN = { X: 'X', H: 'H', Z: 'Z', S: 'S', SDG: 'S†', T: 'T', TDG: 'T†' };

  function mmul(A, B) {
    var R = [[c(0), c(0)], [c(0), c(0)]];
    for (var i = 0; i < 2; i++) for (var j = 0; j < 2; j++)
      R[i][j] = cadd(cmul(A[i][0], B[0][j]), cmul(A[i][1], B[1][j]));
    return R;
  }

  var seq = [];
  var start = 0;
  var counts = [0, 0];
  var MAX = 12;

  function $(id) { return document.getElementById(id); }

  /* ---------- formatting ---------- */
  function num(x) {
    if (Math.abs(x) < 5e-4) return '0';
    var s = x.toFixed(3).replace(/\.?0+$/, '');
    return s;
  }
  function cfmt(z, paren) {
    var re = Math.abs(z[0]) < 5e-4 ? 0 : z[0];
    var im = Math.abs(z[1]) < 5e-4 ? 0 : z[1];
    if (im === 0) return num(re);
    var imS = Math.abs(Math.abs(im) - 1) < 5e-4 ? '' : num(Math.abs(im));
    if (re === 0) return (im < 0 ? '-' : '') + imS + 'i';
    var s = num(re) + (im < 0 ? '-' : '+') + imS + 'i';
    return paren ? '(' + s + ')' : s;
  }
  function phaseTex(alpha) {
    /* alpha in (-pi, pi]; write e^{i alpha} nicely if alpha is a multiple of pi/8 */
    var k = Math.round(alpha / (Math.PI / 8));
    if (Math.abs(alpha - k * Math.PI / 8) > 1e-6) return 'e^{i\\,' + alpha.toFixed(3) + '}';
    k = ((k % 16) + 16) % 16; if (k > 8) k -= 16;
    if (k === 0) return '';
    if (k === 8) return '-';
    if (k === 4) return 'i';
    if (k === -4) return '-i';
    var n = Math.abs(k), d = 8;
    while (n % 2 === 0 && d % 2 === 0) { n /= 2; d /= 2; }
    return 'e^{' + (k < 0 ? '-' : '') + 'i' + (n === 1 ? '' : n) + '\\pi/' + d + '}';
  }

  function tex(el, s) {
    if (window.QW && QW.tex) QW.tex(el, s, true);
    else el.textContent = s;
  }

  /* ---------- Bloch picture ---------- */
  function drawBloch(v) {
    var svg = $('cg-bloch');
    var R = 58;
    function panel(cx, title, h, vlab, hx, hy) {
      var CY = 97;
      var ex = cx + h[0] * R, ey = CY - h[1] * R;
      var show = Math.hypot(h[0], h[1]) > 0.02;
      return '<g>' +
        '<text x="' + cx + '" y="14" text-anchor="middle">' + title + '</text>' +
        '<circle cx="' + cx + '" cy="' + CY + '" r="' + R + '" class="stroke"/>' +
        '<line x1="' + (cx - R) + '" y1="' + CY + '" x2="' + (cx + R) + '" y2="' + CY + '" class="stroke dash"/>' +
        '<line x1="' + cx + '" y1="' + (CY - R) + '" x2="' + cx + '" y2="' + (CY + R) + '" class="stroke dash"/>' +
        '<text x="' + (cx + R + 4) + '" y="' + (CY + 4) + '" class="muted">' + hx + '</text>' +
        '<text x="' + (cx + 4) + '" y="' + (CY - R - 5) + '" class="muted">' + vlab + '</text>' +
        (show ? '<line x1="' + cx + '" y1="' + CY + '" x2="' + ex.toFixed(1) + '" y2="' + ey.toFixed(1) + '" class="accent" stroke-width="3"/>' : '') +
        '<circle cx="' + ex.toFixed(1) + '" cy="' + ey.toFixed(1) + '" r="4.5" class="fill-accent"/>' +
        '</g>';
    }
    svg.innerHTML =
      panel(80, 'side view (x, z)', [v[0], v[2]], 'z  |0⟩', 'x') +
      panel(240, 'top view (x, y)', [v[0], v[1]], 'y', 'x');
  }

  /* ---------- main update ---------- */
  function update() {
    var U = GATES.I;
    for (var k = 0; k < seq.length; k++) U = mmul(GATES[seq[k]], U);

    // circuit text
    var parts = ['|' + start + '⟩'];
    seq.forEach(function (g) { parts.push(PLAIN[g]); });
    $('cg-seq').textContent = seq.length ? parts.join(' → ') + ' → measure' : '|' + start + '⟩ → measure   (no gates yet)';

    // matrix
    var m = '\\begin{pmatrix}' + cfmt(U[0][0]) + ' & ' + cfmt(U[0][1]) + ' \\\\ ' + cfmt(U[1][0]) + ' & ' + cfmt(U[1][1]) + '\\end{pmatrix}';
    var prod = seq.length ? seq.slice().reverse().map(function (g) { return NAME[g]; }).join('\\,') : 'I';
    tex($('cg-matrix'), 'U = ' + prod + ' = ' + m);

    // identify up to global phase
    var found = null;
    ['I', 'X', 'Y', 'Z', 'H', 'S', 'SDG', 'T', 'TDG'].some(function (n) {
      var G = GATES[n];
      var tr = c(0);
      for (var i = 0; i < 2; i++) for (var j = 0; j < 2; j++) tr = cadd(tr, cmul(cconj(G[i][j]), U[i][j]));
      if (Math.abs(Math.sqrt(cabs2(tr)) - 2) < 1e-6) { found = { n: n, alpha: Math.atan2(tr[1], tr[0]) }; return true; }
      return false;
    });
    var idEl = $('cg-ident');
    if (found) {
      var ph = phaseTex(found.alpha);
      var s = ph === '' ? 'U = ' + NAME[found.n] : 'U = ' + ph + '\\,' + NAME[found.n];
      idEl.innerHTML = '';
      var span = document.createElement('span');
      idEl.appendChild(document.createTextNode('Same as a basic gate: '));
      idEl.appendChild(span);
      if (window.QW && QW.tex) QW.tex(span, s, false); else span.textContent = s;
      idEl.appendChild(document.createTextNode(ph === '' ? '.' : ' (the factor in front is a global phase, which cannot be measured).'));
    } else {
      idEl.textContent = 'Not one of I, X, Y, Z, H, S, S†, T, T† (even up to a global phase).';
    }

    // state
    var a = U[0][start], b = U[1][start];
    var terms = [];
    if (cabs2(a) > 1e-7) terms.push(cfmt(a, true).replace(/^1$/, '') + '|0\\rangle');
    if (cabs2(b) > 1e-7) terms.push(cfmt(b, true).replace(/^1$/, '') + '|1\\rangle');
    var st = terms.join(' + ').replace(/\+ -/g, '- ').replace(/(^|[ (])-1\|/g, '$1-|');
    tex($('cg-state'), st);

    var p0 = cabs2(a), p1 = cabs2(b);
    $('cg-p0').textContent = p0.toFixed(3);
    $('cg-p1').textContent = p1.toFixed(3);
    $('cg-bar').style.width = (p0 * 100).toFixed(1) + '%';

    // Bloch vector r = (2 Re a*b, 2 Im a*b, |a|^2-|b|^2)
    var ab = cmul(cconj(a), b);
    var v = [2 * ab[0], 2 * ab[1], p0 - p1];
    drawBloch(v);
    $('cg-vec').textContent = 'Bloch arrow r = (' + v.map(function (x) { return (Math.abs(x) < 5e-4 ? 0 : x).toFixed(3); }).join(', ') + ').  The bar shows P(0).';

    counts = [0, 0];
    showCounts();
    window.cgLab = { U: U, a: a, b: b, v: v, found: found };
  }

  function showCounts() {
    var n = counts[0] + counts[1];
    $('cg-counts').textContent = n
      ? n + ' shots: 0 came ' + counts[0] + ' times (' + (100 * counts[0] / n).toFixed(1) + '%), 1 came ' + counts[1] + ' times (' + (100 * counts[1] / n).toFixed(1) + '%).'
      : 'No shots yet.';
  }

  function shots() {
    var p0 = window.cgLab ? cabs2(window.cgLab.a) : 1;
    for (var i = 0; i < 100; i++) counts[Math.random() < p0 ? 0 : 1]++;
    showCounts();
  }

  function init() {
    if (!$('cg-gates')) return;
    $('cg-gates').addEventListener('click', function (e) {
      var btn = e.target.closest('button');
      if (!btn) return;
      if (btn.id === 'cg-undo') { seq.pop(); update(); return; }
      var g = btn.getAttribute('data-g');
      if (!g) return;
      if (seq.length >= MAX) { $('cg-ident').textContent = 'At most ' + MAX + ' gates here. Press ↶ or Clear.'; return; }
      seq.push(g); update();
    });
    $('cg-presets').addEventListener('click', function (e) {
      var btn = e.target.closest('button');
      if (!btn) return;
      var p = btn.getAttribute('data-p');
      seq = p ? p.split(',') : [];
      start = 0; setStartButtons();
      update();
    });
    function setStartButtons() {
      Array.prototype.forEach.call($('cg-start').querySelectorAll('button'), function (b) {
        b.setAttribute('aria-pressed', String(+b.getAttribute('data-start') === start));
      });
    }
    $('cg-start').addEventListener('click', function (e) {
      var btn = e.target.closest('button');
      if (!btn) return;
      start = +btn.getAttribute('data-start');
      setStartButtons(); update();
    });
    $('cg-shots').addEventListener('click', shots);
    update();
  }

  /* ---------- fit the game frame to the game's height ----------
     The game is taller on narrow screens (its buttons wrap into
     more rows), so a fixed height would either cut it off or leave
     empty space. When the page and the game come from the same
     site (as on the live wiki) we read the game's real height and
     size the frame to it. Otherwise the CSS heights in the page
     head are used. */
  function fitFrame() {
    var frame = document.querySelector('.game-shell.circuit iframe');
    if (!frame) return;
    function fit() {
      try {
        var d = frame.contentDocument;
        var panel = d && d.querySelector('.control-panel');
        if (!panel) return;
        var win = d.defaultView;
        var h = Math.ceil(panel.getBoundingClientRect().bottom + (win.scrollY || 0) + 26);
        if (h > 300 && Math.abs(h - frame.clientHeight) > 2) frame.style.height = h + 'px';
      } catch (e) { /* not same origin: keep the CSS height */ }
    }
    function hook() {
      fit();
      try {
        var win = frame.contentWindow;
        var d = frame.contentDocument;
        if (win && win.ResizeObserver && d) {
          var ro = new win.ResizeObserver(fit);
          ['.control-panel', '#visual-stage'].forEach(function (s) { var n = d.querySelector(s); if (n) ro.observe(n); });
        }
      } catch (e) { /* ignore */ }
      [300, 1200, 3000, 6000].forEach(function (t) { setTimeout(fit, t); });
    }
    frame.addEventListener('load', hook);
    try { if (frame.contentDocument && frame.contentDocument.readyState === 'complete') hook(); } catch (e) { /* ignore */ }
    var timer = null;
    window.addEventListener('resize', function () { clearTimeout(timer); timer = setTimeout(fit, 150); });
  }

  function boot() { init(); fitFrame(); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
