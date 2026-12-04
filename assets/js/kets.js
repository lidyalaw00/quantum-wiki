/* ==========================================================
   Quantum Wiki — Chapter 1.3 "Kets, bras and state space"
   Widgets:
     1. Count the dimension      (#kt-dim)
     2. Axiom detective          (#kt-ax)
     3. Ket and bra lab          (#kt-lab)
     4. Ray explorer             (#kt-ray)
   Plain JavaScript, no libraries. Uses QW.tex / QW.fmt (plot.js)
   and QW.renderMath (site.js) when they are there.
   ========================================================== */
(function () {
  'use strict';

  var SVGNS = 'http://www.w3.org/2000/svg';
  function $(id) { return document.getElementById(id); }

  function tex(el, src) {
    if (!el) return;
    if (window.QW && QW.tex) QW.tex(el, src, false);
    else el.textContent = src;
  }
  function renderMath(el) {
    if (window.QW && QW.renderMath) QW.renderMath(el);
  }
  function fmt(x, d) {
    if (window.QW && QW.fmt) return QW.fmt(x, d);
    var s = x.toFixed(d);
    return s === '-' + (0).toFixed(d) ? (0).toFixed(d) : s;
  }

  /* ---------- complex numbers {re, im} ---------- */
  function C(re, im) { return { re: re, im: im || 0 }; }
  function polar(r, deg) { var t = deg * Math.PI / 180; return C(r * Math.cos(t), r * Math.sin(t)); }
  function add(a, b) { return C(a.re + b.re, a.im + b.im); }
  function mul(a, b) { return C(a.re * b.re - a.im * b.im, a.re * b.im + a.im * b.re); }
  function conj(a) { return C(a.re, -a.im); }
  function scale(a, s) { return C(a.re * s, a.im * s); }
  function abs2(a) { return a.re * a.re + a.im * a.im; }
  function argDeg(a) { return Math.atan2(a.im, a.re) * 180 / Math.PI; }

  /* complex number as a LaTeX string, d decimals */
  function cTex(z, d) {
    var eps = 0.5 * Math.pow(10, -d);
    var re = Math.abs(z.re) < eps ? 0 : z.re;
    var im = Math.abs(z.im) < eps ? 0 : z.im;
    if (im === 0) return fmt(re, d);
    var imS = fmt(Math.abs(im), d) + 'i';
    if (re === 0) return (im < 0 ? '-' : '') + imS;
    return fmt(re, d) + (im < 0 ? ' - ' : ' + ') + imS;
  }

  /* ---------- small SVG complex-plane drawer ---------- */
  function svgEl(tag, attrs, parent) {
    var e = document.createElementNS(SVGNS, tag);
    for (var k in attrs) if (Object.prototype.hasOwnProperty.call(attrs, k)) e.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(e);
    return e;
  }
  /* items: [{z, cls, dashed, label}] ; R = pixels per unit */
  function drawPlane(svg, items, R, emptyMsg) {
    if (!svg) return;
    while (svg.firstChild) svg.removeChild(svg.firstChild);
    var H = 125;
    svgEl('line', { x1: -H, y1: 0, x2: H, y2: 0, 'class': 'kt-axis' }, svg);
    svgEl('line', { x1: 0, y1: -H, x2: 0, y2: H, 'class': 'kt-axis' }, svg);
    svgEl('circle', { cx: 0, cy: 0, r: R, 'class': 'kt-unit' }, svg);
    var tRe = svgEl('text', { x: H, y: 24, 'text-anchor': 'end' }, svg); tRe.textContent = 'Re';
    var tIm = svgEl('text', { x: 7, y: -H + 12 }, svg); tIm.textContent = 'Im';
    if (emptyMsg) {
      var t = svgEl('text', { x: 0, y: 40, 'text-anchor': 'middle' }, svg); t.textContent = emptyMsg;
      return;
    }
    items.forEach(function (it) {
      var g = svgEl('g', { 'class': it.cls + (it.dashed ? ' dashed' : '') }, svg);
      var x = it.z.re * R, y = -it.z.im * R;
      var L = Math.sqrt(x * x + y * y);
      var ux = L > 0 ? x / L : 1, uy = L > 0 ? y / L : 0;
      if (L < 5) {
        svgEl('circle', { cx: x, cy: y, r: 4 }, g);
      } else {
        var h = Math.min(11, L * 0.6), w = h * 0.5;
        var bx = x - ux * h, by = y - uy * h;
        svgEl('line', { x1: 0, y1: 0, x2: bx, y2: by }, g);
        svgEl('polygon', { points: [x, y, bx - uy * w, by + ux * w, bx + uy * w, by - ux * w].map(function (v) { return v.toFixed(1); }).join(' ') }, g);
      }
      if (it.label) {
        var off = L < 5 ? 0 : 16;
        var lx = x + ux * off + (it.dx || 0), ly = y + uy * off + 5 + (it.dy || 0);
        if (L < 5) ly = y - 10 + (it.dy || 0);
        var half = it.label.length * 4.4;
        lx = Math.max(-132 + half, Math.min(132 - half, lx));
        ly = Math.max(-118, Math.min(130, ly));
        var tt = svgEl('text', { x: lx.toFixed(1), y: ly.toFixed(1), 'text-anchor': 'middle' }, g);
        tt.textContent = it.label;
      }
    });
  }

  function pressOnly(buttons, chosen) {
    buttons.forEach(function (b) { b.setAttribute('aria-pressed', b === chosen ? 'true' : 'false'); });
  }

  /* ==========================================================
     1. Count the dimension
     ========================================================== */
  function initDim() {
    var box = $('kt-dim');
    if (!box) return;
    var CASES = [
      { q: '<strong>Quantum.</strong> The spin of a silver atom (spin ½). A Stern–Gerlach magnet measures \\(S_z\\). What is \\(\\dim\\mathcal H\\)?',
        a: '2',
        why: 'Two mutually exclusive results, \\(S_z = +\\hbar/2\\) or \\(-\\hbar/2\\), so two basis kets \\(|S_z;+\\rangle\\) and \\(|S_z;-\\rangle\\).',
        hint: { '4': '4 is the number of real parameters in a ket (two complex numbers), not the dimension.', 'inf': 'The spin can point in any direction, but every direction is a combination of just two kets.', '3': 'There are three axes, but every spin state is a combination of only the two \\(S_z\\) kets.' } },
      { q: '<strong>Classical.</strong> One particle moving in 3D. How many dimensions does its phase space have?',
        a: '6',
        why: 'Position and momentum, \\((r_x, r_y, r_z, p_x, p_y, p_z)\\): six real numbers. Classical counting is “how many numbers do I need”.',
        hint: { '3': 'Position alone is 3 numbers, but the state also needs the momentum.' } },
      { q: '<strong>Quantum.</strong> The polarisation of a single photon. What is \\(\\dim\\mathcal H\\)?',
        a: '2',
        why: 'A polariser gives two mutually exclusive results: horizontal \\(|H\\rangle\\) or vertical \\(|V\\rangle\\). Diagonal and circular polarisations are combinations of these two.',
        hint: { 'inf': 'The filter can be turned to any angle, but every polarisation is a combination of \\(|H\\rangle\\) and \\(|V\\rangle\\).' } },
      { q: '<strong>Quantum.</strong> A spin-1 particle. Measuring \\(S_z\\) can give \\(+\\hbar\\), \\(0\\) or \\(-\\hbar\\). What is \\(\\dim\\mathcal H\\)?',
        a: '3',
        why: 'Three mutually exclusive outcomes, so three basis kets \\(|S_z;+\\hbar\\rangle, |S_z;0\\rangle, |S_z;-\\hbar\\rangle\\).',
        hint: {} },
      { q: '<strong>Quantum.</strong> The position \\(x\\) of a particle on a line. What is \\(\\dim\\mathcal H\\)?',
        a: 'inf',
        why: 'Position is a continuous degree of freedom: every real number \\(x\\) is a possible result. Infinitely many mutually exclusive outcomes give \\(\\dim\\mathcal H = \\infty\\) (more in Chapter 1.11).',
        hint: { '1': 'One coordinate, yes, but the dimension counts possible <em>results</em>, and \\(x\\) can be any real number.' } },
      { q: '<strong>Classical.</strong> Three particles moving in 3D. How many dimensions does the phase space have?',
        a: '18',
        why: 'Six numbers per particle: \\(6N = 6\\times 3 = 18\\).',
        hint: { '6': 'That is one particle. Each of the three particles needs its own 6 numbers.' } },
      { q: '<strong>Quantum.</strong> The spins of <em>two</em> silver atoms, taken together. The \\(S_z\\) of each atom is measured. What is \\(\\dim\\mathcal H\\)?',
        a: '4',
        why: 'The joint results are \\(({+}{+}),\\ ({+}{-}),\\ ({-}{+}),\\ ({-}{-})\\): four mutually exclusive outcomes, so \\(\\dim\\mathcal H = 2\\times 2 = 4\\). (Composite systems are Axiom 5, later in the course.)',
        hint: { '2': 'Each atom alone has 2 outcomes, but together there are 2 × 2 combinations.' } }
    ];
    var count = $('kt-dim-count'), qEl = $('kt-dim-q'), fb = $('kt-dim-fb'), scoreEl = $('kt-dim-score');
    var next = $('kt-dim-next'), reset = $('kt-dim-reset');
    var buttons = Array.prototype.slice.call($('kt-dim-opts').querySelectorAll('button'));
    var i = 0, score = 0, done = 0, answered = false;

    function show() {
      var c = CASES[i];
      count.textContent = 'System ' + (i + 1) + ' of ' + CASES.length;
      qEl.innerHTML = c.q;
      renderMath(qEl);
      buttons.forEach(function (b) { b.disabled = false; b.classList.remove('kt-ok', 'kt-no'); b.setAttribute('aria-pressed', 'false'); });
      fb.textContent = 'Pick a number on the left.';
      next.disabled = true;
      next.textContent = i === CASES.length - 1 ? 'See your score' : 'Next system →';
      answered = false;
    }
    function updScore() { scoreEl.textContent = 'Score: ' + score + ' / ' + done; }

    buttons.forEach(function (b) {
      b.addEventListener('click', function () {
        if (answered) return;
        answered = true;
        var c = CASES[i], v = b.getAttribute('data-v'), right = v === c.a;
        done++; if (right) score++;
        pressOnly(buttons, b);
        buttons.forEach(function (x) {
          x.disabled = true;
          if (x.getAttribute('data-v') === c.a) x.classList.add('kt-ok');
        });
        if (!right) b.classList.add('kt-no');
        var shown = c.a === 'inf' ? '∞' : c.a;
        fb.innerHTML = (right ? '<strong>Right: ' + shown + '.</strong> ' : '<strong>Not quite: the answer is ' + shown + '.</strong> ' + (c.hint[v] ? c.hint[v] + ' ' : '')) + c.why;
        renderMath(fb);
        updScore();
        next.disabled = false;
      });
    });
    next.addEventListener('click', function () {
      if (i < CASES.length - 1) { i++; show(); return; }
      count.textContent = 'Finished';
      qEl.innerHTML = 'You scored <strong>' + score + ' / ' + CASES.length + '</strong>. ' +
        (score === CASES.length ? 'Perfect! Quantum: count the mutually exclusive outcomes. Classical: count the numbers.' :
          'Remember: in quantum mechanics count the mutually exclusive outcomes, not the numbers in the ket. Press “Start again” to retry.');
      fb.textContent = 'Done.';
      next.disabled = true;
      buttons.forEach(function (x) { x.disabled = true; });
    });
    reset.addEventListener('click', function () { i = 0; score = 0; done = 0; updScore(); show(); });
    updScore();
    show();
  }

  /* ==========================================================
     2. Axiom detective
     ========================================================== */
  function initAxioms() {
    var box = $('kt-ax');
    if (!box) return;
    var Y = true, N = false;
    /* c: [sum closed, multiple closed, null present, rules 1-8 hold], with reasons */
    var CASES = [
      { q: 'All columns \\(\\begin{pmatrix} c_1 \\\\ c_2 \\end{pmatrix}\\) with any complex \\(c_1, c_2\\), and the usual addition and multiplication.',
        ok: ['yes'],
        c: [[Y, 'adding two columns gives a column'], [Y, 'any complex multiple is a column'], [Y, '\\((0, 0)^T\\) is in the set'], [Y, 'ordinary arithmetic']],
        why: 'This is \\(\\mathbb C^2\\), the state space of a spin ½. Every rule holds.' },
      { q: 'Only the <em>normalised</em> columns, those with \\(|c_1|^2 + |c_2|^2 = 1\\).',
        ok: ['sum', 'mult', 'null'],
        c: [[N, '\\((1,0)^T + (0,1)^T = (1,1)^T\\) has length \\(\\sqrt2\\)'], [N, '\\(2\\,(1,0)^T\\) has length 2'], [N, '\\((0,0)^T\\) has length 0, not 1'], [Y, 'they hold whenever both sides are defined']],
        why: 'Normalisation is a convention for writing states, not a vector space. For example \\(|S_z;+\\rangle + |S_z;-\\rangle\\) has length \\(\\sqrt2\\).' },
      { q: 'Columns whose top entry \\(c_1\\) is a real number \\(\\ge 0\\) (the bottom entry \\(c_2\\) may be any complex number).',
        ok: ['mult'],
        c: [[Y, 'two real numbers \\(\\ge 0\\) add to a real number \\(\\ge 0\\)'], [N, '\\(i\\,(1,0)^T = (i,0)^T\\): top entry not real; and \\(-(1,0)^T\\) is missing, so rule 4 (inverses) fails too'], [Y, '\\((0,0)^T\\) has \\(c_1 = 0\\)'], [Y, 'ordinary arithmetic']],
        why: 'Multiplying by \\(-1\\) or by \\(i\\) leaves the set, so it is not closed under multiplication by complex numbers. That also means the inverses \\(-|\\alpha\\rangle\\) are missing.' },
      { q: 'Columns with \\(c_1 + c_2 = 0\\), such as \\((1, -1)^T\\) or \\((2i, -2i)^T\\).',
        ok: ['yes'],
        c: [[Y, '\\((c_1 + d_1) + (c_2 + d_2) = 0 + 0 = 0\\)'], [Y, '\\(a c_1 + a c_2 = a\\cdot 0 = 0\\)'], [Y, '\\(0 + 0 = 0\\)'], [Y, 'ordinary arithmetic']],
        why: 'A line through the origin inside \\(\\mathbb C^2\\) is a vector space of its own (a 1-dimensional subspace). It is the ray of \\(|S_x;-\\rangle \\doteq \\tfrac{1}{\\sqrt2}(1, -1)^T\\) together with the null ket.' },
      { q: 'Columns with \\(c_1 + c_2 = 1\\), such as \\((1, 0)^T\\) or \\((0, 1)^T\\).',
        ok: ['sum', 'mult', 'null'],
        c: [[N, '\\((1,0)^T + (0,1)^T = (1,1)^T\\), and \\(1 + 1 = 2\\)'], [N, '\\(2\\,(1,0)^T\\) gives \\(2 \\neq 1\\)'], [N, '\\(0 + 0 = 0 \\neq 1\\)'], [Y, 'ordinary arithmetic']],
        why: 'A line that misses the origin is not a vector space. Quick test: if the null vector is missing, it cannot be a vector space.' },
      { q: 'All columns in \\(\\mathbb C^2\\) with the usual addition, but a strange multiplication: \\(a\\cdot\\begin{pmatrix} c_1 \\\\ c_2 \\end{pmatrix} = \\begin{pmatrix} a\\,c_1 \\\\ 0 \\end{pmatrix}\\).',
        ok: ['rule'],
        c: [[Y, 'usual addition'], [Y, 'the result is still a column in \\(\\mathbb C^2\\)'], [Y, '\\((0,0)^T\\) is in the set'], [N, '\\(1\\cdot(c_1, c_2)^T = (c_1, 0)^T \\neq (c_1, c_2)^T\\)']],
        why: 'Rule 6, \\(1|\\alpha\\rangle = |\\alpha\\rangle\\), fails: multiplying by 1 wipes out the bottom entry. All the other rules happen to hold.' },
      { q: 'Polynomials \\(p(x) = a + bx + cx^2\\) of degree at most 2, with complex coefficients \\(a, b, c\\).',
        ok: ['yes'],
        c: [[Y, 'a sum of two such polynomials is one'], [Y, 'so is any complex multiple'], [Y, '\\(p(x) = 0\\) is in the set'], [Y, 'ordinary arithmetic']],
        why: 'Vectors do not have to be arrows or columns! This space has dimension 3, with basis \\(1, x, x^2\\).' },
      { q: 'Functions \\(g(x)\\) on \\([a, b]\\) with \\(g(a) = g(b) = 1\\).',
        ok: ['sum', 'mult', 'null'],
        c: [[N, 'a sum of two such functions equals 2 at the ends'], [N, '\\(3g\\) equals 3 at the ends'], [N, '\\(g(x) = 0\\) does not equal 1 at the ends'], [Y, 'ordinary arithmetic']],
        why: 'Compare: the condition \\(g(a) = g(b) = 0\\) <em>does</em> give a vector space. Conditions of that kind come back for the momentum operator in Chapter 1.4.' },
      { q: 'Square-integrable functions on \\([a, b]\\), those with \\(\\int_a^b |h(x)|^2\\,dx \\lt \\infty\\). This set is called \\(L^2[a,b]\\).',
        ok: ['yes'],
        c: [[Y, '\\(|f+g|^2 \\le 2|f|^2 + 2|g|^2\\), so the integral stays finite'], [Y, '\\(\\int|c\\,h|^2 = |c|^2\\int|h|^2\\) is finite'], [Y, '\\(h(x) = 0\\) is in the set'], [Y, 'ordinary arithmetic']],
        why: 'This is the space of wave functions (Chapter 1.12). It is infinite-dimensional.' }
    ];
    var LABELS = ['Sum stays in the set', 'Multiple stays in the set', 'Null vector is in the set', 'Formula rules 1, 2, 5–8 hold'];
    var count = $('kt-ax-count'), qEl = $('kt-ax-q'), fb = $('kt-ax-fb'), scoreEl = $('kt-ax-score'), checks = $('kt-ax-checks');
    var next = $('kt-ax-next'), reset = $('kt-ax-reset');
    var buttons = Array.prototype.slice.call($('kt-ax-opts').querySelectorAll('button'));
    var i = 0, score = 0, done = 0, answered = false;

    function show() {
      var c = CASES[i];
      count.textContent = 'Case ' + (i + 1) + ' of ' + CASES.length;
      qEl.innerHTML = c.q;
      renderMath(qEl);
      buttons.forEach(function (b) { b.disabled = false; b.classList.remove('kt-ok', 'kt-no'); b.setAttribute('aria-pressed', 'false'); });
      checks.innerHTML = '';
      fb.textContent = 'Choose an answer to see the checklist.';
      next.disabled = true;
      next.textContent = i === CASES.length - 1 ? 'See your score' : 'Next case →';
      answered = false;
    }
    function updScore() { scoreEl.textContent = 'Score: ' + score + ' / ' + done; }
    function showChecks(c) {
      checks.innerHTML = c.c.map(function (row, k) {
        return '<div class="check"><span>' + LABELS[k] + '<br><small class="muted">' + row[1] + '</small></span>' +
          (row[0] ? '<b class="ok">✓ yes</b>' : '<b class="no">✗ no</b>') + '</div>';
      }).join('');
      renderMath(checks);
    }

    buttons.forEach(function (b) {
      b.setAttribute('aria-pressed', 'false');
      b.addEventListener('click', function () {
        if (answered) return;
        answered = true;
        var c = CASES[i], v = b.getAttribute('data-v'), right = c.ok.indexOf(v) !== -1;
        done++; if (right) score++;
        pressOnly(buttons, b);
        buttons.forEach(function (x) {
          x.disabled = true;
          if (c.ok.indexOf(x.getAttribute('data-v')) !== -1) x.classList.add('kt-ok');
        });
        if (!right) b.classList.add('kt-no');
        var verdict;
        if (c.ok[0] === 'yes') verdict = right ? '<strong>Right: it is a vector space.</strong> ' : '<strong>Not quite: this one is a vector space.</strong> ';
        else if (v === 'yes') verdict = '<strong>Not quite: this is not a vector space.</strong> ';
        else verdict = right ? '<strong>Right!</strong> ' : '<strong>Not quite: that part is fine.</strong> Look for the ✗ in the checklist. ';
        fb.innerHTML = verdict + c.why;
        renderMath(fb);
        showChecks(c);
        updScore();
        next.disabled = false;
      });
    });
    next.addEventListener('click', function () {
      if (i < CASES.length - 1) { i++; show(); return; }
      count.textContent = 'Finished';
      qEl.innerHTML = 'You scored <strong>' + score + ' / ' + CASES.length + '</strong>. ' +
        (score === CASES.length ? 'Excellent detective work!' : 'Press “Start again” to try the cases once more.');
      checks.innerHTML = '';
      fb.textContent = 'Tip: first check that the null vector is in the set, then try a sum, and a multiple by −1 or by i.';
      next.disabled = true;
      buttons.forEach(function (x) { x.disabled = true; });
    });
    reset.addEventListener('click', function () { i = 0; score = 0; done = 0; updScore(); show(); });
    updScore();
    show();
  }

  /* ==========================================================
     3. Ket and bra lab
     ========================================================== */
  var S2 = Math.SQRT1_2;
  var BETA = {
    'z+': { v: [C(1), C(0)], name: '|S_z;+\\rangle', col: '\\begin{pmatrix} 1 \\\\ 0 \\end{pmatrix}' },
    'z-': { v: [C(0), C(1)], name: '|S_z;-\\rangle', col: '\\begin{pmatrix} 0 \\\\ 1 \\end{pmatrix}' },
    'x+': { v: [C(S2), C(S2)], name: '|S_x;+\\rangle', col: '\\tfrac{1}{\\sqrt2}\\begin{pmatrix} 1 \\\\ 1 \\end{pmatrix}' },
    'x-': { v: [C(S2), C(-S2)], name: '|S_x;-\\rangle', col: '\\tfrac{1}{\\sqrt2}\\begin{pmatrix} 1 \\\\ -1 \\end{pmatrix}' },
    'y+': { v: [C(S2), C(0, S2)], name: '|S_y;+\\rangle', col: '\\tfrac{1}{\\sqrt2}\\begin{pmatrix} 1 \\\\ i \\end{pmatrix}' },
    'y-': { v: [C(S2), C(0, -S2)], name: '|S_y;-\\rangle', col: '\\tfrac{1}{\\sqrt2}\\begin{pmatrix} 1 \\\\ -i \\end{pmatrix}' }
  };

  function initLab() {
    var box = $('kt-lab');
    if (!box) return;
    var r1 = $('kt-r1'), t1 = $('kt-t1'), r2 = $('kt-r2'), t2 = $('kt-t2'), forget = $('kt-forget');
    var betaBtns = Array.prototype.slice.call($('kt-beta').querySelectorAll('button'));
    var beta = 'x+';
    betaBtns.forEach(function (b) { if (b.getAttribute('aria-pressed') === 'true') beta = b.getAttribute('data-b'); });

    function update() {
      var R1 = parseFloat(r1.value), T1 = parseFloat(t1.value), R2 = parseFloat(r2.value), T2 = parseFloat(t2.value);
      $('kt-r1-o').textContent = R1.toFixed(2);
      $('kt-r2-o').textContent = R2.toFixed(2);
      $('kt-t1-o').textContent = Math.round(T1) + '°';
      $('kt-t2-o').textContent = Math.round(T2) + '°';
      var wrong = forget.checked;
      var a = [polar(R1, T1), polar(R2, T2)];
      var n2 = R1 * R1 + R2 * R2, n = Math.sqrt(n2);
      var B = BETA[beta];
      var note = $('kt-lab-note'), naive = $('kt-l-naive');

      tex($('kt-l-beta'), '|\\beta\\rangle = ' + B.name + ' \\doteq ' + B.col);

      /* naive "length" without the conjugate */
      var nv = add(mul(a[0], a[0]), mul(a[1], a[1]));
      naive.hidden = !wrong;
      if (wrong) tex(naive, '\\text{wrong: } a_1^2 + a_2^2 = ' + cTex(nv, 2) + ' \\quad\\text{vs right: } |a_1|^2 + |a_2|^2 = ' + fmt(n2, 2));

      if (n2 < 1e-12) {
        tex($('kt-l-norm'), '\\langle\\alpha|\\alpha\\rangle = |a_1|^2 + |a_2|^2 = 0 \\;\\Rightarrow\\; \\|\\alpha\\| = 0');
        tex($('kt-l-ket'), '|\\tilde\\alpha\\rangle = |\\alpha\\rangle/\\|\\alpha\\| \\text{ is } 0/0\\text{: cannot normalise}');
        tex($('kt-l-bra'), '\\langle\\tilde\\alpha| \\text{ does not exist}');
        tex($('kt-l-ip'), '\\langle\\beta|\\tilde\\alpha\\rangle \\text{ does not exist}');
        $('kt-ov').textContent = '—';
        $('kt-ov-bar').style.width = '0%';
        drawPlane($('kt-plane1'), [], 100, 'null ket');
        drawPlane($('kt-plane2'), [], 100, 'no state');
        note.className = 'widget-note bad';
        note.textContent = 'This is the null ket. Its length is 0, so it cannot be normalised, and it is not a physical state.';
        return;
      }

      var at = [scale(a[0], 1 / n), scale(a[1], 1 / n)];
      var bra = wrong ? at : [conj(at[0]), conj(at[1])];
      tex($('kt-l-norm'), '\\langle\\alpha|\\alpha\\rangle = |a_1|^2 + |a_2|^2 = ' + fmt(R1 * R1, 2) + ' + ' + fmt(R2 * R2, 2) + ' = ' + fmt(n2, 2) +
        ', \\quad \\|\\alpha\\| = ' + fmt(n, 3));
      tex($('kt-l-ket'), '|\\tilde\\alpha\\rangle = \\frac{|\\alpha\\rangle}{\\|\\alpha\\|} \\doteq \\begin{pmatrix} ' + cTex(at[0], 3) + ' \\\\ ' + cTex(at[1], 3) + ' \\end{pmatrix}');
      tex($('kt-l-bra'), (wrong ? '\\text{wrong bra: }' : '') + '\\langle\\tilde\\alpha| \\doteq \\begin{pmatrix} ' + cTex(bra[0], 3) + ' & ' + cTex(bra[1], 3) + ' \\end{pmatrix}' +
        (wrong ? '\\;\\text{(no conjugate)}' : '\\;\\text{(conjugate transpose)}'));

      /* correct inner products */
      var ip = add(mul(conj(B.v[0]), at[0]), mul(conj(B.v[1]), at[1]));   /* <beta|alpha~> */
      var ipr = conj(ip);                                                  /* <alpha~|beta> */
      tex($('kt-l-ip'), '\\langle\\beta|\\tilde\\alpha\\rangle = ' + cTex(ip, 3) + ', \\qquad \\langle\\tilde\\alpha|\\beta\\rangle = ' + cTex(ipr, 3) +
        (wrong ? '\\quad\\text{(done the right way)}' : ''));
      var ov = abs2(ip);
      $('kt-ov').textContent = (ov * 100).toFixed(1) + '%';
      $('kt-ov-bar').style.width = Math.min(100, ov * 100).toFixed(1) + '%';

      /* plane 1: ket components (solid) and bra components (dashed) */
      var items = [];
      for (var k = 0; k < 2; k++) {
        var cls = k === 0 ? 'c1' : 'c2', sub = k === 0 ? '₁' : '₂';
        var same = Math.abs(at[k].im) * 100 < 7 || wrong;
        items.push({ z: bra[k], cls: cls, dashed: true, label: same ? null : 'ã' + sub + (wrong ? '' : '*') });
        items.push({ z: at[k], cls: cls, dashed: false, label: same ? (wrong ? 'ã' + sub : 'ã' + sub + ' = ã' + sub + '*') : 'ã' + sub });
      }
      drawPlane($('kt-plane1'), items, 100);

      /* plane 2: <beta|alpha~> (solid) and <alpha~|beta> (dashed) */
      var sameIp = Math.abs(ip.im) * 100 < 7;
      var tiny = Math.sqrt(ov) * 100 < 5;
      drawPlane($('kt-plane2'), [
        { z: ipr, cls: 'c3', dashed: true, label: sameIp ? null : '⟨α̃|β⟩' },
        { z: ip, cls: 'c3', dashed: false, label: tiny ? '0' : (sameIp ? '⟨β|α̃⟩ = ⟨α̃|β⟩' : '⟨β|α̃⟩') }
      ], 100);

      if (wrong) {
        note.className = 'widget-note bad';
        var nvAbs = Math.sqrt(abs2(nv));
        if (nvAbs < 1e-9) note.textContent = 'Without the conjugate, this non-null ket would get “length²” 0. A length of 0 for a ket that is not the null ket makes no sense.';
        else if (Math.abs(nv.im) > 1e-9) note.textContent = 'Without the conjugate, the “length²” comes out as a complex number. A length must be a real number ≥ 0.';
        else if (nv.re < 0) note.textContent = 'Without the conjugate, the “length²” comes out negative. A length² must be ≥ 0.';
        else note.textContent = 'Here the naive sum happens to look fine because the phases are 0° or 180°, but change a phase and it breaks. The correct rule always uses |aₖ|².';
      } else {
        note.className = 'widget-note';
        if (ov < 1e-6) note.textContent = 'Orthogonal! ⟨β|α̃⟩ = 0: the two states are perfectly distinguishable.';
        else if (ov > 1 - 1e-6) note.textContent = 'Overlap 100%: |α̃⟩ is |β⟩ times a phase, so they lie on the same ray and are the same physical state.';
        else note.textContent = 'The dashed arrows are mirror images of the solid ones across the real axis: that is the complex conjugate (skew symmetry).';
      }
    }

    [r1, t1, r2, t2].forEach(function (s) { s.addEventListener('input', update); });
    forget.addEventListener('change', update);
    betaBtns.forEach(function (b) {
      b.addEventListener('click', function () { beta = b.getAttribute('data-b'); pressOnly(betaBtns, b); update(); });
    });
    Array.prototype.slice.call(box.querySelectorAll('.kt-presets button')).forEach(function (b) {
      b.addEventListener('click', function () {
        var p = b.getAttribute('data-p').split(',');
        r1.value = p[0]; t1.value = p[1]; r2.value = p[2]; t2.value = p[3];
        update();
      });
    });
    update();
  }

  /* ==========================================================
     4. Ray explorer: overall vs relative phase
     ========================================================== */
  function initRay() {
    var box = $('kt-ray');
    if (!box) return;
    var cr = $('kt-cr'), cx = $('kt-cx'), cd = $('kt-cd');
    var PSI0 = [C(0.8), polar(0.6, 60)];

    function setRow(id, p) {
      $(id).textContent = p == null ? '–' : p.toFixed(3);
      $(id + '-bar').style.width = p == null ? '0%' : Math.min(100, p * 100).toFixed(1) + '%';
    }
    function wrap(d) { d = ((d + 180) % 360 + 360) % 360 - 180; return d <= -179.95 ? 180 : d; }

    function update() {
      var r = parseFloat(cr.value), chi = parseFloat(cx.value), del = parseFloat(cd.value);
      $('kt-cr-o').textContent = r.toFixed(2);
      $('kt-cx-o').textContent = Math.round(chi) + '°';
      $('kt-cd-o').textContent = Math.round(del) + '°';
      var c = polar(r, chi);
      var psi = [mul(c, PSI0[0]), mul(c, polar(0.6, 60 + del))];
      var n2 = abs2(psi[0]) + abs2(psi[1]), n = Math.sqrt(n2);
      var note = $('kt-ray-note');

      drawPlane($('kt-plane3'), [
        { z: PSI0[0], cls: 'c1', dashed: true, label: null },
        { z: PSI0[1], cls: 'c2', dashed: true, label: null },
        { z: psi[0], cls: 'c1', dashed: false, label: n2 < 1e-12 ? null : 'ψ₁′' },
        { z: psi[1], cls: 'c2', dashed: false, label: n2 < 1e-12 ? null : 'ψ₂′' }
      ], 60);

      tex($('kt-ray-ket'), '|\\psi\'\\rangle = c\\,|\\psi\\rangle \\doteq \\begin{pmatrix} ' + cTex(psi[0], 3) + ' \\\\ ' + cTex(psi[1], 3) + ' \\end{pmatrix}, \\quad \\|\\psi\'\\| = ' + fmt(n, 3));

      if (n2 < 1e-12) {
        setRow('kt-pz', null); setRow('kt-px', null); setRow('kt-py', null);
        tex($('kt-ray-bloch'), '\\text{null ket: no Bloch angles}');
        note.className = 'widget-note bad';
        note.textContent = 'c = 0 gives the null ket. It is not a physical state, so there are no probabilities at all.';
        return;
      }
      /* probabilities with the normalised ket */
      var pz = abs2(psi[0]) / n2;
      var px = abs2(add(psi[0], psi[1])) / (2 * n2);                    /* <S_x;+| = (1, 1)/sqrt2 */
      var py = abs2(add(psi[0], mul(C(0, -1), psi[1]))) / (2 * n2);     /* <S_y;+| = (1, -i)/sqrt2 */
      setRow('kt-pz', pz); setRow('kt-px', px); setRow('kt-py', py);

      var theta = 2 * Math.acos(Math.min(1, Math.sqrt(abs2(psi[0]) / n2))) * 180 / Math.PI;
      var phi = wrap(argDeg(psi[1]) - argDeg(psi[0]));
      tex($('kt-ray-bloch'), '\\text{Bloch angles: } \\theta = ' + theta.toFixed(1) + '^\\circ, \\quad \\phi = \\arg\\psi_2\' - \\arg\\psi_1\' = ' + phi.toFixed(0) + '^\\circ');

      if (Math.abs(del) > 0.01) {
        note.className = 'widget-note bad';
        note.textContent = 'You changed the relative phase by ' + Math.round(del) + '°. The SG x and SG y chances change, so this is a different physical state. (SG z stays at 0.640, because it only uses the sizes |ψ₁| and |ψ₂|.)';
      } else if (Math.abs(r - 1) > 0.001 || Math.abs(chi) > 0.01) {
        note.className = 'widget-note';
        note.textContent = 'Only an overall factor c: the arrows stretch and turn together, but every chance stays the same. Same ray, same physical state.';
      } else {
        note.className = 'widget-note';
        note.textContent = 'Move r or χ: nothing physical changes. Move δ: the state changes.';
      }
    }
    [cr, cx, cd].forEach(function (s) { s.addEventListener('input', update); });
    $('kt-ray-reset').addEventListener('click', function () { cr.value = 1; cx.value = 0; cd.value = 0; update(); });
    update();
  }

  function init() {
    initDim();
    initAxioms();
    initLab();
    initRay();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
