/* Quantum Wiki — Chapter 1.6 Measurement: page widgets
   1. Instrument lab   (ms-i-*)  measurement operators, completeness, after-states
   2. POVM checker     (ms-p-*)  E = a I + b·σ, positivity, completeness, sampling
   3. Measure twice    (ms-r-*)  repeatability, projective vs unsharp
   4. Born-rule lab    (ms-l-*)  frequencies → Born probabilities, running average
   5. Filter chain     (ms-f-*)  selective measurements in a row
   Units: spin results in units of ħ/2. */
(function () {
  'use strict';
  var DEG = Math.PI / 180;
  var EPS = 1e-9;

  function $(id) { return document.getElementById(id); }
  function fmt(v, d) {
    if (Math.abs(v) < 0.5 * Math.pow(10, -d)) v = 0; // avoid "-0.000"
    return window.QW && QW.fmt ? QW.fmt(v, d) : v.toFixed(d);
  }
  function tex(el, s) { if (!el) return; if (window.QW && QW.tex) QW.tex(el, s, false); else el.textContent = s; }
  function texAll(root) {
    if (window.renderMathInElement && root) {
      window.renderMathInElement(root, { delimiters: [{ left: '\\(', right: '\\)', display: false }], throwOnError: false });
    }
  }

  /* ---------- complex numbers and 2×2 matrices ---------- */
  function C(re, im) { return [re, im || 0]; }
  function cadd(a, b) { return [a[0] + b[0], a[1] + b[1]]; }
  function cmul(a, b) { return [a[0] * b[0] - a[1] * b[1], a[0] * b[1] + a[1] * b[0]]; }
  function conj(a) { return [a[0], -a[1]]; }
  function abs2(a) { return a[0] * a[0] + a[1] * a[1]; }
  function cscale(a, s) { return [a[0] * s, a[1] * s]; }
  // matrix = [m00, m01, m10, m11], each complex
  function mat(a, b, c, d) { return [C(a), C(b), C(c), C(d)]; }
  function dag(M) { return [conj(M[0]), conj(M[2]), conj(M[1]), conj(M[3])]; }
  function mmul(A, B) {
    return [cadd(cmul(A[0], B[0]), cmul(A[1], B[2])), cadd(cmul(A[0], B[1]), cmul(A[1], B[3])),
            cadd(cmul(A[2], B[0]), cmul(A[3], B[2])), cadd(cmul(A[2], B[1]), cmul(A[3], B[3]))];
  }
  function madd(A, B) { return [cadd(A[0], B[0]), cadd(A[1], B[1]), cadd(A[2], B[2]), cadd(A[3], B[3])]; }
  function mvec(M, v) { return [cadd(cmul(M[0], v[0]), cmul(M[1], v[1])), cadd(cmul(M[2], v[0]), cmul(M[3], v[1]))]; }
  function norm2(v) { return abs2(v[0]) + abs2(v[1]); }
  function inner(u, v) { return cadd(cmul(conj(u[0]), v[0]), cmul(conj(u[1]), v[1])); }

  function cstr(z, d) {
    d = d == null ? 3 : d;
    var tol = 0.5 * Math.pow(10, -d);
    var re = Math.abs(z[0]) < tol ? 0 : z[0], im = Math.abs(z[1]) < tol ? 0 : z[1];
    if (im === 0) return fmt(re, d);
    var ims = fmt(Math.abs(im), d) + 'i';
    if (re === 0) return (im < 0 ? '-' : '') + ims;
    return fmt(re, d) + (im < 0 ? ' - ' : ' + ') + ims;
  }
  function matTex(M, d) {
    return '\\begin{pmatrix}' + cstr(M[0], d) + ' & ' + cstr(M[1], d) + ' \\\\ ' + cstr(M[2], d) + ' & ' + cstr(M[3], d) + '\\end{pmatrix}';
  }
  // ket a|0> + b|1>, with the global phase removed so the first non-zero amplitude is real and positive
  function fixPhase(v) {
    var k = abs2(v[0]) > 1e-12 ? 0 : 1, a = v[k], r = Math.sqrt(abs2(a));
    if (r < 1e-12) return v;
    var ph = [a[0] / r, -a[1] / r];
    return [cmul(v[0], ph), cmul(v[1], ph)];
  }
  function ketTex(v, d) {
    d = d == null ? 3 : d;
    var parts = [], tol = 0.5 * Math.pow(10, -d);
    [0, 1].forEach(function (k) {
      var z = v[k];
      if (Math.sqrt(abs2(z)) < tol) return;
      var s = cstr(z, d), complex = Math.abs(z[0]) >= tol && Math.abs(z[1]) >= tol;
      if (complex) s = '(' + s + ')';
      if (parts.length && s.charAt(0) !== '-') s = '+ ' + s;
      else if (parts.length) s = '- ' + s.slice(1);
      parts.push(s + '|' + k + '\\rangle');
    });
    return parts.length ? parts.join(' ') : '0';
  }
  function stateFromAngles(th, ph) { // th, ph in radians
    return [C(Math.cos(th / 2)), C(Math.sin(th / 2) * Math.cos(ph), Math.sin(th / 2) * Math.sin(ph))];
  }
  function bloch(v) { // Bloch vector of a normalised ket
    var a = v[0], b = v[1], ab = cmul(conj(a), b);
    return [2 * ab[0], 2 * ab[1], abs2(a) - abs2(b)];
  }
  function dot(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }
  function len(a) { return Math.sqrt(dot(a, a)); }

  function segValue(seg, attr) {
    var b = seg.querySelector('button[aria-pressed="true"]');
    return b ? b.getAttribute(attr) : null;
  }
  function bindSeg(seg, attr, cb) {
    seg.addEventListener('click', function (e) {
      var b = e.target.closest('button');
      if (!b || !seg.contains(b) || !b.hasAttribute(attr)) return;
      Array.prototype.forEach.call(seg.querySelectorAll('button[' + attr + ']'), function (x) { x.setAttribute('aria-pressed', x === b ? 'true' : 'false'); });
      cb(b.getAttribute(attr), b);
    });
  }
  function bindSlider(id, fmtFn, cb) {
    var s = $(id), o = $(id + '-out');
    function up() { if (o) o.textContent = fmtFn(parseFloat(s.value)); cb(); }
    s.addEventListener('input', up);
    if (o) o.textContent = fmtFn(parseFloat(s.value));
    return s;
  }
  // set plain text, showing S_z / S_x / S_y with a real subscript
  function setNote(el, text) {
    if (!el) return;
    var h = String(text).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    el.innerHTML = h.replace(/S_([xyz])/g, 'S<sub>$1</sub>');
  }
  function degFmt(v) { return Math.round(v) + '°'; }
  function setBar(el, frac) { if (el) el.style.width = (Math.max(0, Math.min(1, frac)) * 100).toFixed(1) + '%'; }

  /* ========================================================
     1. Instrument lab
     ======================================================== */
  function initInstrument() {
    if (!$('ms-inst')) return;
    var kindSeg = $('ms-i-kind'), aS, tS, pS;
    function update() {
      var kind = segValue(kindSeg, 'data-kind');
      var al = parseFloat(aS.value) * DEG;
      $('ms-i-alpha-row').style.opacity = kind === 'weak' ? '1' : '.4';
      aS.disabled = kind !== 'weak';
      var M0, M1;
      if (kind === 'weak') { M0 = mat(Math.cos(al), 0, 0, Math.sin(al)); M1 = mat(Math.sin(al), 0, 0, Math.cos(al)); }
      else if (kind === 'reset') { M0 = mat(1, 0, 0, 0); M1 = mat(0, 1, 0, 0); }
      else { M0 = mat(1, 0, 0, 0); M1 = mat(0, 0, 0, 0.5); }
      var E0 = mmul(dag(M0), M0), E1 = mmul(dag(M1), M1), S = madd(E0, E1);
      tex($('ms-i-m0'), matTex(M0)); tex($('ms-i-m1'), matTex(M1));
      tex($('ms-i-e0'), matTex(E0)); tex($('ms-i-e1'), matTex(E1));
      tex($('ms-i-sum'), matTex(S));
      var complete = Math.abs(S[0][0] - 1) < EPS && Math.abs(S[3][0] - 1) < EPS && abs2(S[1]) < EPS && abs2(S[2]) < EPS && Math.abs(S[0][1]) < EPS && Math.abs(S[3][1]) < EPS;
      var st = $('ms-i-status');
      st.className = 'ms-status ' + (complete ? 'ok' : 'no');
      st.textContent = complete ? '✓ E₀ + E₁ = 𝕀: a valid measurement.' : '✗ E₀ + E₁ ≠ 𝕀: not a valid measurement.';

      var psi = stateFromAngles(parseFloat(tS.value) * DEG, parseFloat(pS.value) * DEG);
      var v0 = mvec(M0, psi), v1 = mvec(M1, psi), p0 = norm2(v0), p1 = norm2(v1);
      $('ms-i-p0').textContent = fmt(p0, 3); $('ms-i-p1').textContent = fmt(p1, 3); $('ms-i-ps').textContent = fmt(p0 + p1, 3);
      setBar($('ms-i-b0'), p0); setBar($('ms-i-b1'), p1); setBar($('ms-i-bs'), p0 + p1);
      [[v0, p0, 'ms-i-post0', 0], [v1, p1, 'ms-i-post1', 1]].forEach(function (r) {
        var el = $(r[2]);
        if (r[1] < 1e-9) { tex(el, '\\text{outcome } ' + r[3] + '\\text{: never happens}'); return; }
        var after = fixPhase([cscale(r[0][0], 1 / Math.sqrt(r[1])), cscale(r[0][1], 1 / Math.sqrt(r[1]))]);
        var F = abs2(inner(psi, after));
        tex(el, '|\\psi_{\\text{after}}^{(' + r[3] + ')}\\rangle = ' + ketTex(after) + '\\quad \\bigl(|\\langle\\psi|\\psi_{\\text{after}}\\rangle|^2 = ' + fmt(F, 3) + '\\bigr)');
      });
      var note = $('ms-i-note');
      if (!complete) setNote(note, 'The total is ' + fmt(p0 + p1, 3) + ', not 1 (unless the state has no |1⟩ part). Some runs would end with no outcome at all, which is impossible.');
      else if (kind === 'reset') setNote(note, 'Same probabilities as an S_z measurement, but every after-state is |0⟩. The overlap number in brackets shows how much the state changed (1 = unchanged).');
      else setNote(note, 'α = 0° is the ideal S_z measurement (after-states |0⟩ and |1⟩). α = 45° learns nothing (50/50) and leaves the state unchanged (overlap 1). The number in brackets is the overlap with the input state (1 = unchanged).');
    }
    aS = bindSlider('ms-i-alpha', degFmt, update);
    tS = bindSlider('ms-i-theta', degFmt, update);
    pS = bindSlider('ms-i-phi', degFmt, update);
    bindSeg(kindSeg, 'data-kind', update);
    $('ms-i-states').addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b) return;
      tS.value = b.getAttribute('data-t'); pS.value = b.getAttribute('data-p');
      $('ms-i-theta-out').textContent = degFmt(+tS.value); $('ms-i-phi-out').textContent = degFmt(+pS.value);
      update();
    });
    update();
  }

  /* ========================================================
     2. POVM checker   E_k = a_k I + b_k·σ
     ======================================================== */
  function povmSet(name, eta) {
    var s3 = 1 / 3, c = 2 - Math.SQRT2;
    switch (name) {
      case 'proj': return [{ l: '+', a: 0.5, b: [0, 0, 0.5] }, { l: '−', a: 0.5, b: [0, 0, -0.5] }];
      case 'unsharp': return [{ l: '+', a: 0.5, b: [0, 0, eta / 2] }, { l: '−', a: 0.5, b: [0, 0, -eta / 2] }];
      case 'four': return [{ l: '0', a: 0.25, b: [0, 0, 0.25] }, { l: '1', a: 0.25, b: [0, 0, -0.25] }, { l: '+', a: 0.25, b: [0.25, 0, 0] }, { l: '−', a: 0.25, b: [-0.25, 0, 0] }];
      case 'trine': return [0, 120, 240].map(function (g, i) { return { l: String(i + 1), a: s3, b: [s3 * Math.sin(g * DEG), 0, s3 * Math.cos(g * DEG)] }; });
      case 'usd': return [{ l: '“+”', a: c / 2, b: [0, 0, -c / 2] }, { l: '“0”', a: c / 2, b: [-c / 2, 0, 0] }, { l: '?', a: 1 - c, b: [c / 2, 0, c / 2] }];
      case 'bad1': return [{ l: '1', a: 0.5, b: [0, 0, 0.5] }, { l: '2', a: 0.5, b: [0.5, 0, 0] }];
      case 'bad2': return [{ l: '+', a: 0.5, b: [0, 0, 0.7] }, { l: '−', a: 0.5, b: [0, 0, -0.7] }];
    }
    return [];
  }
  function effMat(e) { // a I + bx σx + by σy + bz σz
    return [C(e.a + e.b[2]), C(e.b[0], -e.b[1]), C(e.b[0], e.b[1]), C(e.a - e.b[2])];
  }
  function initPovm() {
    if (!$('ms-povm')) return;
    var setSeg = $('ms-p-set'), eS, tS, pS, freq = null, lastKey = '';
    function current() {
      var name = segValue(setSeg, 'data-set'), eta = parseFloat(eS.value);
      return { name: name, els: povmSet(name, eta), key: name + ':' + eta };
    }
    function update() {
      var cur = current(), els = cur.els;
      if (cur.key !== lastKey) { freq = null; lastKey = cur.key; }
      $('ms-p-eta-row').style.opacity = cur.name === 'unsharp' ? '1' : '.4';
      eS.disabled = cur.name !== 'unsharp';
      var r = [Math.sin(tS.value * DEG) * Math.cos(pS.value * DEG), Math.sin(tS.value * DEG) * Math.sin(pS.value * DEG), Math.cos(tS.value * DEG)];
      var tb = $('ms-p-table').querySelector('tbody');
      tb.innerHTML = '';
      var psd = true, proj = true, sa = 0, sb = [0, 0, 0];
      var Sum = mat(0, 0, 0, 0);
      els.forEach(function (e) {
        var bl = len(e.b), lo = e.a - bl, hi = e.a + bl;
        if (lo < -EPS) psd = false;
        var isP = (Math.abs(e.a - 0.5) < 1e-6 && Math.abs(bl - 0.5) < 1e-6) || (bl < 1e-6 && (Math.abs(e.a) < 1e-6 || Math.abs(e.a - 1) < 1e-6));
        if (!isP) proj = false;
        sa += e.a; sb = [sb[0] + e.b[0], sb[1] + e.b[1], sb[2] + e.b[2]];
        Sum = madd(Sum, effMat(e));
        var tr = document.createElement('tr');
        var td1 = document.createElement('td'); td1.textContent = e.l;
        var td2 = document.createElement('td'); td2.style.minWidth = '0'; tex(td2, matTex(effMat(e), 3));
        var td3 = document.createElement('td'); td3.className = 'num';
        td3.innerHTML = '<span style="color:var(' + (lo < -EPS ? '--bad' : '--ink') + ')">' + fmt(lo, 3) + '</span>, ' + fmt(hi, 3);
        tr.appendChild(td1); tr.appendChild(td2); tr.appendChild(td3); tb.appendChild(tr);
      });
      var complete = Math.abs(sa - 1) < 1e-6 && len(sb) < 1e-6;
      proj = proj && complete && psd;
      $('ms-p-psd').innerHTML = psd ? '<span class="ok">✓ yes</span>' : '<span class="no">✗ no</span>';
      $('ms-p-comp').innerHTML = complete ? '<span class="ok">✓ yes</span>' : '<span class="no">✗ no</span>';
      $('ms-p-proj').innerHTML = proj ? '<span class="ok">yes</span>' : '<span>no</span>';
      tex($('ms-p-sum'), matTex(Sum, 3) + (complete ? ' = \\mathbb{I}' : ' \\neq \\mathbb{I}'));
      var bars = $('ms-p-bars'), html = '', tot = 0;
      els.forEach(function (e, k) {
        var p = e.a + dot(e.b, r); tot += p;
        html += '<div class="state-row"><span>' + e.l + '</span><div class="state-track"><div class="state-fill' + (p < -1e-9 ? ' neg' : '') + '" style="width:' + (Math.min(1, Math.abs(p)) * 100).toFixed(1) + '%"></div></div><output>' + fmt(p, 3) + '</output></div>';
        if (freq) html += '<div class="state-row"><span></span><div class="state-track"><div class="state-fill freq" style="width:' + (freq[k] / freq.n * 100).toFixed(1) + '%"></div></div><output>' + fmt(freq[k] / freq.n, 3) + '</output></div>';
      });
      html += '<div class="state-row"><span>total</span><div class="state-track"><div class="state-fill" style="width:' + (Math.min(1, Math.max(0, tot)) * 100).toFixed(1) + '%"></div></div><output>' + fmt(tot, 3) + '</output></div>';
      bars.innerHTML = html;
      var ok = psd && complete;
      $('ms-p-run').disabled = !ok;
      var note = $('ms-p-note'), msg;
      note.className = 'widget-note' + (ok ? '' : ' bad');
      if (!psd) msg = 'An element has a negative eigenvalue, so some states get a negative “probability”. Try θ = 180°.';
      else if (!complete) msg = 'The elements do not add up to 𝕀, so the “probabilities” do not add up to 1 for every state. Try θ = 0°.';
      else if (cur.name === 'usd') msg = 'Try θ = 0° (|0⟩): outcome “+” never happens. Try θ = 90° (|+⟩): outcome “0” never happens. A named answer is never wrong.';
      else if (cur.name === 'four' || cur.name === 'trine') msg = 'Valid but not projective: ' + els.length + ' outcomes in a 2-dimensional space.';
      else if (cur.name === 'unsharp') msg = 'Each element has eigenvalues (1 ± η)/2. At η = 1 this becomes the projective measurement.';
      else msg = 'Projective: each element is a projector, and P(±) = |⟨S_z;±|ψ⟩|².';
      if (freq) msg += ' Frequencies from ' + freq.n + ' simulated copies.';
      setNote(note, msg);
    }
    function run() {
      var cur = current(), els = cur.els;
      var r = [Math.sin(tS.value * DEG) * Math.cos(pS.value * DEG), Math.sin(tS.value * DEG) * Math.sin(pS.value * DEG), Math.cos(tS.value * DEG)];
      var ps = els.map(function (e) { return Math.max(0, e.a + dot(e.b, r)); });
      var f = els.map(function () { return 0; });
      for (var i = 0; i < 1000; i++) {
        var u = Math.random(), acc = 0, k = 0;
        for (; k < ps.length - 1; k++) { acc += ps[k]; if (u < acc) break; }
        f[k]++;
      }
      f.n = 1000; freq = f; lastKey = cur.key;
      update();
    }
    eS = bindSlider('ms-p-eta', function (v) { return v.toFixed(2); }, update);
    tS = bindSlider('ms-p-theta', degFmt, function () { freq = null; update(); });
    pS = bindSlider('ms-p-phi', degFmt, function () { freq = null; update(); });
    bindSeg(setSeg, 'data-set', update);
    $('ms-p-run').addEventListener('click', run);
    $('ms-p-clear').addEventListener('click', function () { freq = null; update(); });
    update();
  }

  /* ========================================================
     3. Measure twice
     ======================================================== */
  var PROJ = {
    z: [mat(1, 0, 0, 0), mat(0, 0, 0, 1)],
    x: [mat(0.5, 0.5, 0.5, 0.5), mat(0.5, -0.5, -0.5, 0.5)]
  };
  function unsharpOps(ax, eta) { // M± = sqrt((1±η)/2) P± + sqrt((1∓η)/2) P∓
    var P = PROJ[ax], hp = Math.sqrt((1 + eta) / 2), hm = Math.sqrt(Math.max(0, (1 - eta) / 2));
    function comb(a, b) { return P[0].map(function (z, i) { return cadd(cscale(z, a), cscale(P[1][i], b)); }); }
    return [comb(hp, hm), comb(hm, hp)]; // index 0 = '+', 1 = '−'
  }
  function initRepeat() {
    if (!$('ms-rep')) return;
    var tS, eS, a1 = $('ms-r-a1'), a2 = $('ms-r-a2');
    var counts = [0, 0, 0, 0]; // ++, +-, -+, --
    function setup() {
      var th = parseFloat(tS.value) * DEG, eta = parseFloat(eS.value);
      return { psi: [C(Math.cos(th / 2)), C(Math.sin(th / 2))], A: unsharpOps(segValue(a1, 'data-ax'), eta), B: unsharpOps(segValue(a2, 'data-ax'), eta), ax1: segValue(a1, 'data-ax'), ax2: segValue(a2, 'data-ax') };
    }
    function theory(s) {
      var agree = 0;
      for (var m = 0; m < 2; m++) {
        var v = mvec(s.A[m], s.psi), p = norm2(v);
        if (p < 1e-12) continue;
        v = [cscale(v[0], 1 / Math.sqrt(p)), cscale(v[1], 1 / Math.sqrt(p))];
        agree += p * norm2(mvec(s.B[m], v));
      }
      return agree;
    }
    function once(s) {
      var v = mvec(s.A[0], s.psi), p = norm2(v), m = Math.random() < p ? 0 : 1;
      if (m === 1) { v = mvec(s.A[1], s.psi); p = norm2(v); }
      v = [cscale(v[0], 1 / Math.sqrt(p)), cscale(v[1], 1 / Math.sqrt(p))];
      var w = mvec(s.B[0], v), q = norm2(w), n = Math.random() < q ? 0 : 1;
      counts[m * 2 + n]++;
      return { m: m, n: n, mid: v };
    }
    function show() {
      var s = setup(), N = counts[0] + counts[1] + counts[2] + counts[3];
      $('ms-r-pp').textContent = counts[0]; $('ms-r-pm').textContent = counts[1];
      $('ms-r-mp').textContent = counts[2]; $('ms-r-mm').textContent = counts[3];
      $('ms-r-agree').textContent = N ? fmt((counts[0] + counts[3]) / N, 3) : '–';
      $('ms-r-agreeT').textContent = fmt(theory(s), 3);
      var eta = parseFloat(eS.value), note = $('ms-r-note');
      var msg;
      if (s.ax1 === s.ax2 && eta > 0.999) msg = 'Same observable, projective: the second result always repeats the first.';
      else if (s.ax1 === s.ax2) msg = 'Same observable but unsharp (η < 1): the repeat can disagree.';
      else if (eta > 0.999) msg = 'Different observables (S_z and S_x): after the first result the state is an eigenstate of the first observable, so the second result is ± with probability ½ each, whatever the first one was.';
      else msg = 'Different observables and unsharp (η < 1): the first measurement only partly collapses the state, so some of the original state can survive and the second result need not be a fair coin flip (try θ = 90°). Compare the counts table with η = 1.';
      if (s.ax1 !== s.ax2) msg += ' (Here “same result” just means the two signs match.)';
      setNote(note, msg);
    }
    function reset() { counts = [0, 0, 0, 0]; $('ms-r-log').textContent = ''; show(); }
    tS = bindSlider('ms-r-theta', degFmt, reset);
    eS = bindSlider('ms-r-eta', function (v) { return v.toFixed(2); }, reset);
    bindSeg(a1, 'data-ax', reset); bindSeg(a2, 'data-ax', reset);
    $('ms-r-one').addEventListener('click', function () {
      var s = setup(), r = once(s), sg = ['+', '−'];
      var mid = fixPhase(r.mid);
      var terms = [];
      if (Math.abs(mid[0][0]) >= 0.0005) terms.push(fmt(mid[0][0], 3) + '|0⟩');
      if (Math.abs(mid[1][0]) >= 0.0005) terms.push((terms.length ? (mid[1][0] < 0 ? '− ' : '+ ') : (mid[1][0] < 0 ? '−' : '')) + fmt(Math.abs(mid[1][0]), 3) + '|1⟩');
      setNote($('ms-r-log'), 'Last pair: S_' + s.ax1 + ' gave ' + sg[r.m] + ' → state ' + terms.join(' ') + ' → S_' + s.ax2 + ' gave ' + sg[r.n] + '.');
      show();
    });
    $('ms-r-many').addEventListener('click', function () { var s = setup(); for (var i = 0; i < 1000; i++) once(s); $('ms-r-log').textContent = 'Ran 1000 more pairs.'; show(); });
    $('ms-r-reset').addEventListener('click', reset);
    show();
  }

  /* ========================================================
     4. Born-rule lab
     ======================================================== */
  var VIEW_AZ = 30 * DEG, VIEW_EL = 20 * DEG, SPH_R = 92;
  function project(v) {
    var ca = Math.cos(VIEW_AZ), sa = Math.sin(VIEW_AZ), ce = Math.cos(VIEW_EL), se = Math.sin(VIEW_EL);
    var X = -v[0] * sa + v[1] * ca;
    var Y = -v[0] * se * ca - v[1] * se * sa + v[2] * ce;
    return { x: SPH_R * X, y: -SPH_R * Y };
  }
  function svgEl(tag, attrs, parent) {
    var e = document.createElementNS('http://www.w3.org/2000/svg', tag);
    for (var k in attrs) if (Object.prototype.hasOwnProperty.call(attrs, k)) e.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(e);
    return e;
  }
  function drawSphere(svg, r, n, post) {
    while (svg.firstChild) svg.removeChild(svg.firstChild);
    svgEl('circle', { cx: 0, cy: 0, r: SPH_R, 'class': 'outline' }, svg);
    var pts = [];
    for (var i = 0; i <= 72; i++) {
      var t = i * 5 * DEG, q = project([Math.cos(t), Math.sin(t), 0]);
      pts.push((i ? 'L' : 'M') + q.x.toFixed(1) + ' ' + q.y.toFixed(1));
    }
    svgEl('path', { d: pts.join(' '), 'class': 'equator' }, svg);
    [['x', [1, 0, 0]], ['y', [0, 1, 0]], ['z', [0, 0, 1]]].forEach(function (a) {
      var u = a[1], p1 = project(u), p0 = project([-u[0], -u[1], -u[2]]), pl = project([1.18 * u[0], 1.18 * u[1], 1.18 * u[2]]);
      svgEl('line', { x1: p0.x.toFixed(1), y1: p0.y.toFixed(1), x2: p1.x.toFixed(1), y2: p1.y.toFixed(1), 'class': 'ax' }, svg);
      var tx = svgEl('text', { x: pl.x.toFixed(1), y: (pl.y + 4).toFixed(1), 'text-anchor': 'middle', 'font-size': '13' }, svg);
      tx.textContent = a[0]; tx.style.fill = 'var(--muted)';
    });
    var np = project(n), nm = project([-n[0], -n[1], -n[2]]);
    svgEl('line', { x1: nm.x.toFixed(1), y1: nm.y.toFixed(1), x2: np.x.toFixed(1), y2: np.y.toFixed(1), stroke: 'var(--accent)', 'stroke-width': '2.4' }, svg);
    var lp = project([1.12 * n[0], 1.12 * n[1], 1.12 * n[2]]), lm = project([-1.12 * n[0], -1.12 * n[1], -1.12 * n[2]]);
    var t1 = svgEl('text', { x: (lp.x + 13).toFixed(1), y: (lp.y + 5).toFixed(1), 'text-anchor': 'middle', 'font-size': '15', 'font-weight': '700' }, svg); t1.textContent = '+'; t1.style.fill = 'var(--accent)';
    var t2 = svgEl('text', { x: (lm.x + 13).toFixed(1), y: (lm.y + 5).toFixed(1), 'text-anchor': 'middle', 'font-size': '15', 'font-weight': '700' }, svg); t2.textContent = '−'; t2.style.fill = 'var(--accent)';
    var o = project([0, 0, 0]), pt = project(r);
    svgEl('line', { x1: o.x, y1: o.y, x2: pt.x.toFixed(1), y2: pt.y.toFixed(1), 'class': 'vec' }, svg);
    svgEl('circle', { cx: pt.x.toFixed(1), cy: pt.y.toFixed(1), r: 5.5, 'class': 'tip' }, svg);
    if (post) {
      var pp = project(post);
      svgEl('circle', { cx: pp.x.toFixed(1), cy: pp.y.toFixed(1), r: 8, fill: 'none', stroke: 'var(--ink)', 'stroke-width': '2.5' }, svg);
    }
  }
  function initLab() {
    if (!$('ms-lab')) return;
    var tS, pS, ntS, npS, axSeg = $('ms-l-axis'), plot = null;
    var N = 0, Np = 0, sum = 0, last = 0, hist = []; // hist: [N, freq+, avg]
    function dirs() {
      var th = parseFloat(tS.value) * DEG, ph = parseFloat(pS.value) * DEG;
      var r = [Math.sin(th) * Math.cos(ph), Math.sin(th) * Math.sin(ph), Math.cos(th)];
      var ax = segValue(axSeg, 'data-ax'), n;
      if (ax === 'x') n = [1, 0, 0]; else if (ax === 'y') n = [0, 1, 0]; else if (ax === 'z') n = [0, 0, 1];
      else { var a = parseFloat(ntS.value) * DEG, b = parseFloat(npS.value) * DEG; n = [Math.sin(a) * Math.cos(b), Math.sin(a) * Math.sin(b), Math.cos(a)]; }
      return { r: r, n: n, ax: ax };
    }
    function reset() { N = 0; Np = 0; sum = 0; last = 0; hist = []; show(); }
    function shoot(k) {
      var d = dirs(), pp = (1 + dot(d.n, d.r)) / 2;
      var every = Math.max(1, Math.floor((N + k) / 400));
      for (var i = 0; i < k; i++) {
        var plus = Math.random() < pp;
        N++; if (plus) Np++; sum += plus ? 1 : -1; last = plus ? 1 : -1;
        if (N <= 50 || N % every === 0 || i === k - 1) hist.push([N, Np / N, sum / N]);
      }
      if (hist.length > 1200) hist = hist.filter(function (h, j) { return j % 2 === 0 || j === hist.length - 1; });
      show();
    }
    function show() {
      var d = dirs(), nr = dot(d.n, d.r), pp = (1 + nr) / 2;
      $('ms-l-nrow').hidden = d.ax !== 'n';
      $('ms-l-pT').textContent = fmt(pp, 3);
      $('ms-l-eT').textContent = fmt(nr, 3);
      $('ms-l-pM').textContent = N ? fmt(Np / N, 3) : '–';
      $('ms-l-eM').textContent = N ? fmt(sum / N, 3) : '–';
      $('ms-l-cp').textContent = Np; $('ms-l-cm').textContent = N - Np;
      setBar($('ms-l-fp'), N ? Np / N : 0); setBar($('ms-l-fm'), N ? (N - Np) / N : 0);
      var post = last ? (last > 0 ? d.n : [-d.n[0], -d.n[1], -d.n[2]]) : null;
      drawSphere($('ms-l-sphere'), d.r, d.n, post);
      var axName = d.ax === 'n' ? 'n̂' : d.ax;
      $('ms-l-last').textContent = N ? ('N = ' + N + '. Last shot: ' + (last > 0 ? '+ħ/2' : '−ħ/2') + ', so that copy is now |' + axName + ';' + (last > 0 ? '+' : '−') + '⟩. The next shot uses a fresh copy of |ψ⟩.') : 'No shots yet. N = 0.';
      if (window.QW && QW.plot) {
        var xmax = Math.max(10, N);
        var opts = {
          x: [0, xmax], y: [-1, 1], xLabel: 'number of shots N', yLabel: '', xTicks: 4, yTicks: 4, grid: true, legend: true,
          series: [
            { data: hist.map(function (h) { return [h[0], h[1]]; }), color: 'accent', width: 2, label: 'N₊/N' },
            { data: hist.map(function (h) { return [h[0], h[2]]; }), color: 'accent2', width: 2, label: 'average (ħ/2)' }
          ],
          hlines: [{ y: pp, color: 'accent', dash: [5, 4] }, { y: nr, color: 'accent2', dash: [5, 4] }]
        };
        if (!plot) plot = QW.plot($('ms-l-plot'), opts); else plot.set(opts);
      }
    }
    tS = bindSlider('ms-l-theta', degFmt, reset);
    pS = bindSlider('ms-l-phi', degFmt, reset);
    ntS = bindSlider('ms-l-nt', degFmt, reset);
    npS = bindSlider('ms-l-np', degFmt, reset);
    bindSeg(axSeg, 'data-ax', reset);
    [1, 10, 100, 1000].forEach(function (k) { $('ms-l-b' + k).addEventListener('click', function () { shoot(k); }); });
    $('ms-l-reset').addEventListener('click', reset);
    show();
  }

  /* ========================================================
     5. Filter chain
     ======================================================== */
  var ANGLES = [0, 30, 45, 60, 90, 120, 135, 150];
  function dirName(g) { // g = kept spin direction, degrees from +z towards +x
    g = ((g % 360) + 360) % 360;
    if (g === 0) return '|S<sub>z</sub>;+⟩';
    if (g === 180) return '|S<sub>z</sub>;−⟩';
    if (g === 90) return '|S<sub>x</sub>;+⟩';
    if (g === 270) return '|S<sub>x</sub>;−⟩';
    return 'spin up along ' + (g > 180 ? g - 360 : g) + '°';
  }
  function initFilter() {
    if (!$('ms-filt')) return;
    var A = [$('ms-f-a1'), $('ms-f-a2'), $('ms-f-a3')], K = [$('ms-f-k1'), $('ms-f-k2'), $('ms-f-k3')];
    A.forEach(function (sel, i) {
      var html = i ? '<option value="off">no filter</option>' : '';
      ANGLES.forEach(function (g) { html += '<option value="' + g + '">' + g + '°' + (g === 0 ? ' (ẑ)' : g === 90 ? ' (x̂)' : '') + '</option>'; });
      sel.innerHTML = html;
    });
    A[0].value = '0'; A[1].value = '90'; A[2].value = '0'; K[2].value = '-1';
    function update() {
      var frac = 1, prev = null, html = '', active = 0;
      for (var i = 0; i < 3; i++) {
        var v = A[i].value;
        K[i].disabled = v === 'off';
        if (v === 'off') continue;
        active++;
        var g = parseFloat(v) + (K[i].value === '-1' ? 180 : 0), p;
        if (prev === null) p = 0.5; else p = (1 + Math.cos((g - prev) * DEG)) / 2;
        frac *= p; prev = g;
        html += '<li><span>After filter ' + (i + 1) + ': ' + dirName(g) + ' (passes ' + fmt(p, 3) + ')</span><b>' + fmt(frac, 4) + '</b></li>';
      }
      $('ms-f-steps').innerHTML = html;
      $('ms-f-frac').textContent = fmt(frac, 4);
      setBar($('ms-f-bar'), frac);
      var note = $('ms-f-note');
      if (frac < 1e-9) note.textContent = 'Nothing gets through: one filter keeps the spin state orthogonal to the one arriving at it (orthogonal states are mutually exclusive alternatives).';
      else note.textContent = 'The first filter passes half of the random oven atoms and prepares a pure ensemble. Each later filter passes the fraction (1 + cos Δ)/2 = cos²(Δ/2), where Δ is the angle between the arriving spin and the kept direction.';
    }
    A.concat(K).forEach(function (s) { s.addEventListener('change', update); });
    $('ms-f-presets').addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b) return;
      b.getAttribute('data-p').split('|').forEach(function (part, i) { var q = part.split(','); A[i].value = q[0]; K[i].value = q[1]; });
      update();
    });
    update();
  }

  function init() {
    initInstrument(); initPovm(); initRepeat(); initLab(); initFilter();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
