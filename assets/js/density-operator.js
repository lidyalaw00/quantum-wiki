/* ==========================================================
   Quantum Wiki · Chapter 3.3 · Mixed states and the density operator
   Widgets:
     do-sm  Superposition or mixture? (SG analyser, sampling)
     do-pp  Partially polarised beam (fraction P)
     do-ck  Is it a density matrix? (property checker)
     do-pu  Purity meter (eigenvalues in d dimensions)
     do-mx  Ensemble mixer (3 components, Bloch ball, challenges)
   Spin 1/2, S_z basis; averages are given in units of hbar.
   A pure state |up_n> has Bloch vector n; a mixture has
   r = sum_i w_i r_i and rho = (I + r.sigma)/2.
   ========================================================== */
(function () {
  'use strict';

  var DEG = Math.PI / 180;
  function $(id) { return document.getElementById(id); }
  function col(name) { return window.QW && QW.color ? QW.color(name) : '#888'; }
  function nice(s) { return String(s).replace(/-/g, '−'); }
  function f(v, d) { return QW.fmt(v, d == null ? 3 : d); }
  function fx(v, d) { return nice(f(v, d)); }
  function tex(el, src, display) { if (el) QW.tex(el, src, display); }
  function press(group, fn) {
    if (!group) return;
    Array.prototype.forEach.call(group.querySelectorAll('button'), function (b) {
      b.setAttribute('aria-pressed', fn(b) ? 'true' : 'false');
    });
  }
  function dirOf(th, ph) { return [Math.sin(th) * Math.cos(ph), Math.sin(th) * Math.sin(ph), Math.cos(th)]; }
  function dot(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }
  function len(a) { return Math.sqrt(dot(a, a)); }

  /* complex number as a TeX string, e.g. -0.150 - 0.100i */
  function cTex(re, im, d) {
    d = d == null ? 3 : d;
    var r = f(re, d), i = f(Math.abs(im), d);
    if (Math.abs(im) < Math.pow(10, -d) / 2) return r;
    if (Math.abs(re) < Math.pow(10, -d) / 2) return (im < 0 ? '-' : '') + i + 'i';
    return r + (im < 0 ? ' - ' : ' + ') + i + 'i';
  }
  /* rho from a Bloch vector */
  function rhoTex(r, name) {
    return (name || '\\rho') + ' = \\begin{pmatrix} ' + f((1 + r[2]) / 2) + ' & ' + cTex(r[0] / 2, -r[1] / 2) +
      ' \\\\ ' + cTex(r[0] / 2, r[1] / 2) + ' & ' + f((1 - r[2]) / 2) + ' \\end{pmatrix}';
  }

  /* canvas sizing helper */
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
  function redrawAll() { redrawers.forEach(function (fn) { fn(); }); }
  if (window.MutationObserver) new MutationObserver(redrawAll).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  if (window.matchMedia) {
    var mq = window.matchMedia('(prefers-color-scheme: dark)');
    if (mq.addEventListener) mq.addEventListener('change', redrawAll);
  }

  /* probability bar rows */
  function rowsHTML(items) {
    return items.map(function (it) {
      return '<div class="state-row"><span>' + it.label + '</span><div class="state-track"><div class="state-fill" style="width:' +
        (Math.max(0, Math.min(1, it.p)) * 100).toFixed(1) + '%' + (it.color ? ';background:var(--' + it.color + ')' : '') +
        '"></div></div><output>' + it.text + '</output></div>';
    }).join('');
  }

  /* number line: x range [lo, hi], forbidden region x < 0 shaded */
  function drawLine(canvas, lo, hi, marks, points, shadeNeg) {
    var s = prep(canvas); if (!s) return;
    var g = s.g, w = s.w, h = s.h, pad = 18;
    function X(v) { return pad + (v - lo) / (hi - lo) * (w - 2 * pad); }
    var y = h / 2 + 2;
    if (shadeNeg) {
      g.fillStyle = col('bad'); g.globalAlpha = 0.15;
      g.fillRect(X(lo), y - 14, X(0) - X(lo), 28); g.globalAlpha = 1;
    }
    g.strokeStyle = col('muted'); g.lineWidth = 1.2;
    g.beginPath(); g.moveTo(X(lo), y); g.lineTo(X(hi), y); g.stroke();
    g.fillStyle = col('muted'); g.textAlign = 'center';
    marks.forEach(function (m) {
      g.beginPath(); g.moveTo(X(m.v), y - 5); g.lineTo(X(m.v), y + 5); g.stroke();
      g.fillText(m.t, X(m.v), y + 19);
    });
    points.forEach(function (p) {
      var xv = Math.max(lo, Math.min(hi, p.v));
      g.fillStyle = col(p.color || 'accent');
      g.beginPath(); g.arc(X(xv), y, 6, 0, 2 * Math.PI); g.fill();
      if (p.t) { g.fillText(p.t, X(xv), y - 12); }
    });
  }

  /* =========================================================
     1. Superposition or mixture?
     ========================================================= */
  (function () {
    var ph = $('do-sm-ph'); if (!ph) return;
    var th = $('do-sm-t'), pa = $('do-sm-p'), axis = $('do-sm-axis');
    var counts = null;
    function params() {
      var phi = +ph.value * DEG, a = dirOf(+th.value * DEG, +pa.value * DEG);
      var rs = [Math.cos(phi), Math.sin(phi), 0];
      return { pSup: 0.5 * (1 + dot(rs, a)), pMix: 0.5 };
    }
    function render() {
      $('do-sm-ph-o').textContent = ph.value + '°';
      $('do-sm-t-o').textContent = th.value + '°';
      $('do-sm-p-o').textContent = pa.value + '°';
      press(axis, function (b) { return +b.dataset.t === +th.value && (+th.value === 0 || +b.dataset.p === +pa.value); });
      var p = params();
      function block(pu, c) {
        var items = [
          { label: 'up', p: pu, text: f(pu, 2) },
          { label: 'down', p: 1 - pu, text: f(1 - pu, 2), color: 'accent2' }
        ];
        var html = '<div class="out-label">Probabilities</div>' + rowsHTML(items);
        if (c) {
          html += '<div class="out-label">Counts of 200 atoms</div>' + rowsHTML([
            { label: 'up', p: c[0] / 200, text: String(c[0]) },
            { label: 'down', p: c[1] / 200, text: String(c[1]), color: 'accent2' }
          ]);
        }
        return html;
      }
      $('do-sm-sup').innerHTML = block(p.pSup, counts && counts.sup);
      $('do-sm-mix').innerHTML = block(p.pMix, counts && counts.mix);
      var note;
      if (Math.abs(p.pSup - 0.5) < 0.005) note = 'Along this axis the two beams give the same 50/50 statistics: you cannot tell them apart here.';
      else note = 'Different statistics: the superposition gives up with probability ' + f(p.pSup, 2) + ', the mixture still 0.50. This axis reveals the relative phase.';
      $('do-sm-note').textContent = note;
    }
    function sample(p, n) { var k = 0; for (var i = 0; i < n; i++) if (Math.random() < p) k++; return [k, n - k]; }
    function change() { counts = null; render(); }
    [ph, th, pa].forEach(function (el) { el.addEventListener('input', change); });
    axis.addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b) return;
      th.value = b.dataset.t; pa.value = b.dataset.p; change();
    });
    $('do-sm-fire').addEventListener('click', function () {
      var p = params();
      counts = { sup: sample(p.pSup, 200), mix: sample(p.pMix, 200) };
      render();
    });
    $('do-sm-clear').addEventListener('click', change);
    render();
  })();

  /* =========================================================
     2. Partially polarised beam
     ========================================================= */
  (function () {
    var P = $('do-pp-P'); if (!P) return;
    function render() {
      var p = +P.value;
      $('do-pp-P-o').textContent = f(p, 2);
      tex($('do-pp-rho'), '\\rho = P\\,|{\\uparrow_z}\\rangle\\langle{\\uparrow_z}| + (1-P)\\tfrac12\\mathbb I = \\begin{pmatrix} ' +
        f((1 + p) / 2) + ' & 0 \\\\ 0 & ' + f((1 - p) / 2) + ' \\end{pmatrix}', true);
      $('do-pp-up').textContent = f((1 + p) / 2, 3);
      $('do-pp-sz').textContent = f(p / 2, 3);
      var pur = 0.5 * (1 + p * p);
      $('do-pp-pur').textContent = f(pur, 3);
      var badge = $('do-pp-badge');
      if (p > 0.995) { badge.textContent = 'fully polarised (pure)'; badge.className = 'do-badge'; }
      else if (p < 0.005) { badge.textContent = 'unpolarised (completely random)'; badge.className = 'do-badge mixed'; }
      else { badge.textContent = 'partially polarised (mixed)'; badge.className = 'do-badge mixed'; }
      $('do-pp-note').textContent = 'The same ρ also comes from a different recipe: ' + f((1 + p) / 2, 3) +
        ' of |↑z⟩ mixed with ' + f((1 - p) / 2, 3) + ' of |↓z⟩. No measurement can tell the two recipes apart.';
    }
    P.addEventListener('input', render);
    render();
  })();

  /* =========================================================
     3. Is it a density matrix?
     ========================================================= */
  (function () {
    var ids = ['a', 'd', 'br', 'bi', 'cr', 'ci'];
    var el = {}; var ok = true;
    ids.forEach(function (k) { el[k] = $('do-ck-' + k); if (!el[k]) ok = false; });
    if (!ok) return;
    var PRE = {
      ex1: { a: 0.75, d: 0.25, br: -0.15, bi: -0.1, cr: -0.15, ci: 0.1 },
      neg: { a: 0.5, d: 0.5, br: 0.6, bi: 0, cr: 0.6, ci: 0 },
      nh: { a: 0.6, d: 0.4, br: 0.2, bi: 0, cr: 0.1, ci: 0 },
      tr: { a: 0.6, d: 0.6, br: 0, bi: 0, cr: 0, ci: 0 }
    };
    var pre = $('do-ck-pre'), line = $('do-ck-line');
    var last = { eig: null };
    function v(k) { return +el[k].value; }
    function render() {
      ids.forEach(function (k) { $('do-ck-' + k + '-o').textContent = fx(v(k), 2); });
      var a = v('a'), d = v('d'), br = v('br'), bi = v('bi'), cr = v('cr'), ci = v('ci');
      tex($('do-ck-mat'), '\\begin{pmatrix} ' + f(a, 2) + ' & ' + cTex(br, bi, 2) + ' \\\\ ' + cTex(cr, ci, 2) + ' & ' + f(d, 2) + ' \\end{pmatrix}', true);
      var herm = Math.abs(cr - br) < 1e-6 && Math.abs(ci + bi) < 1e-6;
      var tr = a + d, unit = Math.abs(tr - 1) < 1e-6;
      $('do-ck-h').innerHTML = herm ? '<span class="ok">✓ yes</span>' : '<span class="no">✗ no: c ≠ b*</span>';
      $('do-ck-t').innerHTML = unit ? '<span class="ok">✓ tr = 1</span>' : '<span class="no">✗ tr = ' + fx(tr, 2) + '</span>';
      var psd = false, eig = null;
      if (herm) {
        var m = (a + d) / 2, s = Math.sqrt((a - d) * (a - d) / 4 + br * br + bi * bi);
        eig = [m + s, m - s];
        psd = eig[1] >= -1e-9;
        $('do-ck-p').innerHTML = (psd ? '<span class="ok">✓ ' : '<span class="no">✗ ') + fx(eig[0], 3) + ', ' + fx(eig[1], 3) + '</span>';
      } else {
        $('do-ck-p').innerHTML = '<span class="no">— not defined (not Hermitian)</span>';
      }
      last.eig = eig;
      drawEig();
      var valid = herm && unit && psd;
      var badge = $('do-ck-badge'), note = $('do-ck-note');
      badge.textContent = valid ? 'valid density matrix' : 'not a density matrix';
      badge.className = valid ? 'do-badge' : 'do-badge bad';
      if (valid) {
        var pur = eig[0] * eig[0] + eig[1] * eig[1];
        note.textContent = 'Purity tr ρ² = ' + f(pur, 3) + (pur > 0.9995 ? ' (pure state).' : ' (mixed state).') +
          ' Bloch vector r = (' + fx(2 * br, 2) + ', ' + fx(-2 * bi, 2) + ', ' + fx(a - d, 2) + ').';
      } else if (herm && unit && !psd) {
        note.textContent = 'Hermitian with trace 1, but a negative eigenvalue: it would predict a negative probability. Its Bloch vector has length ' +
          f(Math.sqrt(4 * (br * br + bi * bi) + (a - d) * (a - d)), 2) + ' > 1, outside the ball.';
      } else {
        note.textContent = 'Fix the red rows. Try the two buttons on the left.';
      }
      press(pre, function (b) {
        var p = PRE[b.dataset.k];
        return ids.every(function (k) { return Math.abs(p[k] - v(k)) < 1e-6; });
      });
    }
    function drawEig() {
      var pts = [];
      if (last.eig) pts = [{ v: last.eig[0], t: 'p₁', color: last.eig[0] < -1e-9 ? 'bad' : 'accent' },
                           { v: last.eig[1], t: 'p₂', color: last.eig[1] < -1e-9 ? 'bad' : 'accent2' }];
      drawLine(line, -0.6, 1.6, [{ v: 0, t: '0' }, { v: 0.5, t: '0.5' }, { v: 1, t: '1' }], pts, true);
    }
    watch(line, drawEig);
    ids.forEach(function (k) { el[k].addEventListener('input', render); });
    pre.addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b) return;
      var p = PRE[b.dataset.k]; ids.forEach(function (k) { el[k].value = p[k]; }); render();
    });
    $('do-ck-herm').addEventListener('click', function () { el.cr.value = v('br'); el.ci.value = -v('bi'); render(); });
    $('do-ck-norm').addEventListener('click', function () {
      var d = Math.round((1 - v('a')) * 100) / 100; el.d.value = d; render();
    });
    render();
  })();

  /* =========================================================
     4. Purity meter
     ========================================================= */
  (function () {
    var box = $('do-pu-sliders'); if (!box) return;
    var dGroup = $('do-pu-d'), line = $('do-pu-line');
    var d = 2, raw = [0.7, 0.3, 0, 0, 0];
    var cur = { pur: 1 };
    function build() {
      var html = '';
      for (var i = 0; i < d; i++) {
        html += '<div class="slider-row"><label for="do-pu-s' + i + '">\\(p_' + (i + 1) + '\\)</label><input type="range" id="do-pu-s' + i +
          '" min="0" max="1" step="0.01" value="' + raw[i] + '"><output id="do-pu-s' + i + '-o">' + f(raw[i], 2) + '</output></div>';
      }
      box.innerHTML = html;
      if (QW.renderMath) QW.renderMath(box);
      for (var j = 0; j < d; j++) (function (j) {
        $('do-pu-s' + j).addEventListener('input', function () { raw[j] = +this.value; render(); });
      })(j);
      press(dGroup, function (b) { return +b.dataset.d === d; });
      render();
    }
    function render() {
      var sum = 0, i;
      for (i = 0; i < d; i++) sum += raw[i];
      var p = [];
      for (i = 0; i < d; i++) p.push(sum > 0 ? raw[i] / sum : 1 / d);
      var pur = p.reduce(function (s, x) { return s + x * x; }, 0);
      cur.pur = pur;
      for (i = 0; i < d; i++) $('do-pu-s' + i + '-o').textContent = f(raw[i], 2);
      $('do-pu-bars').innerHTML = rowsHTML(p.map(function (x, k) {
        return { label: 'p' + '₁₂₃₄₅'[k], p: x, text: f(x, 2) };
      })) + '<p class="widget-note">Squares: ' + p.map(function (x) { return f(x * x, 3); }).join(' + ') + '</p>';
      $('do-pu-val').textContent = f(pur, 3);
      var badge = $('do-pu-badge');
      if (!(sum > 0)) { badge.textContent = 'all sliders at 0: treated as equal eigenvalues 1/' + d; badge.className = 'do-badge mixed'; }
      else if (pur > 0.9995) { badge.textContent = 'pure (one eigenvalue is 1)'; badge.className = 'do-badge'; }
      else if (Math.abs(pur - 1 / d) < 0.0005) { badge.textContent = 'completely random (lowest purity 1/' + d + ')'; badge.className = 'do-badge mixed'; }
      else { badge.textContent = 'mixed'; badge.className = 'do-badge mixed'; }
      drawPur();
    }
    function drawPur() {
      drawLine(line, 0, 1, [{ v: 0, t: '0' }, { v: 1 / d, t: '1/' + d }, { v: 1, t: '1' }], [{ v: cur.pur, t: f(cur.pur, 2) }], false);
    }
    watch(line, drawPur);
    dGroup.addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b) return;
      d = +b.dataset.d; build();
    });
    $('do-pu-pure').addEventListener('click', function () { raw = [1, 0, 0, 0, 0]; build(); });
    $('do-pu-rand').addEventListener('click', function () { raw = [0.5, 0.5, 0.5, 0.5, 0.5]; build(); });
    build();
  })();

  /* =========================================================
     5. Ensemble mixer
     ========================================================= */
  (function () {
    var host = $('do-mx-comps'); if (!host) return;
    var ball = $('do-mx-ball'), preGroup = $('do-mx-pre');
    var KETS = {
      uz: { name: '|↑z⟩', th: 0, ph: 0 },
      dz: { name: '|↓z⟩', th: 180, ph: 0 },
      ux: { name: '|↑x⟩', th: 90, ph: 0 },
      dx: { name: '|↓x⟩', th: 90, ph: 180 },
      uy: { name: '|↑y⟩', th: 90, ph: 90 },
      dy: { name: '|↓y⟩', th: 90, ph: 270 },
      cu: { name: 'custom (θ, φ)', th: null, ph: null }
    };
    var COLORS = ['accent2', 'diagram', 'good'];
    var comps = [];
    for (var i = 0; i < 3; i++) comps.push({ key: 'uz', th: 0, ph: 0, w: 0 });

    var rTarget = [-0.3, 0.2, 0.5];
    var R38 = Math.sqrt(0.38);
    var rh = [rTarget[0] / R38, rTarget[1] / R38, rTarget[2] / R38];
    var thE = Math.acos(rh[2]) / DEG, phE = Math.atan2(rh[1], rh[0]) / DEG;
    if (phE < 0) phE += 360;
    var phE2 = phE + 180; if (phE2 >= 360) phE2 -= 360;
    var PRE = {
      slide: [['dx', 0.3], ['uz', 0.5], ['uy', 0.2]],
      eig: [['cu', (1 + R38) / 2, thE, phE], ['cu', (1 - R38) / 2, 180 - thE, phE2], ['uz', 0]],
      zz: [['uz', 0.5], ['dz', 0.5], ['ux', 0]],
      xx: [['ux', 0.5], ['dx', 0.5], ['uz', 0]],
      tri: [['cu', 1 / 3, 0, 0], ['cu', 1 / 3, 120, 0], ['cu', 1 / 3, 120, 180]],
      pure: [['ux', 1], ['uz', 0], ['dz', 0]]
    };
    var activePreset = 'slide';

    /* build the three component editors */
    var html = '';
    for (var k = 0; k < 3; k++) {
      html += '<div class="do-comp"><div class="do-comp-head"><span class="do-dot" style="background:var(--' + COLORS[k] + ')"></span>' +
        '<label for="do-mx-k' + k + '">Ket ' + (k + 1) + '</label><select id="do-mx-k' + k + '">';
      for (var key in KETS) html += '<option value="' + key + '">' + KETS[key].name + '</option>';
      html += '</select></div>' +
        '<div class="slider-row"><label for="do-mx-w' + k + '">weight</label><input type="range" id="do-mx-w' + k + '" min="0" max="1" step="0.01" value="0"><output id="do-mx-w' + k + '-o">0</output></div>' +
        '<div id="do-mx-c' + k + '" hidden>' +
        '<div class="slider-row"><label for="do-mx-t' + k + '">θ</label><input type="range" id="do-mx-t' + k + '" min="0" max="180" step="1" value="0"><output id="do-mx-t' + k + '-o">0°</output></div>' +
        '<div class="slider-row"><label for="do-mx-p' + k + '">φ</label><input type="range" id="do-mx-p' + k + '" min="0" max="359" step="1" value="0"><output id="do-mx-p' + k + '-o">0°</output></div>' +
        '</div></div>';
    }
    host.innerHTML = html;

    function load(name) {
      PRE[name].forEach(function (p, j) {
        var c = comps[j];
        c.key = p[0]; c.w = p[1];
        if (p[0] === 'cu') { c.th = p[2]; c.ph = p[3]; }
        else { c.th = KETS[p[0]].th; c.ph = KETS[p[0]].ph; }
      });
      activePreset = name;
      syncControls();
      render();
    }
    function syncControls() {
      comps.forEach(function (c, j) {
        $('do-mx-k' + j).value = c.key;
        $('do-mx-w' + j).value = c.w;
        $('do-mx-c' + j).hidden = c.key !== 'cu';
        $('do-mx-t' + j).value = Math.round(c.th);
        $('do-mx-p' + j).value = Math.round(c.ph) % 360;
      });
    }
    comps.forEach(function (c, j) {
      $('do-mx-k' + j).addEventListener('change', function () {
        c.key = this.value;
        if (c.key !== 'cu') { c.th = KETS[c.key].th; c.ph = KETS[c.key].ph; }
        $('do-mx-c' + j).hidden = c.key !== 'cu';
        $('do-mx-t' + j).value = Math.round(c.th); $('do-mx-p' + j).value = Math.round(c.ph) % 360;
        activePreset = null; render();
      });
      $('do-mx-w' + j).addEventListener('input', function () { c.w = +this.value; activePreset = null; render(); });
      $('do-mx-t' + j).addEventListener('input', function () { c.th = +this.value; activePreset = null; render(); });
      $('do-mx-p' + j).addEventListener('input', function () { c.ph = +this.value; activePreset = null; render(); });
    });
    preGroup.addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b) return;
      load(b.dataset.k);
    });

    var state = { r: [0, 0, 0], n: [], w: [], ok: false };
    function compute() {
      var sum = comps.reduce(function (s, c) { return s + c.w; }, 0);
      state.ok = sum > 1e-9;
      state.w = comps.map(function (c) { return state.ok ? c.w / sum : 0; });
      state.n = comps.map(function (c) { return dirOf(c.th * DEG, c.ph * DEG); });
      var r = [0, 0, 0];
      state.n.forEach(function (n, j) { for (var q = 0; q < 3; q++) r[q] += state.w[j] * n[q]; });
      for (var q = 0; q < 3; q++) if (Math.abs(r[q]) < 1e-12) r[q] = 0;
      state.r = r;
    }

    var CHAL = [
      { t: 'Make the completely random state ½𝕀 with all three kets, none of them along z.',
        test: function () {
          if (len(state.r) > 0.01) return false;
          return state.w.every(function (w, j) { return w > 0.01 && Math.abs(state.n[j][2]) < 0.99; });
        } },
      { t: 'Copy the 30/50/20 density matrix using only two kets, one of them |↑z⟩. (Hint: |↑z⟩ needs weight 0.62; use a custom ket for the other.)',
        test: function () {
          var used = state.w.filter(function (w) { return w > 0.005; }).length;
          if (used !== 2) return false;
          var hasZ = state.w.some(function (w, j) { return w > 0.005 && state.n[j][2] > 0.9999; });
          var dr = [state.r[0] - rTarget[0], state.r[1] - rTarget[1], state.r[2] - rTarget[2]];
          return hasZ && len(dr) < 0.02;
        } },
      { t: 'Make a state with purity 0.75 (within 0.005).',
        test: function () { var p = 0.5 * (1 + dot(state.r, state.r)); return Math.abs(p - 0.75) < 0.005; } }
    ];
    var chalBox = $('do-mx-chal');
    chalBox.innerHTML = CHAL.map(function (c, j) { return '<li id="do-mx-ch' + j + '"><b>○</b><span>' + c.t + '</span></li>'; }).join('');
    var solved = [false, false, false];

    function render() {
      compute();
      comps.forEach(function (c, j) {
        $('do-mx-w' + j + '-o').textContent = f(state.w[j], 2);
        $('do-mx-t' + j + '-o').textContent = Math.round(c.th) + '°';
        $('do-mx-p' + j + '-o').textContent = (Math.round(c.ph) % 360) + '°';
      });
      press(preGroup, function (b) { return b.dataset.k === activePreset; });
      var note = $('do-mx-note'), badge = $('do-mx-badge');
      if (!state.ok) {
        note.textContent = 'All weights are zero: give at least one ket a weight above 0.';
        $('do-mx-rho').textContent = '';
        ['sx', 'sy', 'sz', 'eig', 'r', 'pur'].forEach(function (id) { $('do-mx-' + id).textContent = '–'; });
        badge.textContent = 'no ensemble'; badge.className = 'do-badge bad';
        drawBall();
        return;
      }
      var r = state.r, L = len(r);
      tex($('do-mx-rho'), rhoTex(r), true);
      $('do-mx-sx').textContent = fx(r[0] / 2, 3);
      $('do-mx-sy').textContent = fx(r[1] / 2, 3);
      $('do-mx-sz').textContent = fx(r[2] / 2, 3);
      $('do-mx-eig').textContent = f((1 + L) / 2, 3) + ', ' + f((1 - L) / 2, 3);
      $('do-mx-r').textContent = f(L, 3);
      var pur = 0.5 * (1 + L * L);
      $('do-mx-pur').textContent = f(pur, 3);
      if (L > 0.9995) { badge.textContent = 'pure state (on the sphere)'; badge.className = 'do-badge'; }
      else if (L < 0.0005) { badge.textContent = 'completely random: ρ = ½𝕀'; badge.className = 'do-badge mixed'; }
      else { badge.textContent = 'mixed state (inside the ball)'; badge.className = 'do-badge mixed'; }
      var parts = [];
      comps.forEach(function (c, j) {
        if (state.w[j] > 0.0005) parts.push(f(state.w[j], 3) + ' × ' + (c.key === 'cu' ? 'ket(θ=' + Math.round(c.th) + '°, φ=' + (Math.round(c.ph) % 360) + '°)' : KETS[c.key].name));
      });
      note.textContent = 'Recipe: ' + parts.join(' + ') + '. Bloch vector r = Σ wᵢ rᵢ = (' + fx(r[0], 3) + ', ' + fx(r[1], 3) + ', ' + fx(r[2], 3) + ').';
      CHAL.forEach(function (c, j) {
        if (!solved[j] && c.test()) solved[j] = true;
        var li = $('do-mx-ch' + j);
        li.className = solved[j] ? 'done' : '';
        li.firstChild.textContent = solved[j] ? '✓' : '○';
      });
      drawBall();
    }

    /* ---- Bloch ball drawing ---- */
    var view = { az: 30 * DEG, el: 18 * DEG };
    function proj(p, cx, cy, R) {
      var ca = Math.cos(view.az), sa = Math.sin(view.az), ce = Math.cos(view.el), se = Math.sin(view.el);
      var h = p[0] * ca + p[1] * sa;
      var u = -p[0] * sa + p[1] * ca;
      var v = p[2] * ce - h * se;
      return { x: cx + R * u, y: cy - R * v, z: h * ce + p[2] * se };
    }
    function drawBall() {
      var s = prep(ball); if (!s) return;
      var g = s.g, w = s.w, h = s.h;
      var R = Math.min(w, h) / 2 - 26, cx = w / 2, cy = h / 2;
      /* ball */
      g.fillStyle = col('accent'); g.globalAlpha = 0.07;
      g.beginPath(); g.arc(cx, cy, R, 0, 2 * Math.PI); g.fill(); g.globalAlpha = 1;
      g.strokeStyle = col('muted'); g.lineWidth = 1.2;
      g.beginPath(); g.arc(cx, cy, R, 0, 2 * Math.PI); g.stroke();
      /* equator, back half dashed */
      function circle(fn) {
        for (var pass = 0; pass < 2; pass++) {
          g.setLineDash(pass === 0 ? [3, 4] : []);
          g.beginPath(); var on = false;
          for (var t = 0; t <= 120; t++) {
            var a = t / 120 * 2 * Math.PI, q = proj(fn(a), cx, cy, R);
            var front = q.z >= 0;
            if ((pass === 1) === front) { if (!on) { g.moveTo(q.x, q.y); on = true; } else g.lineTo(q.x, q.y); }
            else on = false;
          }
          g.stroke();
        }
        g.setLineDash([]);
      }
      g.strokeStyle = col('muted'); g.lineWidth = 0.9;
      circle(function (a) { return [Math.cos(a), Math.sin(a), 0]; });
      /* axes */
      var AX = [[[1, 0, 0], 'x'], [[0, 1, 0], 'y'], [[0, 0, 1], 'z']];
      g.fillStyle = col('muted'); g.textAlign = 'center'; g.textBaseline = 'middle';
      g.font = 'italic 14px ' + getComputedStyle(document.body).fontFamily;
      AX.forEach(function (ax) {
        var e = ax[0];
        var a = proj([-e[0] * 1.12, -e[1] * 1.12, -e[2] * 1.12], cx, cy, R), b = proj([e[0] * 1.12, e[1] * 1.12, e[2] * 1.12], cx, cy, R);
        g.globalAlpha = 0.6; g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); g.stroke(); g.globalAlpha = 1;
        var l = proj([e[0] * 1.24, e[1] * 1.24, e[2] * 1.24], cx, cy, R);
        g.fillText(ax[1], l.x, l.y);
      });
      if (!state.ok) return;
      var O = proj([0, 0, 0], cx, cy, R), P = proj(state.r, cx, cy, R);
      /* components and links to the mixture point */
      comps.forEach(function (c, j) {
        if (state.w[j] < 0.0005) return;
        var q = proj(state.n[j], cx, cy, R);
        g.strokeStyle = col(COLORS[j]); g.lineWidth = 1; g.setLineDash([4, 4]);
        g.beginPath(); g.moveTo(q.x, q.y); g.lineTo(P.x, P.y); g.stroke(); g.setLineDash([]);
        g.fillStyle = col(COLORS[j]); g.globalAlpha = q.z >= 0 ? 1 : 0.55;
        g.beginPath(); g.arc(q.x, q.y, 4 + 7 * state.w[j], 0, 2 * Math.PI); g.fill(); g.globalAlpha = 1;
      });
      /* mixture arrow */
      g.strokeStyle = col('accent'); g.fillStyle = col('accent'); g.lineWidth = 3; g.lineCap = 'round';
      g.beginPath(); g.moveTo(O.x, O.y); g.lineTo(P.x, P.y); g.stroke();
      g.beginPath(); g.arc(P.x, P.y, 5, 0, 2 * Math.PI); g.fill();
      g.fillStyle = col('ink'); g.textAlign = 'left'; g.font = '12px ' + getComputedStyle(document.body).fontFamily;
      g.fillText('r', P.x + 8, P.y - 8);
      g.fillStyle = col('muted'); g.textAlign = 'left';
      g.fillText('drag to turn', 6, h - 10);
    }
    watch(ball, drawBall);
    var drag = null;
    ball.addEventListener('pointerdown', function (e) {
      drag = { x: e.clientX, y: e.clientY, az: view.az, el: view.el, mouse: e.pointerType === 'mouse' };
      try { ball.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
    });
    ball.addEventListener('pointermove', function (e) {
      if (!drag) return;
      view.az = drag.az - (e.clientX - drag.x) * 0.01;
      if (drag.mouse) view.el = Math.max(-80 * DEG, Math.min(80 * DEG, drag.el + (e.clientY - drag.y) * 0.01));
      drawBall();
    });
    function end() { drag = null; }
    ball.addEventListener('pointerup', end);
    ball.addEventListener('pointercancel', end);

    load('slide');
  })();
})();
