/* Guess the Qubit — a state-tomography minigame.
   A pure qubit (or, in the bonus level, a mixed one) is hidden. Each copy can be
   measured once along X, Y or Z; Born's rule gives +1 with probability (1 + r_k)/2.
   The player estimates <sigma_x>, <sigma_y>, <sigma_z>, places a guess and is
   scored by the fidelity F = (1 + r.g)/2 (pure) or the qubit Uhlmann fidelity
   F = (1 + r.g + sqrt((1-|r|^2)(1-|g|^2)))/2 (mixed). */
(function () {
  'use strict';

  var D2R = Math.PI / 180;
  function $(id) { return document.getElementById(id); }
  function col(n) { return (window.QW && QW.color) ? QW.color(n) : '#888'; }
  function fmt(v, d) { return (window.QW && QW.fmt) ? QW.fmt(v, d) : v.toFixed(d); }
  function dot(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }
  function norm(a) { return Math.sqrt(dot(a, a)); }
  function clamp(x, a, b) { return Math.max(a, Math.min(b, x)); }
  function randDir() {
    var z = 2 * Math.random() - 1, p = 2 * Math.PI * Math.random(), s = Math.sqrt(1 - z * z);
    return [s * Math.cos(p), s * Math.sin(p), z];
  }
  function vecFromAngles(thDeg, phDeg, len) {
    var t = thDeg * D2R, p = phDeg * D2R;
    return [len * Math.sin(t) * Math.cos(p), len * Math.sin(t) * Math.sin(p), len * Math.cos(t)];
  }
  function anglesFromVec(v) {
    var L = norm(v);
    if (L < 1e-12) return { th: 0, ph: 0, len: 0 };
    var th = Math.acos(clamp(v[2] / L, -1, 1)) / D2R;
    var ph = Math.atan2(v[1], v[0]) / D2R;
    if (ph < 0) ph += 360;
    return { th: th, ph: ph, len: L };
  }
  /* Fidelity between two qubit states given by Bloch vectors (|r|,|g| <= 1). */
  function fidelity(r, g) {
    var R = dot(r, r), G = dot(g, g);
    return clamp(0.5 * (1 + dot(r, g) + Math.sqrt(Math.max(0, (1 - R) * (1 - G)))), 0, 1);
  }
  var reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- canvas helper: size from CSS, crisp on HiDPI ---------- */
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
  function arrowHead(g, x0, y0, x1, y1, size) {
    var a = Math.atan2(y1 - y0, x1 - x0), L = Math.hypot(x1 - x0, y1 - y0);
    if (L < 3) return;
    g.beginPath();
    g.moveTo(x1, y1);
    g.lineTo(x1 - size * Math.cos(a - 0.4), y1 - size * Math.sin(a - 0.4));
    g.lineTo(x1 - size * Math.cos(a + 0.4), y1 - size * Math.sin(a + 0.4));
    g.closePath(); g.fill();
  }

  /* =================================================================
     THE GAME
     ================================================================= */
  var LEVELS = [
    { name: 'Level 1 · Warm-up', copies: 240, stars: [0.98, 0.99, 0.995],
      goal: '240 copies. Plenty! Spend about 80 on each axis, press “Aim at my averages”, then lock in.' },
    { name: 'Level 2 · Getting thrifty', copies: 120, stars: [0.96, 0.98, 0.99],
      goal: '120 copies. Half the data, so each average is about 1.4 times noisier.' },
    { name: 'Level 3 · Tight budget', copies: 60, stars: [0.94, 0.97, 0.985],
      goal: '60 copies, 20 per axis: error bars of about ±0.22. Watch them in the chart.' },
    { name: 'Level 4 · Thirty shots', copies: 30, stars: [0.90, 0.95, 0.975],
      goal: '30 copies. Every single result now moves an average by almost 0.1.' },
    { name: 'Level 5 · A dozen copies', copies: 12, stars: [0.80, 0.90, 0.95],
      goal: '12 copies, 4 per axis. Luck starts to matter a lot.' },
    { name: 'Level 6 · Three copies only', copies: 3, stars: [0.55, 0.75, 0.90],
      goal: '3 copies. Each result only says which half of the sphere is more likely. Choose wisely!' },
    { name: 'Bonus · Mixed-up beam', copies: 300, stars: [0.97, 0.985, 0.993], mixed: true,
      goal: '300 copies of a MIXED state: its arrow is shorter than 1. Set the direction AND the length (slider, or click in the side view: distance from the centre sets the length).' }
  ];
  var KEY = 'qw-guess-qubit-v1';
  var AX = ['X', 'Y', 'Z'];

  var S = {
    lvl: 0, r: [0, 0, 1], recipe: null,
    n: [0, 0, 0], plus: [0, 0, 0], left: 0, log: [],
    th: 90, ph: 0, len: 1, batch: 1,
    revealed: false, anim: 1, F: null, view: 25
  };
  var best = loadBest();

  function loadBest() {
    try { var s = JSON.parse(localStorage.getItem(KEY) || '{}'); return (s && typeof s === 'object') ? s : {}; }
    catch (e) { return {}; }
  }
  function saveBest() { try { localStorage.setItem(KEY, JSON.stringify(best)); } catch (e) { /* storage blocked: progress just is not kept */ } }

  /* stars are judged on F rounded to 3 decimals, i.e. on exactly the number shown to the player */
  function starsFor(lv, F) { var Fr = Math.round(1000 * F) / 1000, s = 0; lv.stars.forEach(function (t) { if (Fr >= t - 1e-9) s++; }); return s; }
  function starText(k) { return '★★★'.slice(0, k) + '☆☆☆'.slice(0, 3 - k); }

  function avgs() { return [0, 1, 2].map(function (k) { return S.n[k] ? (2 * S.plus[k] - S.n[k]) / S.n[k] : 0; }); }
  function guessVec() { return vecFromAngles(S.th, S.ph, LEVELS[S.lvl].mixed ? S.len : 1); }

  /* ---------- new round ---------- */
  function newRound(lvl) {
    if (lvl != null) S.lvl = lvl;
    var lv = LEVELS[S.lvl];
    if (lv.mixed) {
      // a mixture of two random pure states: rho = w1|psi1><psi1| + w2|psi2><psi2|
      // redraw until the mixture is clearly mixed (0.3 <= |r| <= 0.8), so the length really matters
      var r1, r2, w, tries = 0;
      do {
        r1 = randDir(); r2 = randDir(); w = 0.55 + 0.3 * Math.random();
        S.r = [0, 1, 2].map(function (k) { return w * r1[k] + (1 - w) * r2[k]; });
        tries++;
      } while ((norm(S.r) < 0.3 || norm(S.r) > 0.8) && tries < 500);
      S.recipe = [{ w: w, r: r1 }, { w: 1 - w, r: r2 }];
    } else {
      S.recipe = null;
      S.r = randDir();
    }
    S.n = [0, 0, 0]; S.plus = [0, 0, 0]; S.log = []; S.left = lv.copies;
    S.revealed = false; S.anim = 1; S.F = null;
    S.th = 90; S.ph = 0; S.len = 1;
    $('gq-overlay').hidden = true;
    $('gq-len-row').hidden = !lv.mixed;
    $('gq-true-key').hidden = true; $('gq-true-key2').hidden = true;
    $('gq-lvl-name').textContent = lv.name;
    $('gq-lvl-goal').textContent = lv.goal + ' Stars at F ≥ ' + lv.stars.map(function (t) { return fmt(t, 3); }).join(' / ') + '.';
    $('gq-fid').textContent = '?';
    msg('A new hidden state is in the box. Measure some copies!');
    paintLevels(); syncSliders(); setEnabled(); paintAll();
  }

  /* ---------- measuring ---------- */
  function measure(axis) {
    if (S.revealed) { msg('This round is over. Press “New hidden state” or pick a level.'); return; }
    if (S.left <= 0) { msg('No copies left. Place your guess and press “Lock in guess”.'); return; }
    var k = Math.min(S.batch, S.left), got = [0, 0];
    for (var i = 0; i < k; i++) {
      var p;
      if (S.recipe) {
        // two layers of chance: which pure state this copy came from, then Born's rule for it
        var comp = Math.random() < S.recipe[0].w ? S.recipe[0] : S.recipe[1];
        p = 0.5 * (1 + comp.r[axis]);
      } else p = 0.5 * (1 + S.r[axis]);
      var v = Math.random() < p ? 1 : -1;
      S.n[axis]++; if (v > 0) { S.plus[axis]++; got[0]++; } else got[1]++;
      S.log.unshift({ a: axis, v: v, fresh: true });
    }
    S.left -= k;
    if (S.log.length > 60) S.log.length = 60;
    msg('Measured ' + k + (k === 1 ? ' copy' : ' copies') + ' along ' + AX[axis] + ': ' +
      (k === 1 ? (got[0] ? '+1' : '−1') : got[0] + ' × (+1), ' + got[1] + ' × (−1)') +
      '. ' + (S.left ? S.left + ' left.' : 'That was the last copy: now aim and lock in.'));
    setEnabled(); paintAll(true);
  }

  /* ---------- guess controls ---------- */
  function syncSliders() {
    $('gq-th').value = Math.round(S.th); $('gq-th-out').textContent = Math.round(S.th) + '°';
    $('gq-ph').value = Math.round(S.ph) % 360; $('gq-ph-out').textContent = (Math.round(S.ph) % 360) + '°';
    $('gq-len').value = S.len.toFixed(2); $('gq-len-out').textContent = S.len.toFixed(2);
  }
  function setGuess(th, ph, len) {
    if (S.revealed) return;
    S.th = clamp(th, 0, 180);
    S.ph = ((ph % 360) + 360) % 360;
    if (len != null) S.len = clamp(len, 0, 1);
    syncSliders(); paintGuess();
  }
  function aim() {
    if (S.revealed) return;
    var a = avgs();
    if (!S.n[0] && !S.n[1] && !S.n[2]) { msg('Measure some copies first: there are no averages to aim at yet.'); return; }
    var an = anglesFromVec(a);
    if (an.len < 1e-9) { msg('Your averages are all exactly 0, so they point nowhere. Measure a few more copies.'); return; }
    var mixed = LEVELS[S.lvl].mixed;
    setGuess(an.th, an.ph, mixed ? Math.min(1, an.len) : null);
    var missing = [0, 1, 2].filter(function (k) { return !S.n[k]; }).map(function (k) { return AX[k]; });
    msg('Aimed at your averages: θ = ' + Math.round(S.th) + '°, φ = ' + Math.round(S.ph) + '°' +
      (mixed ? ', length ' + S.len.toFixed(2) : '') + '.' +
      (missing.length ? ' (You have not measured ' + missing.join(' or ') + ', so that average counts as 0.)' : '') +
      (!mixed && an.len > 1.0001 ? ' Your data vector had length ' + an.len.toFixed(2) + ' > 1, which no state allows, so only its direction was used.' : ''));
  }

  /* ---------- lock in and reveal ---------- */
  var rafId = 0, revealTimer = 0;
  function lockIn() {
    if (S.revealed) return;
    var g = guessVec();
    S.F = fidelity(S.r, g);
    S.revealed = true;
    setEnabled();
    $('gq-true-key').hidden = false; $('gq-true-key2').hidden = false;
    msg('Revealing the hidden state…');
    var t0 = performance.now(), dur = reduceMotion ? 0 : 1100, done = false;
    cancelAnimationFrame(rafId); clearTimeout(revealTimer);
    function step(now) {
      if (done) return;
      var t = dur ? clamp((now - t0) / dur, 0, 1) : 1;
      S.anim = 1 - Math.pow(1 - t, 3);
      $('gq-fid').textContent = fmt(S.F * S.anim, 3);
      paintAll(false);
      if (t < 1) rafId = requestAnimationFrame(step); else { done = true; finish(); }
    }
    S.anim = 0;
    rafId = requestAnimationFrame(step);
    // safety net: if animation frames are paused (background tab), still finish the round
    revealTimer = setTimeout(function () {
      if (done || !S.revealed) return;
      cancelAnimationFrame(rafId); done = true; S.anim = 1; paintAll(false); finish();
    }, dur + 400);
  }
  function finish() {
    var lv = LEVELS[S.lvl], F = S.F, st = starsFor(lv, F), pts = Math.round(1000 * F);
    var key = String(S.lvl), prev = best[key], isBest = !prev || pts > prev.pts;
    if (isBest) { best[key] = { pts: pts, stars: Math.max(st, prev ? prev.stars : 0) }; saveBest(); }
    else if (st > prev.stars) { prev.stars = st; saveBest(); }
    $('gq-fid').textContent = fmt(F, 3);
    paintLevels(); paintTotal();

    var g = guessVec(), a = avgs();
    var delta = Math.acos(clamp(dot(S.r, g) / Math.max(1e-12, norm(S.r) * norm(g)), -1, 1)) / D2R;
    var allCleared = LEVELS.every(function (l, i) { return best[i] && best[i].stars >= 1; });
    var allStars = LEVELS.every(function (l, i) { return best[i] && best[i].stars >= 3; });
    var title = st === 3 ? 'Spot on!' : st === 2 ? 'Great reconstruction!' : st === 1 ? 'Level complete' : 'Not quite: try again';
    if (st >= 1 && allStars) title = 'Perfect tomographer! All 21 stars';
    else if (st >= 1 && allCleared) title = 'Every level cleared!';
    $('gq-ov-title').textContent = title;
    var sEl = $('gq-ov-stars');
    sEl.innerHTML = '';
    for (var i = 0; i < 3; i++) { var sp = document.createElement('span'); sp.textContent = i < st ? '★' : '☆'; sEl.appendChild(sp); }
    sEl.setAttribute('aria-label', st + ' of 3 stars');
    $('gq-ov-score').innerHTML = 'Fidelity <strong>F = ' + fmt(F, 3) + '</strong> → <strong>' + pts + ' points</strong>' +
      (isBest ? ' <span class="pill">new best</span>' : ' (best ' + prev.pts + ')') +
      '<br><span class="smalltext">Stars at ' + lv.stars.map(function (t) { return fmt(t, 3); }).join(' / ') + '</span>';

    var rows = [['Your averages', a], ['Your guess', g], ['Hidden state', S.r]];
    $('gq-ov-table').innerHTML = rows.map(function (rw) {
      return '<tr><td>' + rw[0] + '</td>' + rw[1].map(function (x) { return '<td>' + fmt(x, 2) + '</td>'; }).join('') + '</tr>';
    }).join('');

    var ketEl = $('gq-ov-ket'), tex;
    if (!S.recipe) {
      var an = anglesFromVec(S.r);
      var c = Math.cos(an.th * D2R / 2), s = Math.sin(an.th * D2R / 2);
      tex = '\\begin{gathered}|\\psi\\rangle = ' + c.toFixed(3) + '\\,|0\\rangle + e^{i\\,' + Math.round(an.ph) + '^\\circ}\\,' + s.toFixed(3) +
        '\\,|1\\rangle \\\\ (\\theta=' + Math.round(an.th) + '^\\circ,\\ \\varphi=' + Math.round(an.ph) + '^\\circ)\\end{gathered}';
    } else {
      var p = S.recipe.map(function (cmp) { var q = anglesFromVec(cmp.r); return Math.round(cmp.w * 100) + '\\%\\ (\\theta=' + Math.round(q.th) + '^\\circ,\\varphi=' + Math.round(q.ph) + '^\\circ)'; });
      var L = norm(S.r);
      tex = '\\begin{gathered}\\text{recipe: }' + p.join(' \\\\ +\\ ') + ' \\\\ |\\mathbf r| = ' + L.toFixed(2) + ',\\ \\operatorname{Tr}\\rho^2 = ' + ((1 + L * L) / 2).toFixed(2) + '\\end{gathered}';
    }
    if (window.QW && QW.tex) QW.tex(ketEl, tex, true); else ketEl.textContent = tex;

    // what went wrong / right: biggest deviation in units of error bars
    var worst = -1, wz = 0;
    [0, 1, 2].forEach(function (k) {
      if (!S.n[k]) return;
      var z = Math.abs(a[k] - S.r[k]) * Math.sqrt(S.n[k]);
      if (z > wz) { wz = z; worst = k; }
    });
    var why = 'Your arrow was ' + Math.round(delta) + '° from the hidden one' +
      (S.recipe ? '' : ', so F = cos²(' + Math.round(delta) + '°/2) = ' + fmt(F, 3)) + '. ';
    var unused = [0, 1, 2].filter(function (k) { return !S.n[k]; });
    if (unused.length) why += 'You never measured ' + unused.map(function (k) { return AX[k]; }).join(' or ') + ', so that direction was a pure guess. ';
    else if (worst >= 0) why += 'Your least lucky average was ⟨σ' + 'xyz'[worst] + '⟩: ' + wz.toFixed(1) + ' error bars (1/√n) from the truth' + (wz > 2 ? ', a really unlucky run.' : wz > 1 ? ', ordinary bad luck.' : ', well within the noise.') + ' ';
    if (S.left > 0) why += 'You left ' + S.left + ' copies unused: more data means smaller error bars. ';
    if (S.recipe) {
      var L2 = norm(S.r), gl = norm(g);
      why += 'The hidden arrow had length ' + L2.toFixed(2) + ', yours ' + gl.toFixed(2) + '. A full-length arrow in the right direction would have scored ' + fmt(fidelity(S.r, S.r.map(function (x) { return x / L2; })), 3) + '.';
    }
    $('gq-ov-why').textContent = why;
    $('gq-ov-next').textContent = S.lvl === LEVELS.length - 1 ? 'Back to level 1' : 'Next level';
    $('gq-overlay').hidden = false;
    msg('Round over: F = ' + fmt(F, 3) + ', ' + st + (st === 1 ? ' star.' : ' stars.'));
    try { $('gq-ov-next').focus({ preventScroll: true }); } catch (e) { $('gq-ov-next').focus(); }
    var card = document.querySelector('#gq-overlay .gq-card');
    if (card && card.scrollIntoView) {
      var rc = card.getBoundingClientRect();
      if (rc.top < 0 || rc.bottom > window.innerHeight) card.scrollIntoView({ block: 'nearest', behavior: reduceMotion ? 'auto' : 'smooth' });
    }
  }

  /* ---------- painting ---------- */
  function msg(t) { $('gq-msg').textContent = t; }
  function setEnabled() {
    var off = S.revealed || S.left <= 0;
    ['gq-mx', 'gq-my', 'gq-mz'].forEach(function (id) { $(id).disabled = off; });
    $('gq-lock').disabled = S.revealed; $('gq-aim').disabled = S.revealed;
    ['gq-th', 'gq-ph', 'gq-len'].forEach(function (id) { $(id).disabled = S.revealed; });
  }
  function paintLevels() {
    var box = $('gq-levels');
    if (!box.children.length) {
      LEVELS.forEach(function (lv, i) {
        var b = document.createElement('button');
        b.type = 'button'; b.setAttribute('data-l', i);
        b.addEventListener('click', function () { cancelAnimationFrame(rafId); newRound(i); });
        box.appendChild(b);
      });
    }
    Array.prototype.forEach.call(box.children, function (b, i) {
      var bs = best[i] ? best[i].stars : 0;
      b.innerHTML = (LEVELS[i].mixed ? 'Bonus' : 'Level ' + (i + 1)) + '<small>' + (best[i] ? starText(bs) : '') + '</small>';
      b.setAttribute('aria-pressed', i === S.lvl ? 'true' : 'false');
      b.setAttribute('aria-label', (LEVELS[i].mixed ? 'Bonus level' : 'Level ' + (i + 1)) + ', ' + LEVELS[i].copies + ' copies' + (best[i] ? ', best ' + bs + ' stars' : ''));
    });
  }
  function paintTotal() {
    var st = 0, pts = 0;
    LEVELS.forEach(function (l, i) { if (best[i]) { st += best[i].stars; pts += best[i].pts; } });
    $('gq-total').textContent = 'Stars ' + st + ' / ' + (3 * LEVELS.length) + ' · Score ' + pts;
  }
  function paintCopies() {
    var lv = LEVELS[S.lvl];
    $('gq-left').textContent = S.left;
    $('gq-left-label').textContent = (S.left === 1 ? 'copy' : 'copies') + ' left of ' + lv.copies;
    $('gq-left-bar').style.width = (100 * S.left / lv.copies) + '%';
  }
  function paintLog() {
    var box = $('gq-log');
    box.innerHTML = '';
    if (!S.log.length) { var e = document.createElement('span'); e.className = 'smalltext'; e.style.color = 'var(--muted)'; e.textContent = 'No copies measured yet.'; box.appendChild(e); return; }
    S.log.forEach(function (it) {
      var c = document.createElement('span');
      c.className = 'gq-chip' + (it.v < 0 ? ' minus' : '') + (it.fresh ? ' new' : '');
      c.textContent = AX[it.a] + (it.v > 0 ? '+' : '−');
      box.appendChild(c);
      it.fresh = false;
    });
  }
  function paintTally() {
    var a = avgs();
    $('gq-tally').innerHTML = [0, 1, 2].map(function (k) {
      var n = S.n[k];
      return '<tr><td>' + AX[k] + '</td><td>' + n + '</td><td>' + S.plus[k] + '</td><td>' + (n - S.plus[k]) + '</td><td>' +
        (n ? fmt(a[k], 2) + ' ± ' + fmt(1 / Math.sqrt(n), 2) : '–') + '</td></tr>';
    }).join('');
  }

  var avgPlot = null;
  function paintAvg() {
    var cv = $('gq-avg');
    if (!window.QW || !QW.plot) return;
    var a = avgs(), g = guessVec(), bars = [], series = [], points = [];
    [0, 1, 2].forEach(function (k) {
      if (S.n[k]) {
        bars.push({ x: k, y: a[k], w: 0.42, color: 'muted', alpha: 0.45 });
        var e = 1 / Math.sqrt(S.n[k]), lo = Math.max(-1.1, a[k] - e), hi = Math.min(1.1, a[k] + e);
        series.push({ data: [[k, lo], [k, hi]], color: 'muted', width: 2 });
        series.push({ data: [[k - 0.1, lo], [k + 0.1, lo]], color: 'muted', width: 2 });
        series.push({ data: [[k - 0.1, hi], [k + 0.1, hi]], color: 'muted', width: 2 });
      }
      series.push({ data: [[k - 0.3, g[k]], [k + 0.3, g[k]]], color: 'accent', width: 3 });
      if (S.revealed) points.push({ x: k + 0.3, y: S.r[k] * S.anim + g[k] * (1 - S.anim), r: 6, color: 'accent2' });
    });
    var opts = { x: [-0.6, 2.6], y: [-1.1, 1.1], xTicks: [0, 1, 2], yTicks: [-1, -0.5, 0, 0.5, 1],
      xFormat: function (v) { return '⟨σ' + ('xyz'[Math.round(v)] || '') + '⟩'; },
      bars: bars, series: series, points: points, hlines: [] };
    if (!avgPlot) avgPlot = QW.plot(cv, opts); else avgPlot.set(opts);
  }

  /* ---------- Bloch sphere (projected 3D) ---------- */
  function project(view, el) {
    var a = view * D2R, e = el * D2R, ca = Math.cos(a), sa = Math.sin(a), ce = Math.cos(e), se = Math.sin(e);
    return function (v) {
      var fwd = v[0] * ca + v[1] * sa;
      return { u: -v[0] * sa + v[1] * ca, v: v[2] * ce - fwd * se, d: fwd * ce + v[2] * se };
    };
  }
  function paintBloch() {
    var cv = $('gq-bloch'), P = prep(cv);
    if (!P) return;
    var g = P.g, w = P.w, h = P.h, R = Math.min(w * 0.36, h * 0.40), cx = w / 2, cy = h / 2 + 4;
    var pr = project(S.view, 18);
    function sc(v) { var q = pr(v); return [cx + R * q.u, cy - R * q.v, q.d]; }
    var line = col('line'), muted = col('muted'), ink = col('ink');
    // sphere outline
    g.strokeStyle = muted; g.lineWidth = 1.2; g.globalAlpha = 0.7;
    g.beginPath(); g.arc(cx, cy, R, 0, 2 * Math.PI); g.stroke(); g.globalAlpha = 1;
    // equator and a meridian (front solid, back dashed)
    function ring(fn) {
      for (var i = 0; i < 72; i++) {
        var p0 = sc(fn(i / 72 * 2 * Math.PI)), p1 = sc(fn((i + 1) / 72 * 2 * Math.PI));
        g.globalAlpha = (p0[2] + p1[2]) / 2 >= 0 ? 0.8 : 0.3;
        g.beginPath(); g.moveTo(p0[0], p0[1]); g.lineTo(p1[0], p1[1]); g.stroke();
      }
      g.globalAlpha = 1;
    }
    g.strokeStyle = muted; g.lineWidth = 1;
    ring(function (t) { return [Math.cos(t), Math.sin(t), 0]; });
    g.strokeStyle = line;
    ring(function (t) { return [Math.sin(t), 0, Math.cos(t)]; });
    ring(function (t) { return [0, Math.sin(t), Math.cos(t)]; });
    // axes
    g.strokeStyle = muted; g.fillStyle = ink; g.lineWidth = 1;
    [[1, 0, 0, 'x'], [0, 1, 0, 'y'], [0, 0, 1, 'z']].forEach(function (ax) {
      var p = sc([ax[0] * 1.18, ax[1] * 1.18, ax[2] * 1.18]), m = sc([-ax[0], -ax[1], -ax[2]]);
      g.setLineDash([3, 3]); g.beginPath(); g.moveTo(m[0], m[1]); g.lineTo(p[0], p[1]); g.stroke(); g.setLineDash([]);
      g.textAlign = 'center'; g.textBaseline = 'middle';
      var q = sc([ax[0] * 1.3, ax[1] * 1.3, ax[2] * 1.3]);
      g.fillText(ax[3], q[0], q[1]);
    });
    g.fillStyle = muted;
    var top = sc([0, 0, 1]), bot = sc([0, 0, -1]);
    g.textAlign = 'left'; g.fillText('|0⟩', top[0] + 8, top[1] - 6); g.fillText('|1⟩', bot[0] + 8, bot[1] + 8);

    var o = sc([0, 0, 0]);
    function arrow(v, color, width) {
      var p = sc(v);
      // drop line to the equatorial plane for depth
      var f = sc([v[0], v[1], 0]);
      g.strokeStyle = color; g.globalAlpha = 0.45; g.lineWidth = 1; g.setLineDash([3, 3]);
      g.beginPath(); g.moveTo(p[0], p[1]); g.lineTo(f[0], f[1]); g.lineTo(o[0], o[1]); g.stroke(); g.setLineDash([]); g.globalAlpha = 1;
      g.strokeStyle = color; g.fillStyle = color; g.lineWidth = width;
      g.beginPath(); g.moveTo(o[0], o[1]); g.lineTo(p[0], p[1]); g.stroke();
      arrowHead(g, o[0], o[1], p[0], p[1], 10);
    }
    // data point (from averages)
    if (S.n[0] + S.n[1] + S.n[2] > 0) {
      var dp = sc(avgs());
      g.strokeStyle = muted; g.lineWidth = 2;
      g.beginPath(); g.arc(dp[0], dp[1], 5, 0, 2 * Math.PI); g.stroke();
    }
    arrow(guessVec(), col('accent'), 3);
    if (S.revealed) arrow(S.r.map(function (x) { return x * S.anim; }), col('accent2'), 3);
    g.fillStyle = muted; g.textAlign = 'left'; g.textBaseline = 'bottom';
    g.fillText('drag sideways to turn', 8, h - 6);
  }

  /* ---------- the two flat views ---------- */
  function viewGeom(cv) {
    var P = prep(cv);
    if (!P) return null;
    P.R = Math.min(P.w, P.h) / 2 - 16; P.cx = P.w / 2; P.cy = P.h / 2;
    return P;
  }
  function drawDisc(P, hLabelL, hLabelR, vLabelT, vLabelB) {
    var g = P.g, muted = col('muted');
    g.strokeStyle = muted; g.lineWidth = 1.2;
    g.beginPath(); g.arc(P.cx, P.cy, P.R, 0, 2 * Math.PI); g.stroke();
    g.setLineDash([3, 3]); g.globalAlpha = 0.7;
    g.beginPath(); g.moveTo(P.cx - P.R, P.cy); g.lineTo(P.cx + P.R, P.cy); g.moveTo(P.cx, P.cy - P.R); g.lineTo(P.cx, P.cy + P.R); g.stroke();
    g.setLineDash([]); g.globalAlpha = 1;
    g.fillStyle = muted; g.font = '11px ' + getComputedStyle(document.body).fontFamily;
    g.textBaseline = 'middle';
    g.textAlign = 'right'; g.fillText(hLabelR, P.w - 1, P.cy - 9);
    g.textAlign = 'left'; g.fillText(hLabelL, 1, P.cy - 9);
    g.textAlign = 'center'; g.fillText(vLabelT, P.cx + 14, 7); g.fillText(vLabelB, P.cx + 14, P.h - 7);
  }
  function dotAt(g, x, y, color, filled, r) {
    g.beginPath(); g.arc(x, y, r || 5, 0, 2 * Math.PI);
    if (filled) { g.fillStyle = color; g.fill(); } else { g.strokeStyle = color; g.lineWidth = 2; g.stroke(); }
  }
  function vline(g, P, x, y, color, width) {
    g.strokeStyle = color; g.fillStyle = color; g.lineWidth = width;
    g.beginPath(); g.moveTo(P.cx, P.cy); g.lineTo(x, y); g.stroke();
    arrowHead(g, P.cx, P.cy, x, y, 8);
  }
  function paintTop() {
    var P = viewGeom($('gq-top'));
    if (!P) return;
    var g = P.g;
    drawDisc(P, '−x', '+x', '+y', '−y');
    if (S.n[0] + S.n[1] + S.n[2] > 0) { var a = avgs(); dotAt(g, P.cx + P.R * a[0], P.cy - P.R * a[1], col('muted'), false, 4); }
    var gv = guessVec();
    vline(g, P, P.cx + P.R * gv[0], P.cy - P.R * gv[1], col('accent'), 2.5);
    if (S.revealed) { var t = S.r.map(function (x) { return x * S.anim; }); vline(g, P, P.cx + P.R * t[0], P.cy - P.R * t[1], col('accent2'), 2.5); }
  }
  function paintSide() {
    var P = viewGeom($('gq-side'));
    if (!P) return;
    var g = P.g, ph = S.ph * D2R, e = [Math.cos(ph), Math.sin(ph), 0];
    drawDisc(P, 'φ+180°', 'φ = ' + Math.round(S.ph) + '°', '+z', '−z');
    if (S.n[0] + S.n[1] + S.n[2] > 0) { var a = avgs(); dotAt(g, P.cx + P.R * dot(a, e), P.cy - P.R * a[2], col('muted'), false, 4); }
    var len = LEVELS[S.lvl].mixed ? S.len : 1, th = S.th * D2R;
    vline(g, P, P.cx + P.R * len * Math.sin(th), P.cy - P.R * len * Math.cos(th), col('accent'), 2.5);
    if (S.revealed) {
      var t = S.r.map(function (x) { return x * S.anim; });
      vline(g, P, P.cx + P.R * dot(t, e), P.cy - P.R * t[2], col('accent2'), 2.5);
    }
  }
  function paintGuess() {
    var gv = guessVec();
    $('gq-gvec').textContent = '(' + gv.map(function (x) { return fmt(x, 2); }).join(', ') + ')';
    paintAvg(); paintBloch(); paintTop(); paintSide();
  }
  function paintAll(withLog) {
    paintCopies(); paintTally(); paintTotal();
    if (withLog !== false) paintLog();
    paintGuess();
  }

  /* ---------- input wiring ---------- */
  function initGame() {
    if (!$('gq-game')) return;
    $('gq-mx').addEventListener('click', function () { measure(0); });
    $('gq-my').addEventListener('click', function () { measure(1); });
    $('gq-mz').addEventListener('click', function () { measure(2); });
    Array.prototype.forEach.call($('gq-batch').querySelectorAll('button'), function (b) {
      b.addEventListener('click', function () {
        S.batch = +b.getAttribute('data-n');
        Array.prototype.forEach.call($('gq-batch').querySelectorAll('button'), function (o) { o.setAttribute('aria-pressed', o === b ? 'true' : 'false'); });
      });
    });
    $('gq-th').addEventListener('input', function () { setGuess(+this.value, S.ph); });
    $('gq-ph').addEventListener('input', function () { setGuess(S.th, +this.value); });
    $('gq-len').addEventListener('input', function () { setGuess(S.th, S.ph, +this.value); });
    $('gq-aim').addEventListener('click', aim);
    $('gq-lock').addEventListener('click', function () {
      if (S.left > 0 && !S.revealed) msg('Locking in with ' + S.left + ' copies unused…');
      lockIn();
    });
    $('gq-new').addEventListener('click', function () { cancelAnimationFrame(rafId); newRound(); });
    $('gq-ov-next').addEventListener('click', function () { newRound((S.lvl + 1) % LEVELS.length); });
    $('gq-ov-retry').addEventListener('click', function () { newRound(); });
    $('gq-ov-close').addEventListener('click', function () {
      $('gq-overlay').hidden = true;
      msg('Compare your arrow (teal) with the hidden one (orange). Press “New hidden state” to play again.');
      $('gq-new').focus();
    });
    $('gq-reset-all').addEventListener('click', function () {
      best = {}; try { localStorage.removeItem(KEY); } catch (e) { /* ignore */ }
      paintLevels(); paintTotal(); msg('All progress has been reset.');
    });

    // keyboard shortcuts inside the game box
    $('gq-game').addEventListener('keydown', function (ev) {
      if (ev.ctrlKey || ev.metaKey || ev.altKey) return;
      var k = ev.key, tag = (ev.target.tagName || '').toLowerCase();
      if (k === 'x' || k === 'X') { measure(0); ev.preventDefault(); }
      else if (k === 'y' || k === 'Y') { measure(1); ev.preventDefault(); }
      else if (k === 'z' || k === 'Z') { measure(2); ev.preventDefault(); }
      else if (k === 'Enter' && tag !== 'button' && tag !== 'input' && !S.revealed) { lockIn(); ev.preventDefault(); }
    });

    // Bloch sphere: drag sideways to turn; arrow keys too
    var bl = $('gq-bloch'), drag = null;
    bl.addEventListener('pointerdown', function (e) { drag = { x: e.clientX, v: S.view }; bl.style.cursor = 'grabbing'; try { bl.setPointerCapture(e.pointerId); } catch (er) { /* ignore */ } });
    bl.addEventListener('pointermove', function (e) { if (!drag) return; S.view = drag.v - (e.clientX - drag.x) * 0.6; paintBloch(); });
    function endDrag() { drag = null; bl.style.cursor = ''; }
    bl.addEventListener('pointerup', endDrag); bl.addEventListener('pointercancel', endDrag);
    bl.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowLeft') { S.view += 10; paintBloch(); e.preventDefault(); }
      else if (e.key === 'ArrowRight') { S.view -= 10; paintBloch(); e.preventDefault(); }
    });

    // flat views: click or drag to set the guess
    function local(cv, e) {
      var r = cv.getBoundingClientRect(), R = Math.min(r.width, r.height) / 2 - 16;
      return { x: (e.clientX - r.left - r.width / 2) / R, y: -(e.clientY - r.top - r.height / 2) / R };
    }
    function onTop(e) {
      var p = local($('gq-top'), e);
      if (Math.hypot(p.x, p.y) < 0.04) return;
      setGuess(S.th, Math.atan2(p.y, p.x) / D2R);
    }
    function onSide(e) {
      var p = local($('gq-side'), e), hh = p.x, ph = S.ph;
      var rad = Math.hypot(hh, p.y);
      if (rad < 0.04) return;
      if (hh < 0) { hh = -hh; ph += 180; }
      setGuess(Math.atan2(hh, p.y) / D2R, ph, LEVELS[S.lvl].mixed ? Math.min(1, rad) : null);
    }
    [['gq-top', onTop], ['gq-side', onSide]].forEach(function (pair) {
      var cv = $(pair[0]), down = false;
      cv.addEventListener('pointerdown', function (e) { down = true; try { cv.setPointerCapture(e.pointerId); } catch (er) { /* ignore */ } pair[1](e); });
      cv.addEventListener('pointermove', function (e) { if (down) pair[1](e); });
      cv.addEventListener('pointerup', function () { down = false; });
      cv.addEventListener('pointercancel', function () { down = false; });
    });
    $('gq-top').addEventListener('keydown', function (e) {
      if (e.key === 'ArrowLeft') { setGuess(S.th, S.ph + 5); e.preventDefault(); }
      else if (e.key === 'ArrowRight') { setGuess(S.th, S.ph - 5); e.preventDefault(); }
    });
    $('gq-side').addEventListener('keydown', function (e) {
      if (e.key === 'ArrowUp') { setGuess(S.th - 5, S.ph); e.preventDefault(); }
      else if (e.key === 'ArrowDown') { setGuess(S.th + 5, S.ph); e.preventDefault(); }
    });

    // redraw custom canvases on resize and theme change
    if (window.ResizeObserver) {
      var ro = new ResizeObserver(function () { paintBloch(); paintTop(); paintSide(); });
      ['gq-bloch', 'gq-top', 'gq-side'].forEach(function (id) { ro.observe($(id)); });
    }
    var redraw = function () { paintBloch(); paintTop(); paintSide(); };
    if (window.MutationObserver) new MutationObserver(redraw).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    if (window.matchMedia) { var mq = window.matchMedia('(prefers-color-scheme: dark)'); if (mq.addEventListener) mq.addEventListener('change', redraw); }

    newRound(0);
  }

  /* =================================================================
     SMALL WIDGET: watch an average settle (1/sqrt(n) funnel)
     ================================================================= */
  function initConverge() {
    if (!$('gq-cv-plot') || !window.QW || !QW.plot) return;
    var STATES = [
      { r: [0, 0, 1], note: 'The state |0⟩: Bloch vector r = (0, 0, 1).' },
      { r: [1, 0, 0], note: 'The state |+⟩: Bloch vector r = (1, 0, 0).' },
      { r: vecFromAngles(60, 45, 1), note: 'A tilted state, θ = 60°, φ = 45°: r = (0.61, 0.61, 0.50).' }
    ];
    var C = { s: 2, a: 2, n: 0, plus: 0, pts: [] }, MAXN = 20000;
    var plot = QW.plot($('gq-cv-plot'), { x: [0, 1], y: [-1.05, 1.05], xLabel: 'copies n (log scale)', yLabel: 'average',
      yTicks: [-1, -0.5, 0, 0.5, 1], legend: true, series: [] });
    function truth() { return STATES[C.s].r[C.a]; }
    function reset() { C.n = 0; C.plus = 0; C.pts = []; paint(); }
    function add(k) {
      if (C.n >= MAXN) { $('gq-cv-note').textContent = 'That is enough copies for this demo (' + MAXN + '). Press Reset.'; return; }
      k = Math.min(k, MAXN - C.n);
      var p = 0.5 * (1 + truth());
      for (var i = 0; i < k; i++) {
        if (Math.random() < p) C.plus++;
        C.n++;
        if (C.n <= 300 || C.n % Math.ceil(C.n / 300) === 0) C.pts.push([Math.log10(C.n), (2 * C.plus - C.n) / C.n]);
      }
      paint();
    }
    function paint() {
      var r = truth(), xmax = Math.max(1, Math.ceil(Math.log10(Math.max(10, C.n)) - 1e-9));
      var mean = C.n ? (2 * C.plus - C.n) / C.n : null;
      plot.set({
        x: [0, xmax], xTicks: Array.apply(null, { length: xmax + 1 }).map(function (_, i) { return i; }),
        xFormat: function (v) { return String(Math.round(Math.pow(10, v))); },
        hlines: [{ y: r, color: 'accent2', dash: [6, 4], width: 1.6 }],
        series: [
          { f: function (x) { return r + 1 / Math.sqrt(Math.pow(10, x)); }, color: 'muted', width: 1.4, dash: [4, 4], label: 'truth ± 1/√n' },
          { f: function (x) { return r - 1 / Math.sqrt(Math.pow(10, x)); }, color: 'muted', width: 1.4, dash: [4, 4] },
          { data: C.pts, color: 'accent', width: 2, label: 'your running average' }
        ],
        points: mean == null ? [] : [{ x: Math.log10(C.n), y: mean, r: 5, color: 'accent' }]
      });
      $('gq-cv-n').textContent = C.n;
      $('gq-cv-mean').textContent = mean == null ? '–' : fmt(mean, 3);
      $('gq-cv-true').textContent = fmt(r, 2);
      $('gq-cv-err').textContent = C.n ? fmt(Math.sqrt((1 - r * r) / C.n), 3) : '–';
      $('gq-cv-state-note').textContent = STATES[C.s].note;
      if (!C.n) { $('gq-cv-note').textContent = 'Press a button to start measuring.'; return; }
      var dev = Math.abs(mean - r), e1 = 1 / Math.sqrt(C.n);
      var t = 'After ' + C.n + (C.n === 1 ? ' copy' : ' copies') + ' the average is off by ' + fmt(dev, 3) + '; the funnel half-width is 1/√n = ' + fmt(e1, 3) + '. ';
      if (Math.abs(1 - r * r) < 1e-9) t += 'This state is an eigenstate of the chosen axis: every copy gives the same result, so the spread is exactly zero.';
      else t += dev <= e1 ? 'Inside the funnel, as expected most of the time.' : 'Outside the funnel: it happens now and then. Keep measuring.';
      $('gq-cv-note').textContent = t;
    }
    function segWire(id, attr, set) {
      Array.prototype.forEach.call($(id).querySelectorAll('button'), function (b) {
        b.addEventListener('click', function () {
          set(+b.getAttribute(attr));
          Array.prototype.forEach.call($(id).querySelectorAll('button'), function (o) { o.setAttribute('aria-pressed', o === b ? 'true' : 'false'); });
          reset();
        });
      });
    }
    segWire('gq-cv-state', 'data-s', function (v) { C.s = v; });
    segWire('gq-cv-axis', 'data-a', function (v) { C.a = v; });
    [1, 10, 100, 1000].forEach(function (k) { $('gq-cv-' + k).addEventListener('click', function () { add(k); }); });
    $('gq-cv-reset').addEventListener('click', reset);
    paint();
  }

  function init() { initGame(); initConverge(); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
