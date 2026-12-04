/* ==========================================================
   Quantum Wiki — Minigame "Polariser Puzzle"
   Parts:
     1. The game: optical bench with filters (#pz-game, canvas #pz-bench)
        Levels: 1 one filter, 2 hit a target, 3 two filters max,
                4 fewest filters for 50%, 5 mystery filter (photons),
                6 timed round.
        Physics: a photon polarised at theta passes a filter at chi
        with probability cos^2(theta - chi) and leaves polarised at chi.
        Unpolarised light passes the first filter with probability 1/2.
     2. Filter staircase plot (#pz-n, #pz-stair-plot)
     3. Filter <-> spin translator (#pz-chi)
   Plain JavaScript, no libraries.
   ========================================================== */
(function () {
  'use strict';

  function $(id) { return document.getElementById(id); }
  var D2R = Math.PI / 180;
  function col(name) { return (window.QW && QW.color) ? QW.color(name) : '#888'; }
  function cos2(deg) { var c = Math.cos(deg * D2R); return c * c; }
  function mod180(a) { a = a % 180; if (a < 0) a += 180; return a; }
  function snap5(a) { return mod180(Math.round(a / 5) * 5); }
  function angDist(a, b) { var d = Math.abs(mod180(a - b)); return Math.min(d, 180 - d); }
  function rint(n) { return Math.floor(Math.random() * n); }
  function pct(x, d) { return (x * 100).toFixed(d == null ? 1 : d) + '%'; }
  function starStr(n) { var s = ''; for (var i = 0; i < 3; i++) s += i < n ? '★' : '☆'; return s; }
  function tex(el, src) { if (window.QW && QW.tex) QW.tex(el, src, false); else el.textContent = src; }

  /* ============================================================
     1. THE GAME
     ============================================================ */
  var canvas = $('pz-bench');
  if (canvas) initGame();

  function initGame() {
    var STORE = 'qw-polarizer-game-best';
    var best = [0, 0, 0, 0, 0, 0];      // best score per level
    var bestStars = [0, 0, 0, 0, 0, 0];
    try {
      var saved = JSON.parse(localStorage.getItem(STORE) || 'null');
      if (saved && saved.s && saved.p) { bestStars = saved.s.slice(0, 6); best = saved.p.slice(0, 6); }
    } catch (e) { /* storage blocked: fine */ }
    function save() {
      try { localStorage.setItem(STORE, JSON.stringify({ s: bestStars, p: best })); } catch (e) { /* ignore */ }
    }

    /* ---------- levels ---------- */
    // Each element: { a: angle in degrees, fixed: bool, hidden: bool }
    var LEVELS = [
      {
        name: 'Let there be light',
        goal: 'The two grey filters are crossed (0° and 90°), so no light gets out. Turn your filter in the middle to get as much light as possible to the detector.',
        hint: 'Each filter keeps cos² of the angle to the previous one. You need two turns that add up to 90°. Which split makes cos²(a)·cos²(90°−a) biggest?',
        setup: function () { return [fx(0), fr(0), fx(90)]; },
        target: function () { return 'max 25%'; },
        stars: function (T) { return T >= 0.2495 ? 3 : T >= 0.20 ? 2 : T >= 0.05 ? 1 : 0; },
        why: function (T) { return 'Your middle filter gives ' + pct(T) + '. At 45° each step keeps cos²45° = 1/2, so ½ × ½ = 25%. A filter that only absorbs has <em>added</em> light, because it wipes out the old polarisation.'; }
      },
      {
        name: 'Hit the target',
        goal: 'Crossed filters again, one free filter. Make exactly the target percentage reach the detector.',
        hint: 'The light is cos²χ · sin²χ = ¼ sin²(2χ) for a middle filter at χ. Small angles give a little light, 45° gives the most. Two different angles work!',
        setup: function (st) {
          var opts = [15, 20, 25, 30, 35];
          var th = opts[rint(opts.length)];
          st.target = Math.round(100 * cos2(th) * cos2(90 - th));
          st.solution = th;
          return [fx(0), fr(0), fx(90)];
        },
        target: function (st) { return st.target + '%'; },
        stars: function (T, st) { var e = Math.abs(T * 100 - st.target); return e <= 0.5 ? 3 : e <= 1.5 ? 2 : e <= 3 ? 1 : 0; },
        why: function (T, st) { return 'You got ' + pct(T) + ' for a target of ' + st.target + '%. A filter at ' + st.solution + '° or at ' + (90 - st.solution) + '° both work, because cos²χ·sin²χ does not change when χ → 90° − χ.'; }
      },
      {
        name: 'Two filters only',
        goal: 'Crossed filters at 0° and 90°, and two free filters between them. Get as much light through as you can.',
        hint: 'Three turns must add up to 90°. Try making all three turns the same size.',
        setup: function () { return [fx(0), fr(0), fr(0), fx(90)]; },
        target: function () { return 'max 42.2%'; },
        stars: function (T) { return T >= 0.4215 ? 3 : T >= 0.38 ? 2 : T >= 0.25 ? 1 : 0; },
        why: function (T) { return 'You got ' + pct(T) + '. The best is three equal 30° steps: (cos²30°)³ = (3/4)³ = 42.2%. Equal steps beat unequal ones.'; }
      },
      {
        name: 'Fewer is better',
        goal: 'Get at least 50% through the crossed pair. Add as many filters as you need, but the fewer you use, the more stars you get.',
        hint: 'With N equal steps you keep cos^(2N)(90°/N). Two filters give at most 42.2%. How many do you really need? Steps of 20° and 25° are close to 22.5°.',
        maxFree: 8,
        setup: function () { return [fx(0), fr(30), fr(60), fx(90)]; },
        target: function () { return '≥ 50%'; },
        stars: function (T, st, els) {
          if (T < 0.4995) return 0;
          var n = countFree(els);
          return n <= 3 ? 3 : n === 4 ? 2 : 1;
        },
        why: function (T, st, els) { return 'You got ' + pct(T) + ' with ' + countFree(els) + ' filters in between. Three is the least possible: equal 22.5° steps would give cos⁸(22.5°) = 53.1%, and filters at 20°, 45°, 70° give 52.6%.'; }
      },
      {
        name: 'Mystery filter',
        goal: 'A hidden filter (?) sits in front of the detector. Turn your test filter, fire photons, and read the fractions. Then set your guess and press Check. You have 400 photons.',
        hint: 'The fraction that passes is cos²(μ − α), where α is your filter. It cannot tell +δ from −δ, so test at two angles. Shortcut: find the angle where (almost) nothing passes; then μ is 90° away.',
        photonsOnly: true,
        budget: 400,
        setup: function (st) {
          st.mystery = rint(36) * 5;
          st.tally = {};
          return [fr(0), { a: st.mystery, fixed: true, hidden: true }];
        },
        target: function () { return 'find μ'; },
        stars: function () { return 0; },
        why: function () { return ''; }
      },
      {
        name: 'Speed round',
        goal: 'You have 60 seconds. Each puzzle has a first and a last filter at new angles. Turn the middle filter until the detector shows the target (within 1.5%). Press Start round.',
        hint: 'The light is cos²(χ − first) · cos²(last − χ). Always measure each turn from the filter just before.',
        timed: true,
        setup: function (st) { newSpeedPuzzle(st); return st.els; },
        target: function (st) { return st.running ? st.target + '%' : '—'; },
        stars: function () { return 0; },
        why: function () { return ''; }
      }
    ];
    function fx(a) { return { a: a, fixed: true, hidden: false }; }
    function fr(a) { return { a: a, fixed: false, hidden: false }; }
    function countFree(els) { var n = 0; els.forEach(function (e) { if (!e.fixed) n++; }); return n; }

    function newSpeedPuzzle(st) {
      var tries = 0, a0, d, b, th, T, els;
      do {
        a0 = rint(12) * 15;
        var ds = [60, 75, 90, 105, 120];
        d = ds[rint(ds.length)] * (Math.random() < 0.5 ? 1 : -1);
        b = mod180(a0 + d);
        var steps = Math.abs(d) / 5;
        th = mod180(a0 + Math.sign(d) * 5 * (1 + rint(steps - 1)));
        T = cos2(th - a0) * cos2(b - th);
        els = [fx(a0), fr(a0), fx(b)];
        tries++;
      } while ((Math.round(T * 100) < 3 || Math.abs(transmission(els) * 100 - Math.round(T * 100)) < 4) && tries < 50);
      st.target = Math.round(T * 100);
      st.els = els;
      return els;
    }

    /* ---------- state ---------- */
    var lvl = 0, st = {}, els = [], sel = -1, mode = 'beam', done = false;
    var photons = [], flashes = [], queue = 0, lastEmit = 0, raf = 0, lastT = 0;
    var sent = 0, hit = 0, used = 0;
    var timer = { end: 0, raf: 0 };

    function transmission(list) {
      var T = 1;
      for (var i = 1; i < list.length; i++) T *= cos2(list[i].a - list[i - 1].a);
      return T;
    }
    // intensity after element i (relative to after element 0)
    function intensities() {
      var out = [1];
      for (var i = 1; i < els.length; i++) out.push(out[i - 1] * cos2(els[i].a - els[i - 1].a));
      return out;
    }

    /* ---------- level buttons ---------- */
    var levelBox = $('pz-levels');
    LEVELS.forEach(function (L, i) {
      var b = document.createElement('button');
      b.type = 'button';
      b.setAttribute('data-level', i);
      b.innerHTML = (i + 1) + '<small></small>';
      b.setAttribute('aria-label', 'Level ' + (i + 1) + ': ' + L.name);
      b.addEventListener('click', function () { loadLevel(i); });
      levelBox.appendChild(b);
    });
    function updateLevelButtons() {
      var bs = levelBox.querySelectorAll('button');
      var tot = 0, score = 0;
      for (var i = 0; i < bs.length; i++) {
        bs[i].setAttribute('aria-pressed', i === lvl ? 'true' : 'false');
        bs[i].querySelector('small').textContent = starStr(bestStars[i]);
        tot += bestStars[i]; score += best[i];
      }
      $('pz-total').textContent = 'Stars ' + tot + ' / 18 · Score ' + score;
    }

    /* ---------- loading a level ---------- */
    function loadLevel(i) {
      stopTimer();
      var wasPhotonsOnly = !!LEVELS[lvl].photonsOnly;
      lvl = i; st = {}; done = false;
      var L = LEVELS[i];
      els = L.setup(st);
      photons = []; flashes = []; queue = 0; sent = 0; hit = 0; used = 0;
      sel = firstFree();
      if (L.photonsOnly) mode = 'photons';
      else if (mode === 'photons' && (L.timed || wasPhotonsOnly)) mode = 'beam';
      $('pz-lvl-name').textContent = 'Level ' + (i + 1) + ' · ' + L.name;
      $('pz-lvl-goal').textContent = L.goal;
      $('pz-hint').textContent = L.hint;
      $('pz-hint-box').open = false;
      $('pz-overlay').hidden = true;
      $('pz-msg').textContent = '';
      $('pz-msg').className = 'widget-note';
      // which controls
      $('pz-mode-group').hidden = !!L.photonsOnly || !!L.timed;
      $('pz-add').hidden = !L.maxFree;
      $('pz-remove').hidden = !L.maxFree;
      $('pz-guess-group').hidden = !L.photonsOnly;
      $('pz-tally-box').hidden = !L.photonsOnly;
      $('pz-start').hidden = !L.timed;
      $('pz-check').hidden = !!L.timed;
      $('pz-s2-label').textContent = L.photonsOnly ? 'Photons left' : L.timed ? 'Solved' : 'Stars now';
      $('pz-s1-label').textContent = L.timed ? 'Target' : L.photonsOnly ? 'Goal' : 'Target';
      if (L.photonsOnly) { $('pz-guess').value = 90; $('pz-guess-out').textContent = '90°'; }
      if (L.timed) { st.hits = 0; st.running = false; $('pz-main-label').textContent = 'Time left'; }
      else $('pz-main-label').textContent = 'Light reaching the detector';
      setModeButtons();
      updateLevelButtons();
      update();
      startAnim();
    }
    function firstFree() { for (var i = 0; i < els.length; i++) if (!els[i].fixed) return i; return -1; }

    /* ---------- mode ---------- */
    var modeBtns = $('pz-mode').querySelectorAll('button');
    Array.prototype.forEach.call(modeBtns, function (b) {
      b.addEventListener('click', function () { mode = b.getAttribute('data-mode'); setModeButtons(); update(); });
    });
    function setModeButtons() {
      Array.prototype.forEach.call(modeBtns, function (b) { b.setAttribute('aria-pressed', b.getAttribute('data-mode') === mode ? 'true' : 'false'); });
      $('pz-fire-group').hidden = mode !== 'photons';
      $('pz-photon-out').hidden = mode !== 'photons';
    }

    /* ---------- changing angles ---------- */
    function setAngle(i, a) {
      if (i < 0 || i >= els.length || els[i].fixed || done) return;
      a = snap5(a);
      if (els[i].a === a) return;
      els[i].a = a;
      // Photons already past the first filter were counted for the old set-up.
      // Drop them and undo their count, so the measured fractions stay honest.
      photons = photons.filter(function (p) {
        if (p.seg === 0) return true;
        sent = Math.max(0, sent - 1);
        if (st.tally && st.tally[p.t0]) st.tally[p.t0].sent = Math.max(0, st.tally[p.t0].sent - 1);
        return false;
      });
      if (!LEVELS[lvl].photonsOnly) { sent = 0; hit = 0; }   // new set-up: start a fresh count
      if (!LEVELS[lvl].timed) say('');                       // an old "Not yet" no longer applies
      update();
      if (LEVELS[lvl].timed) checkSpeed();
    }
    function selectNext(dir) {
      var n = els.length, i = sel;
      for (var k = 0; k < n; k++) {
        i = (i + dir + n) % n;
        if (!els[i].fixed) { sel = i; update(); return; }
      }
    }

    $('pz-angle').addEventListener('input', function () { setAngle(sel, +this.value); });
    $('pz-minus').addEventListener('click', function () { if (sel >= 0) setAngle(sel, els[sel].a - 5); });
    $('pz-plus').addEventListener('click', function () { if (sel >= 0) setAngle(sel, els[sel].a + 5); });
    $('pz-add').addEventListener('click', function () {
      var L = LEVELS[lvl];
      if (done || countFree(els) >= L.maxFree) return;
      // insert after the selected free filter (or before the last fixed one)
      var at = sel >= 0 ? sel + 1 : els.length - 1;
      if (at > els.length - 1) at = els.length - 1;
      var a = snap5((els[at - 1].a + els[at].a) / 2);
      els.splice(at, 0, fr(a));
      sel = at;
      freshCount();
      update();
    });
    $('pz-remove').addEventListener('click', function () {
      if (done || sel < 0 || els[sel].fixed) return;
      els.splice(sel, 1);
      sel = firstFree();
      freshCount();
      update();
    });
    // the row of filters changed: photons in flight and old counts no longer fit
    function freshCount() { photons = photons.filter(function (p) { return p.seg === 0; }); sent = 0; hit = 0; }
    $('pz-reset').addEventListener('click', function () { loadLevel(lvl); });
    $('pz-guess').addEventListener('input', function () { $('pz-guess-out').textContent = this.value + '°'; });

    canvas.addEventListener('keydown', function (e) {
      var step = e.shiftKey ? 15 : 5;
      if (e.key === 'ArrowLeft') { selectNext(-1); e.preventDefault(); }
      else if (e.key === 'ArrowRight') { selectNext(1); e.preventDefault(); }
      else if (e.key === 'ArrowUp' || e.key === '+' || e.key === '=') { if (sel >= 0) setAngle(sel, els[sel].a + step); e.preventDefault(); }
      else if (e.key === 'ArrowDown' || e.key === '-') { if (sel >= 0) setAngle(sel, els[sel].a - step); e.preventDefault(); }
    });

    /* ---------- geometry ---------- */
    var G = {};
    function layout() {
      var r = canvas.getBoundingClientRect();
      var W = Math.max(200, r.width), H = Math.max(150, r.height);
      var dpr = window.devicePixelRatio || 1;
      if (canvas.width !== Math.round(W * dpr) || canvas.height !== Math.round(H * dpr)) {
        canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
      }
      G.W = W; G.H = H; G.dpr = dpr;
      G.left = Math.min(56, W * 0.12);           // lamp area
      G.right = Math.min(66, W * 0.15);          // detector area
      var n = els.length;
      G.span = W - G.left - G.right;
      G.s = G.span / n;
      G.r = Math.max(13, Math.min(34, G.s * 0.3, H * 0.16));
      G.cy = Math.round(H * 0.42);
      G.xs = els.map(function (e, i) { return G.left + (i + 0.5) * G.s; });
      G.lampX = G.left * 0.45;
      G.detX = W - G.right * 0.55;
    }
    function hitTest(x, y) {
      for (var i = 0; i < els.length; i++) {
        var dx = x - G.xs[i], dy = y - G.cy;
        if (dx * dx + dy * dy <= (G.r + 10) * (G.r + 10)) return i;
      }
      return -1;
    }

    /* ---------- pointer: drag to rotate ---------- */
    var drag = -1;
    function pos(e) { var r = canvas.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; }
    function angleAt(i, p) {
      var a = Math.atan2(-(p.y - G.cy), p.x - G.xs[i]) / D2R;
      return mod180(a);
    }
    canvas.addEventListener('pointerdown', function (e) {
      layout();
      var p = pos(e), i = hitTest(p.x, p.y);
      if (i >= 0 && !els[i].fixed) {
        sel = i; drag = i;
        try { canvas.setPointerCapture(e.pointerId); } catch (er) { /* ignore */ }
        var d = Math.hypot(p.x - G.xs[i], p.y - G.cy);
        if (d > G.r * 0.35) setAngle(i, angleAt(i, p)); else update();
        e.preventDefault();
      }
    });
    canvas.addEventListener('pointermove', function (e) {
      var p = pos(e);
      if (drag >= 0) {
        if (Math.hypot(p.x - G.xs[drag], p.y - G.cy) > 4) setAngle(drag, angleAt(drag, p));
        return;
      }
      var i = hitTest(p.x, p.y);
      canvas.style.cursor = (i >= 0 && !els[i].fixed) ? 'grab' : 'default';
    });
    function endDrag() { drag = -1; }
    canvas.addEventListener('pointerup', endDrag);
    canvas.addEventListener('pointercancel', endDrag);
    // stop the page from scrolling when a touch starts on a free filter
    canvas.addEventListener('touchstart', function (e) {
      if (!e.touches.length) return;
      layout();
      var r = canvas.getBoundingClientRect(), t = e.touches[0];
      var i = hitTest(t.clientX - r.left, t.clientY - r.top);
      if (i >= 0 && !els[i].fixed) e.preventDefault();
    }, { passive: false });

    /* ---------- photons ---------- */
    function fire(n) {
      var L = LEVELS[lvl];
      if (done) return;
      if (L.budget) {
        var left = L.budget - used - queue;
        n = Math.min(n, Math.max(0, left));
        if (n <= 0) { say('No photons left. Set your guess and press Check.', true); return; }
      }
      queue += n;
      startAnim();
    }
    $('pz-fire1').addEventListener('click', function () { fire(1); });
    $('pz-fire10').addEventListener('click', function () { fire(10); });
    $('pz-fire50').addEventListener('click', function () { fire(50); });
    $('pz-clear').addEventListener('click', function () {
      sent = 0; hit = 0; photons = []; queue = 0;
      if (st.tally) st.tally = {};
      update();
    });

    // A photon: x position, seg = index of next element, pol = angle or null (unpolarised)
    function emit() {
      photons.push({ x: G.lampX + 8, seg: 0, pol: null, y: (Math.random() - 0.5) * 6, a0: els[0].a });
      if (LEVELS[lvl].budget) used++;
    }
    function stepPhotons(dt) {
      var speed = Math.max(220, G.W * 0.55) * (queue > 15 ? 1.8 : 1);
      for (var k = photons.length - 1; k >= 0; k--) {
        var p = photons[k];
        p.x += speed * dt;
        if (p.seg < els.length && p.x >= G.xs[p.seg]) {
          var e = els[p.seg];
          var prob = p.pol === null ? 0.5 : cos2(e.a - p.pol);
          if (Math.random() < prob) {
            p.pol = e.a;
            if (p.seg === 0) { sent++; p.t0 = e.a; tallyAdd(e.a, 'sent'); }
            p.seg++;
          } else {
            flashes.push({ x: G.xs[p.seg], y: G.cy + p.y, t: 0, bad: true });
            photons.splice(k, 1);
            continue;
          }
        }
        if (p.seg >= els.length && p.x >= G.detX - 14) {
          hit++;
          tallyAdd(p.t0, 'hit');
          flashes.push({ x: G.detX - 10, y: G.cy + p.y, t: 0, bad: false });
          photons.splice(k, 1);
        }
      }
      for (var j = flashes.length - 1; j >= 0; j--) { flashes[j].t += dt; if (flashes[j].t > 0.45) flashes.splice(j, 1); }
    }
    function tallyAdd(a, what) {
      if (!st.tally) return;
      var row = st.tally[a] || (st.tally[a] = { sent: 0, hit: 0 });
      row[what]++;
    }

    function startAnim() {
      if (raf) return;
      lastT = performance.now();
      raf = requestAnimationFrame(loop);
    }
    function loop(now) {
      raf = 0;
      var dt = Math.min(0.05, (now - lastT) / 1000);
      lastT = now;
      layout();
      if (queue > 0 && now - lastEmit > (queue > 15 ? 35 : 90)) { emit(); queue--; lastEmit = now; }
      stepPhotons(dt);
      draw();
      if (photons.length || flashes.length || queue > 0) {
        updatePhotonText();
        raf = requestAnimationFrame(loop);
      } else {
        updatePhotonText();
      }
    }

    /* ---------- drawing ---------- */
    function draw() {
      layout();
      var ctx = canvas.getContext('2d');
      ctx.setTransform(G.dpr, 0, 0, G.dpr, 0, 0);
      ctx.clearRect(0, 0, G.W, G.H);
      var ink = col('ink'), muted = col('muted'), acc = col('accent'), acc2 = col('accent2'),
        line = col('line'), paper = col('paper'), soft = col('soft'), good = col('good'), bad = col('bad');
      var I = intensities(), cy = G.cy, r = G.r;
      var hiddenFrom = -1;
      for (var h = 0; h < els.length; h++) if (els[h].hidden) { hiddenFrom = h; break; }
      var photonView = mode === 'photons';
      var font = Math.round(Math.max(11, Math.min(13, G.s * 0.22)));

      // beam segments
      var xs = [G.lampX + 10].concat(G.xs).concat([G.detX - 14]);
      for (var sgi = 0; sgi < xs.length - 1; sgi++) {
        var x0 = xs[sgi], x1 = xs[sgi + 1];
        var inten = sgi === 0 ? 1 : I[sgi - 1];
        var hidden = hiddenFrom >= 0 && sgi - 1 >= hiddenFrom;
        if (photonView || hidden) {
          ctx.globalAlpha = 0.35; ctx.strokeStyle = muted; ctx.lineWidth = 1; ctx.setLineDash([4, 4]);
          ctx.beginPath(); ctx.moveTo(x0, cy); ctx.lineTo(x1, cy); ctx.stroke(); ctx.setLineDash([]);
          ctx.globalAlpha = 1;
        } else if (inten > 0.0005) {
          ctx.globalAlpha = 0.12 + 0.75 * inten;
          ctx.fillStyle = sgi === 0 ? acc2 : acc;
          var hh = 4 + 8 * inten;
          ctx.fillRect(x0, cy - hh / 2, x1 - x0, hh);
          ctx.globalAlpha = 1;
        } else {
          ctx.strokeStyle = muted; ctx.lineWidth = 1; ctx.setLineDash([3, 4]);
          ctx.beginPath(); ctx.moveTo(x0, cy); ctx.lineTo(x1, cy); ctx.stroke(); ctx.setLineDash([]);
        }
        // glyph + label below the beam, centred in the gap
        var mx = (x0 + x1) / 2, gy = cy + r + 16;
        if (sgi === 0) {
          drawUnpol(ctx, mx, gy, 8, acc2);
          label(ctx, 'lamp', mx, gy + 22, muted, font);
        } else if (hidden) {
          label(ctx, '?', mx, gy + 4, muted, font + 3);
        } else {
          var aPol = els[sgi - 1].a;
          if (inten > 0.0005 || photonView) drawPol(ctx, mx, gy, Math.min(10, (x1 - x0) * 0.28), aPol, acc);
          label(ctx, photonView ? (sgi === 1 ? '' : pct(inten, 0)) : pct(inten, inten > 0.995 || inten < 0.0005 ? 0 : 1), mx, gy + 22, inten < 0.0005 && !photonView ? bad : ink, font);
        }
      }

      // lamp
      ctx.fillStyle = acc2; ctx.globalAlpha = 0.9;
      ctx.beginPath(); ctx.arc(G.lampX, cy, 9, 0, Math.PI * 2); ctx.fill(); ctx.globalAlpha = 1;
      ctx.strokeStyle = acc2; ctx.lineWidth = 1.5;
      for (var k = 0; k < 8; k++) {
        var t = k * Math.PI / 4;
        ctx.beginPath(); ctx.moveTo(G.lampX + 12 * Math.cos(t), cy + 12 * Math.sin(t)); ctx.lineTo(G.lampX + 16 * Math.cos(t), cy + 16 * Math.sin(t)); ctx.stroke();
      }

      // detector
      var Tfin = I[I.length - 1];
      var dw = 16, dh = Math.min(64, r * 2 + 8);
      ctx.fillStyle = soft; ctx.strokeStyle = ink; ctx.lineWidth = 1.5;
      roundRect(ctx, G.detX - dw / 2, cy - dh / 2, dw, dh, 4); ctx.fill(); ctx.stroke();
      if (!photonView && hiddenFrom < 0 && Tfin > 0.0005) {
        ctx.globalAlpha = Math.min(1, 0.15 + Tfin * 1.6); ctx.fillStyle = acc;
        roundRect(ctx, G.detX - dw / 2 + 3, cy - dh / 2 + 3, dw - 6, dh - 6, 3); ctx.fill(); ctx.globalAlpha = 1;
      }
      label(ctx, 'detector', G.detX, cy + dh / 2 + 14, muted, Math.max(10, font - 1));

      // filters
      for (var i = 0; i < els.length; i++) {
        var e = els[i], x = G.xs[i];
        var free = !e.fixed;
        ctx.fillStyle = e.hidden ? soft : paper;
        ctx.beginPath(); ctx.arc(x, cy, r, 0, Math.PI * 2); ctx.fill();
        ctx.lineWidth = i === sel ? 3.5 : 2;
        ctx.strokeStyle = free ? (i === sel ? acc2 : acc) : muted;
        ctx.stroke();
        if (e.hidden) {
          label(ctx, '?', x, cy + 6, ink, Math.round(r * 0.9));
        } else {
          // axis lines (the hatch)
          ctx.save();
          ctx.beginPath(); ctx.arc(x, cy, r - 2, 0, Math.PI * 2); ctx.clip();
          ctx.translate(x, cy); ctx.rotate(-e.a * D2R);
          ctx.strokeStyle = free ? acc : muted; ctx.globalAlpha = 0.55; ctx.lineWidth = 1.2;
          var gap = Math.max(5, r / 3.2);
          for (var q = -3; q <= 3; q++) { if (q === 0) continue; ctx.beginPath(); ctx.moveTo(-r, q * gap); ctx.lineTo(r, q * gap); ctx.stroke(); }
          ctx.globalAlpha = 1; ctx.lineWidth = 2.6; ctx.strokeStyle = free ? (i === sel ? acc2 : acc) : ink;
          ctx.beginPath(); ctx.moveTo(-r + 2, 0); ctx.lineTo(r - 2, 0); ctx.stroke();
          ctx.restore();
          if (free) { // knob at the axis end
            ctx.fillStyle = i === sel ? acc2 : acc;
            ctx.beginPath(); ctx.arc(x + (r - 2) * Math.cos(e.a * D2R), cy - (r - 2) * Math.sin(e.a * D2R), 4, 0, Math.PI * 2); ctx.fill();
          }
        }
        // angle above
        label(ctx, e.hidden ? (done ? e.a + '°' : 'μ = ?') : e.a + '°', x, cy - r - 8, free ? (i === sel ? acc2 : acc) : muted, font + (free ? 1 : 0), free);
      }

      // photons
      for (var pi = 0; pi < photons.length; pi++) {
        var p = photons[pi];
        ctx.fillStyle = acc2;
        ctx.beginPath(); ctx.arc(p.x, cy + p.y, 3.6, 0, Math.PI * 2); ctx.fill();
        if (p.pol !== null) {
          ctx.strokeStyle = acc2; ctx.lineWidth = 1.5;
          var c = Math.cos(p.pol * D2R) * 7, s = Math.sin(p.pol * D2R) * 7;
          ctx.beginPath(); ctx.moveTo(p.x - c, cy + p.y + s); ctx.lineTo(p.x + c, cy + p.y - s); ctx.stroke();
        }
      }
      for (var fi = 0; fi < flashes.length; fi++) {
        var f = flashes[fi], a = 1 - f.t / 0.45;
        ctx.globalAlpha = Math.max(0, a);
        ctx.strokeStyle = f.bad ? bad : good; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(f.x, f.y, 4 + 10 * f.t / 0.45, 0, Math.PI * 2); ctx.stroke();
        ctx.globalAlpha = 1;
      }

      // timed-level overlay text
      if (LEVELS[lvl].timed && !st.running) {
        label(ctx, done ? 'Round over' : 'Press “Start round”', G.W / 2, 18, acc2, 14, true);
      }
    }
    function label(ctx, txt, x, y, color, size, bold) {
      ctx.fillStyle = color;
      ctx.font = (bold ? '700 ' : '') + size + 'px system-ui, -apple-system, Segoe UI, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(txt, x, y);
    }
    function drawPol(ctx, x, y, L, a, c) {
      var dx = Math.cos(a * D2R) * L, dy = -Math.sin(a * D2R) * L;
      ctx.strokeStyle = c; ctx.fillStyle = c; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(x - dx, y - dy); ctx.lineTo(x + dx, y + dy); ctx.stroke();
      arrowHead(ctx, x + dx, y + dy, Math.atan2(dy, dx));
      arrowHead(ctx, x - dx, y - dy, Math.atan2(-dy, -dx));
    }
    function arrowHead(ctx, x, y, ang) {
      ctx.beginPath(); ctx.moveTo(x, y);
      ctx.lineTo(x - 5 * Math.cos(ang - 0.5), y - 5 * Math.sin(ang - 0.5));
      ctx.lineTo(x - 5 * Math.cos(ang + 0.5), y - 5 * Math.sin(ang + 0.5));
      ctx.closePath(); ctx.fill();
    }
    function drawUnpol(ctx, x, y, L, c) {
      ctx.strokeStyle = c; ctx.lineWidth = 1.6;
      for (var k = 0; k < 4; k++) {
        var t = k * Math.PI / 4;
        ctx.beginPath(); ctx.moveTo(x - L * Math.cos(t), y - L * Math.sin(t)); ctx.lineTo(x + L * Math.cos(t), y + L * Math.sin(t)); ctx.stroke();
      }
    }
    function roundRect(ctx, x, y, w, h, rr) {
      ctx.beginPath();
      ctx.moveTo(x + rr, y); ctx.lineTo(x + w - rr, y); ctx.quadraticCurveTo(x + w, y, x + w, y + rr);
      ctx.lineTo(x + w, y + h - rr); ctx.quadraticCurveTo(x + w, y + h, x + w - rr, y + h);
      ctx.lineTo(x + rr, y + h); ctx.quadraticCurveTo(x, y + h, x, y + h - rr);
      ctx.lineTo(x, y + rr); ctx.quadraticCurveTo(x, y, x + rr, y); ctx.closePath();
    }

    /* ---------- text outputs ---------- */
    function say(msg, badNote) {
      var m = $('pz-msg');
      m.textContent = msg;
      m.className = badNote ? 'widget-note bad' : 'widget-note';
    }
    function update() {
      var L = LEVELS[lvl];
      var T = transmission(els);
      // selected filter controls
      var hasSel = sel >= 0 && !els[sel].fixed;
      $('pz-angle').disabled = !hasSel || done;
      $('pz-minus').disabled = !hasSel || done;
      $('pz-plus').disabled = !hasSel || done;
      if (hasSel) {
        var nFree = 0, idx = 0;
        for (var i = 0; i < els.length; i++) if (!els[i].fixed) { nFree++; if (i === sel) idx = nFree; }
        $('pz-sel-label').textContent = (L.photonsOnly ? 'Your test filter' : 'Selected filter: ' + idx + ' of ' + nFree);
        $('pz-angle').value = els[sel].a;
        $('pz-angle-out').textContent = els[sel].a + '°';
      } else {
        $('pz-sel-label').textContent = 'No filter selected';
      }
      if (L.maxFree) {
        $('pz-add').disabled = done || countFree(els) >= L.maxFree;
        $('pz-remove').disabled = done || !hasSel;
      }
      $('pz-check').disabled = done;

      // main readout
      if (L.timed) {
        $('pz-s1').textContent = st.running ? st.target + '%' : '—';
        $('pz-s2').textContent = String(st.hits || 0);
        $('pz-s2').className = '';
        if (!st.running) { $('pz-main').textContent = done ? '0 s' : '60 s'; $('pz-bar').style.width = done ? '0%' : '100%'; }
        $('pz-readout').title = 'Light now: ' + pct(T);
        if (st.running) say('Light now: ' + pct(T) + '. Target: ' + st.target + '%.');
      } else if (L.photonsOnly) {
        $('pz-main-label').textContent = 'Fraction through the hidden filter';
        var row = st.tally && st.tally[els[0].a];
        $('pz-main').textContent = row && row.sent ? (row.hit / row.sent * 100).toFixed(0) + '%' : '—';
        $('pz-bar').style.width = row && row.sent ? (row.hit / row.sent * 100) + '%' : '0%';
        $('pz-s1').textContent = 'find μ';
        $('pz-s2').textContent = String(L.budget - used);
        $('pz-s2').className = '';
        renderTally();
      } else {
        $('pz-main').textContent = pct(T);
        $('pz-bar').style.width = (T * 100) + '%';
        $('pz-s1').textContent = L.target(st);
        var s = L.stars(T, st, els);
        $('pz-s2').textContent = starStr(s);
        $('pz-s2').className = 'pz-stars-live';
      }
      updatePhotonText();
      if (!raf) draw();
    }
    function updatePhotonText() {
      $('pz-sent').textContent = sent;
      $('pz-hit').textContent = hit;
      var L = LEVELS[lvl];
      if (mode !== 'photons') return;
      var note;
      if (L.photonsOnly) {
        note = 'Each photon either passes the hidden filter or is absorbed. Only the fraction, over many photons, tells you about μ.';
        renderTally();
        $('pz-s2').textContent = String(L.budget - used);
        var row = st.tally && st.tally[els[0].a];
        $('pz-main').textContent = row && row.sent ? (row.hit / row.sent * 100).toFixed(0) + '%' : '—';
        $('pz-bar').style.width = row && row.sent ? (row.hit / row.sent * 100) + '%' : '0%';
      } else {
        var T = transmission(els);
        note = sent ? 'Measured: ' + hit + ' / ' + sent + ' = ' + (hit / sent * 100).toFixed(1) + '%. Malus’s law predicts ' + pct(T) + '. More photons → closer agreement.' :
          'Fire photons. Half of the lamp photons are stopped by the first filter (unpolarised light); we count only those that pass it.';
      }
      $('pz-photon-note').textContent = note;
    }
    function renderTally() {
      if (!st.tally) return;
      var tb = $('pz-tally');
      var keys = Object.keys(st.tally).map(Number).sort(function (a, b) { return a - b; });
      if (!keys.length) { tb.innerHTML = '<tr><td colspan="4">No photons yet.</td></tr>'; return; }
      tb.innerHTML = keys.map(function (k) {
        var r = st.tally[k];
        return '<tr><td>' + k + '°</td><td>' + r.sent + '</td><td>' + r.hit + '</td><td>' + (r.sent ? (r.hit / r.sent).toFixed(2) : '—') + '</td></tr>';
      }).join('');
    }

    /* ---------- checking and winning ---------- */
    $('pz-check').addEventListener('click', function () {
      var L = LEVELS[lvl];
      if (done) return;
      if (L.photonsOnly) {
        if (!used) { say('Fire some test photons first: a guess with no data is just a coin toss.', true); return; }
        var g = +$('pz-guess').value;
        var err = angDist(g, st.mystery);
        var s = err === 0 ? 3 : err <= 5 ? 2 : err <= 15 ? 1 : 0;
        var left = L.budget - used;
        var bonus = s ? Math.floor(left / 4) : 0;
        done = true; queue = 0;
        finish(s, s * 100 + bonus,
          'The hidden filter was at <strong>' + st.mystery + '°</strong>; you guessed ' + g + '° (off by ' + err + '°).' +
          (s ? ' Bonus for ' + left + ' unused photons: +' + bonus + '.' : '') +
          ' Each photon only says “pass” or “no”; the angle hides in the <em>fractions</em> cos²(μ − α).');
        return;
      }
      var T = transmission(els);
      var stars = L.stars(T, st, els);
      if (!stars) {
        say('Not yet: ' + pct(T) + ' reaches the detector. ' + (lvl === 3 && T < 0.4995 ? 'You need at least 50%.' : 'Keep turning! Open the hint if you are stuck.'), true);
        return;
      }
      done = true;
      finish(stars, stars * 100, L.why(T, st, els));
    });

    function finish(stars, score, why) {
      var improved = false;
      if (stars > bestStars[lvl]) { bestStars[lvl] = stars; improved = true; }
      if (score > best[lvl]) { best[lvl] = score; improved = true; }
      if (improved) save();
      updateLevelButtons();
      update();
      var all = bestStars.reduce(function (a, b) { return a + b; }, 0);
      $('pz-ov-title').textContent = stars ? 'Level ' + (lvl + 1) + ' complete!' : 'Level ' + (lvl + 1) + ': not this time';
      $('pz-ov-stars').textContent = starStr(stars);
      $('pz-ov-stars').setAttribute('aria-label', stars + ' of 3 stars');
      $('pz-ov-score').textContent = 'Score this level: ' + score + ' · Total stars: ' + all + ' / 18';
      $('pz-ov-why').innerHTML = why;
      var last = lvl === LEVELS.length - 1;
      $('pz-ov-next').textContent = last ? (all === 18 ? 'Perfect! Start over' : 'Back to level 1') : 'Next level';
      $('pz-ov-retry').textContent = 'Play this level again';
      $('pz-overlay').hidden = false;
      say(stars ? 'Level complete: ' + stars + ' star' + (stars > 1 ? 's' : '') + '.' : 'Round finished.', !stars);
      $('pz-ov-next').focus({ preventScroll: true });
    }
    $('pz-ov-next').addEventListener('click', function () { loadLevel((lvl + 1) % LEVELS.length); });
    $('pz-ov-retry').addEventListener('click', function () { loadLevel(lvl); });

    /* ---------- timed level ---------- */
    $('pz-start').addEventListener('click', function () {
      if (st.running) return;
      done = false; st.hits = 0; st.running = true;
      newSpeedPuzzle(st); els = st.els; sel = 1;
      timer.end = performance.now() + 60000;
      $('pz-start').disabled = true;
      update();
      tick();
    });
    function tick() {
      timer.raf = 0;
      var left = Math.max(0, timer.end - performance.now());
      $('pz-main').textContent = Math.ceil(left / 1000) + ' s';
      $('pz-bar').style.width = (left / 600) + '%';
      if (left <= 0) { endSpeed(); return; }
      timer.raf = requestAnimationFrame(tick);
    }
    function stopTimer() {
      if (timer.raf) cancelAnimationFrame(timer.raf);
      timer.raf = 0;
      if (st.running) st.running = false;
      $('pz-start').disabled = false;
    }
    function checkSpeed() {
      if (!st.running) return;
      var T = transmission(els);
      if (Math.abs(T * 100 - st.target) <= 1.5) {
        st.hits++;
        var prev = st.target;
        newSpeedPuzzle(st); els = st.els; sel = 1;
        update();
        say('Hit! ' + pct(T) + ' for target ' + prev + '%. Next puzzle…');
      }
    }
    function endSpeed() {
      stopTimer();
      done = true;
      var h = st.hits || 0;
      var stars = h >= 8 ? 3 : h >= 5 ? 2 : h >= 3 ? 1 : 0;
      finish(stars, stars * 100 + 25 * h,
        'You solved <strong>' + h + '</strong> puzzle' + (h === 1 ? '' : 's') + ' (3 for ★, 5 for ★★, 8 for ★★★). Bonus: 25 points per puzzle. The trick each time: cos² of the turn from the first filter, times cos² of the turn to the last one.');
    }

    window.addEventListener('resize', function () { if (!raf) draw(); });
    // theme changes: redraw
    var mo = new MutationObserver(function () { if (!raf) draw(); });
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    if (window.matchMedia) {
      var mq = window.matchMedia('(prefers-color-scheme: dark)');
      if (mq.addEventListener) mq.addEventListener('change', function () { if (!raf) draw(); });
    }

    // test hook (read-only view of the game state)
    window.PZ = {
      state: function () { return { level: lvl + 1, angles: els.map(function (e) { return e.a; }), T: transmission(els), sel: sel, done: done, st: st, sent: sent, hit: hit, used: used, best: bestStars.slice() }; },
      load: loadLevel, setAngle: setAngle
    };

    loadLevel(0);
  }

  /* ============================================================
     2. THE FILTER STAIRCASE
     ============================================================ */
  var nSl = $('pz-n');
  if (nSl && window.QW && QW.plot) {
    var TN = function (N) { return N < 1 ? 0 : Math.pow(Math.cos(Math.PI / (2 * N)), 2 * N); };
    var plotN = QW.plot($('pz-stair-plot'), {
      x: [1, 30], y: [0, 1], xLabel: 'N (steps)', yLabel: 'light out', xTicks: 6, yTicks: 4, grid: true,
      series: [
        { f: TN, color: 'accent', width: 2.2, samples: 300 },
        { f: function (N) { return Math.exp(-Math.PI * Math.PI / (4 * N)); }, color: 'accent2', dash: [5, 4], width: 1.6 }
      ],
      points: []
    });
    var updN = function () {
      var N = +nSl.value, T = TN(N);
      $('pz-n-out').textContent = N;
      $('pz-n-big').textContent = (T * 100).toFixed(1) + '%';
      $('pz-n-bar').style.width = (T * 100) + '%';
      $('pz-n-mid').textContent = N - 1;
      $('pz-n-step').textContent = (Math.round(9000 / N) / 100) + '°';
      $('pz-n-keep').textContent = Math.pow(Math.cos(Math.PI / (2 * N)), 2).toFixed(3);
      $('pz-n-note').textContent = N === 1 ? 'N = 1 means the y-filter right after the x-filter: crossed, nothing gets through.' :
        'Filters at ' + (N <= 6 ? Array.from({ length: N }, function (_, k) { return Math.round((k + 1) * 9000 / N) / 100 + '°'; }).join(', ') : (Math.round(9000 / N) / 100) + '°, ' + (Math.round(18000 / N) / 100) + '°, …, 90°') +
        '. Estimate e^(−π²/4N) = ' + (Math.exp(-Math.PI * Math.PI / (4 * N)) * 100).toFixed(1) + '%.';
      plotN.set({ points: [{ x: N, y: T, r: 5, color: 'accent2' }] });
    };
    nSl.addEventListener('input', updN);
    updN();
  }

  /* ============================================================
     3. FILTER <-> SPIN TRANSLATOR
     ============================================================ */
  var chiSl = $('pz-chi');
  if (chiSl) {
    var updChi = function () {
      var c = +chiSl.value, R = 60, cx = 80, cy = 80;
      $('pz-chi-out').textContent = c + '°';
      var dx = R * Math.cos(c * D2R), dy = R * Math.sin(c * D2R);
      var ax = $('pz-chi-axis');
      ax.setAttribute('x1', cx - dx); ax.setAttribute('y1', cy + dy);
      ax.setAttribute('x2', cx + dx); ax.setAttribute('y2', cy - dy);
      $('pz-chi-tip1').setAttribute('cx', cx + dx); $('pz-chi-tip1').setAttribute('cy', cy - dy);
      $('pz-chi-tip2').setAttribute('cx', cx - dx); $('pz-chi-tip2').setAttribute('cy', cy + dy);
      var b = 2 * c * D2R, sx = cx + (R - 2) * Math.sin(b), sy = cy - (R - 2) * Math.cos(b);
      $('pz-spin-vec').setAttribute('x2', sx); $('pz-spin-vec').setAttribute('y2', sy);
      $('pz-spin-tip').setAttribute('cx', sx); $('pz-spin-tip').setAttribute('cy', sy);
      var a = Math.cos(c * D2R), bb = Math.sin(c * D2R);
      if (Math.abs(a) < 1e-12) a = 0;
      if (Math.abs(bb) < 1e-12) bb = 0;
      var f = function (v) { return (v < 0 ? '-' : '') + Math.abs(v).toFixed(3); };
      var src = '|\\chi\\rangle \\leftrightarrow ' + f(a) + '\\,|S_z;+\\rangle ' + (bb < 0 ? '-' : '+') + ' ' + Math.abs(bb).toFixed(3) + '\\,|S_z;-\\rangle';
      tex($('pz-chi-ket'), src);
      $('pz-chi-2').textContent = (2 * c) + '°';
      $('pz-chi-pz').textContent = (a * a).toFixed(3);
      $('pz-chi-px').textContent = ((a + bb) * (a + bb) / 2).toFixed(3);
      var names = { 0: 'x-filter ↔ |S<sub>z</sub>;+⟩ (spin up along z).', 45: 'x′-filter (45°) ↔ |S<sub>x</sub>;+⟩ (spin along +x).', 90: 'y-filter ↔ |S<sub>z</sub>;−⟩ (spin down along z).', 135: 'y′-filter (135°) ↔ |S<sub>x</sub>;−⟩ in the slide’s sign convention (spin along −x).', 180: '180° is the same filter as 0°; the ket only changes sign (a global phase), and the spin is back at +z.' };
      $('pz-chi-note').innerHTML = names[c] || ('P(S<sub>x</sub>+) = (cos χ + sin χ)²/2 = (1 + sin 2χ)/2. Turning the filter by χ turns the spin by 2χ.');
    };
    chiSl.addEventListener('input', updChi);
    updChi();
  }
})();
