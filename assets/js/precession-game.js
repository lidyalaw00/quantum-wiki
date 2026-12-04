/* ==========================================================
   Quantum Wiki — Minigame "Spin Pilot"
   Parts:
     1. The game (#sp-game, canvas #sp-sphere): steer a spin 1/2 on the
        Bloch sphere with field pulses. A pulse along n for a time t is
        the rotation D(n, phi) = exp(-i S.n phi / hbar), phi = omega t,
        i.e. the 2x2 matrix cos(phi/2) I - i sin(phi/2) n.sigma.
        Levels: 1 tip over (y only), 2 pi pulse, 3 only x and z,
        4 free precession (z only), 5 random target in 2 pulses,
        6 spin echo (5 spins, z pulses act with each spin's own speed),
        7 live steering (hold buttons, 90 deg/s, 30 s clock),
        8 bonus 4pi (interferometer I = (1 + Re<psi0|U|psi0>)/2).
        Fidelity F = |<target|psi>|^2 = (1 + a.r)/2.
     2. Precession lab (#sp-lab-...): <S> for H = omega S_z,
        omega = eB/m_e = 1.75882e11 rad/s per tesla.
     3. Neutron interferometer (#sp-int-...): I = cos^2(phi/4).
   Plain JavaScript, no libraries.
   ========================================================== */
(function () {
  'use strict';

  function $(id) { return document.getElementById(id); }
  var D2R = Math.PI / 180;
  var OMEGA_PER_T_PS = 0.175882;          /* omega in rad/ps for B = 1 T (e/m_e = 1.75882e11 C/kg) */
  function col(name) { return (window.QW && QW.color) ? QW.color(name) : '#888'; }
  function cssv(name) { return getComputedStyle(document.documentElement).getPropertyValue('--' + name).trim() || '#888'; }
  function fx(v, d) { return (window.QW && QW.fmt) ? QW.fmt(v, d) : v.toFixed(d); }
  function minus(s) { return String(s).replace(/-/g, '−'); }

  /* ---------- complex 2x2 algebra ---------- */
  function cm(a, b) { return [a[0] * b[0] - a[1] * b[1], a[0] * b[1] + a[1] * b[0]]; }
  function ca(a, b) { return [a[0] + b[0], a[1] + b[1]]; }
  function mv(M, v) { return [ca(cm(M[0][0], v[0]), cm(M[0][1], v[1])), ca(cm(M[1][0], v[0]), cm(M[1][1], v[1]))]; }
  function mm(A, B) {
    return [[ca(cm(A[0][0], B[0][0]), cm(A[0][1], B[1][0])), ca(cm(A[0][0], B[0][1]), cm(A[0][1], B[1][1]))],
            [ca(cm(A[1][0], B[0][0]), cm(A[1][1], B[1][0])), ca(cm(A[1][0], B[0][1]), cm(A[1][1], B[1][1]))]];
  }
  var I2 = [[[1, 0], [0, 0]], [[0, 0], [1, 0]]];
  /* D(n, phi) = cos(phi/2) I - i sin(phi/2) n.sigma (phi in degrees) */
  function rot(n, deg) {
    var h = deg * D2R / 2, c = Math.cos(h), s = Math.sin(h);
    return [[[c, -n[2] * s], [-n[1] * s, -n[0] * s]],
            [[n[1] * s, -n[0] * s], [c, n[2] * s]]];
  }
  function spinor(thDeg, phDeg) {
    var t = thDeg * D2R / 2, p = phDeg * D2R;
    return [[Math.cos(t), 0], [Math.sin(t) * Math.cos(p), Math.sin(t) * Math.sin(p)]];
  }
  function bloch(psi) {
    var a = psi[0], b = psi[1];
    var re = a[0] * b[0] + a[1] * b[1], im = a[0] * b[1] - a[1] * b[0];
    return [2 * re, 2 * im, a[0] * a[0] + a[1] * a[1] - b[0] * b[0] - b[1] * b[1]];
  }
  function dirv(thDeg, phDeg) {
    var t = thDeg * D2R, p = phDeg * D2R;
    return [Math.sin(t) * Math.cos(p), Math.sin(t) * Math.sin(p), Math.cos(t)];
  }
  function dot(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }
  function cross(a, b) { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; }
  /* Rodrigues: turn vector v by deg about unit axis n (anticlockwise seen from the tip of n) */
  function rotVec(v, n, deg) {
    var a = deg * D2R, c = Math.cos(a), s = Math.sin(a), k = cross(n, v), d = dot(n, v) * (1 - c);
    return [v[0] * c + k[0] * s + n[0] * d, v[1] * c + k[1] * s + n[1] * d, v[2] * c + k[2] * s + n[2] * d];
  }
  function fid(r, a) { return Math.max(0, Math.min(1, (1 + dot(r, a)) / 2)); }
  function fmtC(z, d) {
    var re = Math.abs(z[0]) < 0.5 * Math.pow(10, -d) ? 0 : z[0];
    var im = Math.abs(z[1]) < 0.5 * Math.pow(10, -d) ? 0 : z[1];
    if (!im) return minus(fx(re, d));
    var ims = (Math.abs(Math.abs(im) - 1) < 1e-9 ? '' : fx(Math.abs(im), d)) + 'i';
    if (!re) return (im < 0 ? '−' : '') + ims;
    return minus(fx(re, d)) + (im < 0 ? ' − ' : ' + ') + ims;
  }
  function fmtVec(r) { return '(' + r.map(function (v) { return minus(fx(Math.abs(v) < 0.005 ? 0 : v, 2)); }).join(', ') + ')'; }
  function texC(z) {
    var s = fmtC(z, 3).replace(/−/g, '-');
    return /^-?0\.000$/.test(s) ? '0' : s;
  }

  var AXES = { x: [1, 0, 0], y: [0, 1, 0], z: [0, 0, 1] };
  var ECHO_D = [-0.1, -0.05, 0, 0.05, 0.1];
  var ECHO_DRIFT = 720;

  /* ---------- levels ---------- */
  var LEVELS = [
    { name: 'Tip it over', start: [0, 0], target: [90, 0], axes: ['y'], par: 1, budget: 2, angle: 45,
      goal: 'Tip the spin from |0⟩ (straight up) onto +x, the state |+⟩. Only a field along y works here. Par: 1 pulse.',
      hint: 'Point your right thumb along +y. Your fingers curl from +z towards +x. How big is the angle from +z to +x?',
      why: 'A field along y turned the arrow from +z to +x: D_y(90°)|0⟩ = (|0⟩ + |1⟩)/√2 = |+⟩. A 90° pulse is often called a π/2 pulse.' },
    { name: 'Spin flip', start: [0, 0], target: [180, 0], axes: ['x', 'y', 'z'], par: 1, budget: 2, angle: 90, axis: 'z',
      goal: 'Flip the spin from |0⟩ to |1⟩ (straight down). Par: 1 pulse. Curious? Try a z pulse first and watch.',
      hint: 'A field along z cannot move a spin that points along z. Use a field at right angles to z, and turn half a circle.',
      why: 'That was a π pulse (180°). D_x(π) = −iσ_x and D_y(π) send |0⟩ to |1⟩ up to a phase. A z field does nothing visible to |0⟩: it is a stationary state.' },
    { name: 'Only x and z', start: [0, 0], target: [90, 90], axes: ['x', 'z'], par: 1, budget: 3, angle: 90, axis: 'x',
      goal: 'Reach +y, the state |+i⟩, using fields along x or z only. Angles are always anticlockwise. Par: 1 pulse.',
      hint: 'A field along x turns +z towards −y (right-hand rule), the wrong way. But going 270° one way is the same arrow as 90° the other way.',
      why: 'D_x(270°)|0⟩ = −(|0⟩ + i|1⟩)/√2 = −|+i⟩. The overall minus sign does not change any probability, so the fidelity is 1.' },
    { name: 'Free precession', start: [60, 30], target: [60, 255], axes: ['z'], par: 1, budget: 2, angle: 90, axis: 'z',
      goal: 'The spin is tilted 60° from z. Bring it to the target with a field along z only. Par: 1 pulse.',
      hint: 'A z field only changes the azimuth φ; the tilt θ stays at 60°. The arrow is at φ = 30° and the target at φ = 255°.',
      why: 'A z field makes the arrow sweep a cone: φ → φ + ωt, while θ (and ⟨S_z⟩) stay fixed. You turned φ by 225°.' },
    { name: 'Any target', random: true, start: [0, 0], axes: ['x', 'y', 'z'], par: 2, budget: 2, angle: 90, axis: 'y', noPreview: true,
      goal: '', hint: 'First tilt with a y pulse by θ: that takes +z to polar angle θ at φ = 0. Then turn about z by φ.',
      why: 'Tilt by θ about y, then turn by φ about z: χ = D_z(φ) D_y(θ)|0⟩ = e^{−iφ/2}(cos(θ/2)|0⟩ + e^{iφ} sin(θ/2)|1⟩). Two pulses reach every spin state.' },
    { name: 'Spin echo', echo: true, start: [90, 0], target: [90, 0], axes: ['x', 'y', 'z'], par: 2, budget: 4, angle: 180, axis: 'x', noPreview: true,
      goal: 'Five spins started along +x but precess at slightly different speeds. They have drifted for ωτ = 720° and fanned out. Bring them all back to +x. Your z pulses are "waiting": each spin turns at its own speed. Par: 2 pulses.',
      hint: 'Flip every spin with a 180° pulse about x (that mirrors the fan), then wait with a z pulse for the same 720° the spins already drifted.',
      why: 'A π pulse about x sends each azimuth φ_k to −φ_k. Waiting the same time again adds φ_k back, so every spin returns to +x whatever its speed: a spin echo.' },
    { name: 'Live steering', live: true, start: [0, 0], axes: [], par: 0, budget: 0,
      targets: [[90, 0], [90, 270], [135, 225]],
      goal: 'Catch three targets in 30 seconds. The field is on only while you hold a button (or key). The arrow turns at 90° per second.',
      hint: 'Right-hand rule: thumb along the field, and your fingers show which way the arrow moves. From +x, hold −z to swing to −y.',
      why: 'Every moment the field is on, the arrow turns anticlockwise about it, at a speed set by the field: ω = eB/m_e.' },
    { name: 'Bonus: 4π', bonus: true, start: [90, 0], target: [90, 0], axes: ['x', 'y', 'z'], par: 2, budget: 4, angle: 360, axis: 'z',
      goal: 'The spin (along +x) goes through one arm of an interferometer; the other arm has no field. Step 1: make the detector dark with the arrow back home. Step 2: make it bright again, arrow home. Par: 2 pulses.',
      hint: 'Any 360° pulse brings the arrow home but multiplies the ket by −1: the two arms cancel and the detector goes dark. Another 360° gives +1.',
      why: 'A 360° rotation gives −|ψ⟩ (dark); only 720° gives +|ψ⟩ back (bright). The detector sees I = cos²(φ/4), a 4π period.' }
  ];
  var NL = LEVELS.length;

  /* ---------- saved progress ---------- */
  var KEY = 'qw-spin-pilot-v1';
  var best = [];
  try { best = JSON.parse(localStorage.getItem(KEY) || '[]') || []; } catch (e) { best = []; }
  function saveBest() { try { localStorage.setItem(KEY, JSON.stringify(best)); } catch (e) { /* ignore */ } }

  var gameEl = $('sp-game');
  if (!gameEl) return;
  var cv = $('sp-sphere');

  var G = {
    lvl: 0, L: null, pulses: [], base: null, S: null, axis: 'y', angle: 90, anim: null,
    trail: [], won: false, view: { az: 25 * D2R, el: 20 * D2R }, start: null, target: null,
    live: null, stageHit: false, dragging: null, loop: false
  };

  /* State S = { psi, U, spins } */
  function freshState() {
    var L = G.L, S = { psi: spinor(L.start[0], L.start[1]), U: I2, spins: null };
    if (L.echo) {
      S.spins = ECHO_D.map(function (d) { return mv(rot(AXES.z, ECHO_DRIFT * (1 + d)), spinor(90, 0)); });
    }
    return S;
  }
  function applyTo(S, p, frac) {
    var n = AXES[p.axis], M = rot(n, p.ang * frac);
    var out = { psi: mv(M, S.psi), U: mm(M, S.U), spins: null };
    if (S.spins) {
      out.spins = S.spins.map(function (sp, k) {
        var a = p.axis === 'z' ? p.ang * (1 + ECHO_D[k]) : p.ang;
        return mv(rot(n, a * frac), sp);
      });
    }
    return out;
  }
  function brightness(S) { return Math.max(0, Math.min(1, (1 + (S.U[0][0][0] + S.U[1][1][0]) / 2) / 2)); }
  function arrows(S) { return S.spins ? S.spins.map(bloch) : [bloch(S.psi)]; }
  function score(S) {
    var L = G.L;
    if (L.echo) {
      var a = dirv(90, 0), rs = arrows(S), t = 0;
      rs.forEach(function (r) { t += fid(r, a); });
      return t / rs.length;
    }
    if (L.live) return fid(bloch(S.psi), dirv(G.target[0], G.target[1]));
    return fid(bloch(S.psi), dirv(G.target[0], G.target[1]));
  }
  function isDark(S) { return score(S) >= 0.98 && brightness(S) <= 0.02; }

  function replay() {
    var S = freshState();
    G.stageHit = false;
    G.pulses.forEach(function (p) {
      S = applyTo(S, p, 1);
      if (G.L.bonus && isDark(S)) G.stageHit = true;
    });
    G.S = S;
  }

  /* can one pulse from |0> (x or y field, 15..720 deg) reach fidelity 0.98 with (th, ph)? */
  function oneShot(th, ph) {
    var a = dirv(th, ph), z = [0, 0, 1];
    for (var ang = 15; ang <= 360; ang += 15) {
      if (fid(rotVec(z, AXES.x, ang), a) >= 0.98 || fid(rotVec(z, AXES.y, ang), a) >= 0.98) return true;
    }
    return false;
  }

  /* ---------- level setup ---------- */
  function setLevel(i, keepTarget) {
    stopAnim();
    G.lvl = i; G.L = LEVELS[i];
    var L = G.L;
    G.pulses = []; G.trail = []; G.won = false; G.anim = null;
    if (L.random && !(keepTarget && G.target && G.lvlTarget === i)) {
      /* pick a target that no single pulse can reach (otherwise one pulse
         could clear the level by accident before the player has a plan) */
      var th, ph, tries = 0;
      do {
        th = 30 + 15 * Math.floor(Math.random() * 9);   /* 30..150 */
        ph = 30 + 15 * Math.floor(Math.random() * 21);  /* 30..330 */
      } while (oneShot(th, ph) && ++tries < 200);
      G.target = [th, ph];
    } else if (!L.random) {
      G.target = L.live ? L.targets[0] : L.target;
    }
    G.lvlTarget = i;
    if (L.axis) G.axis = L.axis;
    if (L.axes.length && L.axes.indexOf(G.axis) < 0) G.axis = L.axes[0];
    if (L.angle) { G.angle = L.angle; $('sp-angle').value = L.angle; }
    G.live = L.live ? { started: false, over: false, left: 30, caught: 0, hold: null, last: 0 } : null;
    replay();
    $('sp-overlay').hidden = true;
    renderStatic();
    update();
    draw();
  }

  function renderStatic() {
    var L = G.L;
    $('sp-lvl-name').textContent = 'Level ' + (G.lvl + 1) + ' · ' + L.name;
    $('sp-lvl-goal').textContent = L.random
      ? 'Reach the target at θ = ' + G.target[0] + '°, φ = ' + G.target[1] + '° in at most two pulses. No preview of the path this time. Reset gives a new target.'
      : L.goal;
    $('sp-hint').textContent = L.hint;
    $('sp-hint-box').open = false;
    $('sp-pulse-group').hidden = !!L.live;
    $('sp-live-group').hidden = !L.live;
    $('sp-undo').hidden = !!L.live;
    $('sp-int-box').hidden = !L.bonus;
    if (!G.keysHtml) G.keysHtml = $('sp-keys').innerHTML;
    $('sp-keys').innerHTML = L.live
      ? 'Keyboard: click the sphere, then hold <span class="kbd">Q</span> <span class="kbd">W</span> <span class="kbd">E</span> for +x, +y, +z and <span class="kbd">A</span> <span class="kbd">S</span> <span class="kbd">D</span> for −x, −y, −z. <span class="kbd">Enter</span> starts the clock, <span class="kbd">R</span> restarts.'
      : G.keysHtml;
    Array.prototype.forEach.call($('sp-axis').querySelectorAll('button'), function (b) {
      var a = b.getAttribute('data-axis');
      b.disabled = L.axes.indexOf(a) < 0;
      b.setAttribute('aria-pressed', a === G.axis ? 'true' : 'false');
    });
    $('sp-main-label').textContent = L.echo ? 'Average fidelity of the five spins with +x'
      : L.live ? 'Time left' : L.bonus ? 'Fidelity with home (+x)' : 'Fidelity with the target';
    $('sp-pulses').previousElementSibling.textContent = L.live ? 'Targets caught' : 'Pulses used';
    $('sp-s3-label').textContent = L.echo ? 'Average Bloch vector' : 'Bloch vector r';
    $('sp-s4-label').textContent = L.echo ? 'Length of the average' : 'Spinor (c₀, c₁)';
    $('sp-live-start').textContent = 'Start the clock';
    $('sp-live-start').disabled = false;
    renderLevelButtons();
    $('sp-msg').textContent = L.live ? 'Press "Start the clock", then hold the field buttons.' : 'Choose a field and an angle, then fire.';
    $('sp-msg').className = 'widget-note';
  }

  function starStr(n) { var s = ''; for (var i = 0; i < 3; i++) s += i < n ? '★' : '☆'; return s; }
  function renderLevelButtons() {
    var box = $('sp-levels');
    box.innerHTML = '';
    LEVELS.forEach(function (L, i) {
      var b = document.createElement('button');
      b.type = 'button';
      var st = best[i] ? best[i].stars : 0;
      b.innerHTML = (i + 1) + '<small>' + (st ? starStr(st) : '') + '</small>';
      b.title = L.name;
      b.setAttribute('aria-label', 'Level ' + (i + 1) + ': ' + L.name + (st ? ', ' + st + ' stars' : ''));
      b.setAttribute('aria-pressed', i === G.lvl ? 'true' : 'false');
      b.addEventListener('click', function () { setLevel(i); });
      box.appendChild(b);
    });
    var tot = 0, pts = 0;
    best.forEach(function (b) { if (b) { tot += b.stars; pts += b.score; } });
    $('sp-total').textContent = 'Stars ' + tot + ' / ' + (3 * NL) + ' · Score ' + pts;
  }

  /* ---------- readouts ---------- */
  function currentStars(F, used) {
    var L = G.L;
    if (F < 0.98) return 0;
    return 1 + (used <= L.par ? 1 : 0) + (F >= 0.999 ? 1 : 0);
  }
  function update() {
    var L = G.L, S = G.S;
    var r = bloch(S.psi);
    if (L.live) {
      var lv = G.live;
      $('sp-fid').textContent = fx(lv.left, 1) + ' s';
      $('sp-fid-bar').style.width = (100 * lv.left / 30) + '%';
      $('sp-pulses').textContent = lv.caught + ' / 3';
      $('sp-stars-now').textContent = starStr(lv.over && lv.caught >= 3 ? liveStars(lv.left) : 0);
    } else {
      var F = score(S);
      $('sp-fid').textContent = fx(F, 3);
      $('sp-fid-bar').style.width = (100 * F) + '%';
      $('sp-pulses').textContent = G.pulses.length + ' / ' + L.budget;
      $('sp-stars-now').textContent = starStr(L.bonus ? (G.won ? currentStars(F, G.pulses.length) : 0) : currentStars(F, G.pulses.length));
    }
    if (L.echo) {
      var rs = arrows(S), m = [0, 0, 0];
      rs.forEach(function (v) { m[0] += v[0] / rs.length; m[1] += v[1] / rs.length; m[2] += v[2] / rs.length; });
      $('sp-s3').textContent = fmtVec(m);
      $('sp-s4').textContent = fx(Math.sqrt(dot(m, m)), 3);
    } else {
      $('sp-s3').textContent = fmtVec(r);
      $('sp-s4').textContent = '(' + fmtC(S.psi[0], 2) + ', ' + fmtC(S.psi[1], 2) + ')';
    }
    if (L.bonus) {
      var I = brightness(S);
      $('sp-int-bar').style.width = (100 * I) + '%';
      var tr = (S.U[0][0][0] + S.U[1][1][0]) / 2;
      var ket = Math.abs(tr - 1) < 1e-6 ? 'the ket is +|ψ₀⟩' : Math.abs(tr + 1) < 1e-6 ? 'the ket is −|ψ₀⟩' : 'the ket is a turned state';
      $('sp-int-note').textContent = 'I = ' + fx(I, 3) + ': ' + ket + '. ' +
        (G.won ? 'Done: dark, then bright again.' : G.stageHit ? 'Step 1 done (dark). Now make it bright with the arrow home.' : 'Step 1: make it dark with the arrow home.');
    }
    /* pulse info + matrix */
    if (!L.live) {
      var ang = G.angle;
      $('sp-angle-out').textContent = ang + '°';
      var tps = ang * D2R / OMEGA_PER_T_PS;
      $('sp-pulse-info').textContent = 'Pulse: field along ' + G.axis + ', φ = ωt = ' + ang + '°. For an electron in a 1 T field the field stays on for t = ' + fx(tps, 2) + ' ps.';
      var M = rot(AXES[G.axis], ang);
      var src = '\\mathcal D_' + G.axis + '(' + ang + '^\\circ) \\doteq \\begin{pmatrix} ' + texC(M[0][0]) + ' & ' + texC(M[0][1]) + ' \\\\ ' + texC(M[1][0]) + ' & ' + texC(M[1][1]) + ' \\end{pmatrix}';
      if (window.QW && QW.tex) QW.tex($('sp-op'), src, true); else $('sp-op').textContent = src;
    } else {
      $('sp-pulse-info').textContent = 'Each second of holding turns the arrow by 90° about the field direction.';
      $('sp-op').textContent = '';
    }
    var busy = !!G.anim || G.won;
    $('sp-fire').disabled = busy || G.pulses.length >= L.budget;
    $('sp-undo').disabled = !!G.anim || !G.pulses.length || G.won;
  }
  function liveStars(left) { return 1 + (left >= 8 ? 1 : 0) + (left >= 18 ? 1 : 0); }

  function msg(t, bad) {
    var m = $('sp-msg');
    m.textContent = t;
    m.className = 'widget-note' + (bad ? ' bad' : '');
  }

  /* ---------- actions ---------- */
  function fire() {
    var L = G.L;
    if (L.live || G.anim || G.won) return;
    if (G.pulses.length >= L.budget) { msg('No pulses left. Undo a pulse or reset the level.', true); return; }
    if (L.axes.indexOf(G.axis) < 0) return;
    var p = { axis: G.axis, ang: G.angle };
    var before = bloch(G.S.psi);
    G.base = G.S;
    G.anim = { p: p, t0: null, dur: Math.max(450, G.angle / 240 * 1000), before: before };
    G.trail.push(arrows(G.S).map(function (v) { return [v]; }));
    update();
    ensureLoop();
    showSphere();
  }
  /* on small screens the buttons sit below the sphere: bring the sphere into view so the player can watch */
  function showSphere() {
    var r = cv.getBoundingClientRect(), h = window.innerHeight || 0;
    if (h && (r.top < 0 || r.top > h - r.height * 0.5)) {
      try { cv.scrollIntoView({ block: 'start', behavior: 'smooth' }); } catch (e) { cv.scrollIntoView(); }
    }
  }
  function finishPulse() {
    var a = G.anim, L = G.L;
    G.anim = null;
    G.pulses.push(a.p);
    replay();
    var F = score(G.S);
    var used = G.pulses.length;
    var text = 'Pulse ' + used + ': field along ' + a.p.axis + ', ' + a.p.ang + '°. ';
    if (!L.echo && a.p.axis === 'z' && Math.abs(a.before[2]) > 0.999) {
      text += 'The arrow did not move: it points along z, so it is an eigenstate of S_z and the z field only adds a phase. ';
    } else if (!L.echo && a.p.ang % 360 === 0) {
      text += 'A full ' + a.p.ang + '° turn: the arrow is back where it was. ';
    }
    if (L.bonus) {
      if (!G.won && G.stageHit && F >= 0.98 && brightness(G.S) >= 0.98 && !isDark(G.S)) { win(F, used); return; }
      if (isDark(G.S)) text += 'Dark! The arrow is home, but the ket is −|ψ₀⟩, so the two arms cancel. ';
      else if (F >= 0.98 && brightness(G.S) >= 0.98 && !G.stageHit) text += 'Bright, with the arrow home, but you skipped the dark step. Undo and show the −1 first. ';
      else text += 'Detector brightness ' + fx(brightness(G.S), 2) + '. ';
      msg(text + (used >= L.budget ? 'No pulses left: undo or reset.' : ''), used >= L.budget);
    } else if (F >= 0.98) {
      win(F, used); return;
    } else {
      text += (L.echo ? 'Average fidelity ' : 'Fidelity ') + fx(F, 3) + '. ';
      msg(text + (used >= L.budget ? 'No pulses left: undo or reset.' : ''), used >= L.budget);
    }
    update();
    draw();
  }
  function undo() {
    if (G.anim || !G.pulses.length || G.won || G.L.live) return;
    G.pulses.pop();
    G.trail.pop();
    replay();
    msg('Pulse taken back.');
    update();
    draw();
  }

  function win(F, used) {
    var L = G.L;
    G.won = true;
    var stars, pts;
    if (L.live) {
      stars = liveStars(G.live.left);
      pts = Math.round(500 + 500 * G.live.left / 30);
    } else {
      stars = currentStars(F, used);
      pts = Math.max(0, Math.round(1000 * F - 150 * Math.max(0, used - L.par)));
    }
    var prev = best[G.lvl];
    var record = !prev || pts > prev.score || stars > prev.stars;
    best[G.lvl] = { stars: Math.max(stars, prev ? prev.stars : 0), score: Math.max(pts, prev ? prev.score : 0) };
    saveBest();
    renderLevelButtons();
    update();
    draw();
    $('sp-ov-title').textContent = G.lvl === NL - 1 ? 'Bonus level complete!' : 'Level ' + (G.lvl + 1) + ' complete!';
    $('sp-ov-stars').textContent = starStr(stars);
    $('sp-ov-stars').setAttribute('aria-label', stars + ' of 3 stars');
    $('sp-ov-score').textContent = L.live
      ? 'All three targets caught with ' + fx(G.live.left, 1) + ' s left. Points: ' + pts + (record ? ' (new best)' : '') + '.'
      : 'Fidelity ' + fx(F, 3) + ' with ' + used + ' pulse' + (used === 1 ? '' : 's') + ' (par ' + L.par + '). Points: ' + pts + (record ? ' (new best)' : '') + '.' +
        (stars < 3 ? (used > L.par ? ' Use only ' + L.par + ' pulse' + (L.par === 1 ? '' : 's') + ' for another star.' : ' Land with fidelity 0.999 for the third star.') : '');
    $('sp-ov-why').textContent = L.why;
    $('sp-ov-next').hidden = false;
    $('sp-ov-next').textContent = G.lvl < NL - 1 ? 'Next level' : 'Back to level 1';
    $('sp-overlay').hidden = false;
    msg('Level cleared! ' + starStr(stars));
    setTimeout(function () { try { $('sp-ov-next').focus({ preventScroll: true }); } catch (e) { /* ignore */ } }, 30);
  }
  function liveFail() {
    G.won = true;
    $('sp-ov-title').textContent = "Time's up";
    $('sp-ov-stars').textContent = starStr(0);
    $('sp-ov-stars').setAttribute('aria-label', '0 of 3 stars');
    $('sp-ov-score').textContent = 'You caught ' + G.live.caught + ' of 3 targets.';
    $('sp-ov-why').textContent = 'Tip: thumb along the field, fingers show the way the arrow turns. Short taps give small turns.';
    $('sp-ov-next').hidden = true;
    $('sp-overlay').hidden = false;
    setTimeout(function () { try { $('sp-ov-retry').focus({ preventScroll: true }); } catch (e) { /* ignore */ } }, 30);
  }

  /* ---------- live level ---------- */
  function liveStart() {
    var lv = G.live;
    if (!lv || lv.started) return;
    lv.started = true; lv.last = 0;
    $('sp-live-start').disabled = true;
    $('sp-live-start').textContent = 'Clock running';
    G.trail = [[[bloch(G.S.psi)]]];
    msg('Go! Catch target 1 of 3.');
    ensureLoop();
    try { cv.focus({ preventScroll: true }); } catch (e) { /* ignore */ }
    showSphere();
  }
  function setHold(n, btn) {
    var lv = G.live;
    if (!lv) return;
    if (n && !lv.started) { msg('Press "Start the clock" first.', true); return; }
    if (lv.over) return;
    lv.hold = n;
    Array.prototype.forEach.call($('sp-hold').querySelectorAll('button'), function (b) { b.classList.toggle('on', b === btn && !!n); });
    if (n) { G.trail.push([[bloch(G.S.psi)]]); ensureLoop(); }
  }
  function liveStep(dt) {
    var lv = G.live;
    lv.left = Math.max(0, lv.left - dt);
    if (lv.hold) {
      var M = rot(lv.hold, 90 * dt);
      G.S = { psi: mv(M, G.S.psi), U: mm(M, G.S.U), spins: null };
      var seg = G.trail[G.trail.length - 1];
      if (seg) { seg[0].push(bloch(G.S.psi)); if (seg[0].length > 1500) seg[0].shift(); }
    }
    if (score(G.S) >= 0.97) {
      lv.caught++;
      if (lv.caught >= 3) {
        lv.over = true; lv.hold = null;
        setHold(null);
        update();
        win(1, 0);
        return;
      }
      G.target = G.L.targets[lv.caught];
      msg('Caught! Now target ' + (lv.caught + 1) + ' of 3.');
    }
    if (lv.left <= 0) {
      lv.over = true; lv.hold = null;
      setHold(null);
      update();
      liveFail();
      return;
    }
    update();
  }

  /* ---------- animation loop ---------- */
  function ensureLoop() {
    if (G.loop) return;
    G.loop = true;
    requestAnimationFrame(tick);
  }
  function stopAnim() { G.anim = null; }
  function tick(ts) {
    var again = false;
    if (G.anim) {
      var a = G.anim;
      if (a.t0 == null) a.t0 = ts;
      var f = Math.min(1, (ts - a.t0) / a.dur);
      f = f < 1 ? 0.5 - 0.5 * Math.cos(Math.PI * f) : 1;
      G.S = applyTo(G.base, a.p, f);
      var seg = G.trail[G.trail.length - 1], rs = arrows(G.S);
      if (seg) seg.forEach(function (path, k) { path.push(rs[k]); });
      if (f >= 1) finishPulse(); else again = true;
    }
    var lv = G.live;
    if (lv && lv.started && !lv.over) {
      var dt = lv.last ? Math.min(0.1, (ts - lv.last) / 1000) : 0;
      lv.last = ts;
      liveStep(dt);
      again = again || (lv.started && !lv.over);
    }
    draw();
    if (again) requestAnimationFrame(tick); else G.loop = false;
  }

  /* ---------- drawing ---------- */
  var ctx = cv.getContext('2d');
  var VW = { w: 0, h: 0, R: 0, cx: 0, cy: 0 };
  function proj(p) {
    var az = G.view.az, el = G.view.el;
    var r = [-Math.sin(az), Math.cos(az), 0];
    var u = [-Math.sin(el) * Math.cos(az), -Math.sin(el) * Math.sin(az), Math.cos(el)];
    var d = [Math.cos(el) * Math.cos(az), Math.cos(el) * Math.sin(az), Math.sin(el)];
    return { x: VW.cx + VW.R * dot(p, r), y: VW.cy - VW.R * dot(p, u), z: dot(p, d) };
  }
  function polyline(pts, color, width, frontOnly, dashBack, alpha) {
    if (pts.length < 2) return;
    ctx.lineWidth = width;
    ctx.strokeStyle = color;
    var prev = null;
    for (var i = 0; i < pts.length; i++) {
      var q = proj(pts[i]);
      if (prev) {
        var front = (q.z + prev.z) / 2 >= 0;
        if (front || !frontOnly) {
          ctx.globalAlpha = (alpha == null ? 1 : alpha) * (front ? 1 : 0.35);
          ctx.setLineDash(!front && dashBack ? [4, 4] : []);
          ctx.beginPath(); ctx.moveTo(prev.x, prev.y); ctx.lineTo(q.x, q.y); ctx.stroke();
        }
      }
      prev = q;
    }
    ctx.globalAlpha = 1;
    ctx.setLineDash([]);
  }
  function circlePts(fn, n) { var a = []; for (var i = 0; i <= n; i++) a.push(fn(2 * Math.PI * i / n)); return a; }
  function arrow3(v, color, width, len, label, alpha) {
    len = len || 1;
    var o = proj([0, 0, 0]), tip = proj([v[0] * len, v[1] * len, v[2] * len]);
    ctx.globalAlpha = alpha == null ? 1 : alpha;
    ctx.strokeStyle = color; ctx.fillStyle = color; ctx.lineWidth = width;
    var dx = tip.x - o.x, dy = tip.y - o.y, L = Math.sqrt(dx * dx + dy * dy);
    if (L > 3) {
      var ux = dx / L, uy = dy / L, hs = Math.min(13, 0.35 * L) + width;
      ctx.beginPath(); ctx.moveTo(o.x, o.y); ctx.lineTo(tip.x - ux * hs * 0.6, tip.y - uy * hs * 0.6); ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(tip.x, tip.y);
      ctx.lineTo(tip.x - ux * hs - uy * hs * 0.45, tip.y - uy * hs + ux * hs * 0.45);
      ctx.lineTo(tip.x - ux * hs + uy * hs * 0.45, tip.y - uy * hs - ux * hs * 0.45);
      ctx.closePath(); ctx.fill();
    } else {
      ctx.beginPath(); ctx.arc(tip.x, tip.y, width + 2, 0, 2 * Math.PI); ctx.fill();
    }
    if (label) {
      ctx.font = 'bold 13px ' + cssv('sans');
      ctx.fillText(label, tip.x + 6, tip.y - 6);
    }
    ctx.globalAlpha = 1;
  }
  function ringPts(a, radDeg) {
    /* circle on the sphere at angular radius radDeg around unit vector a */
    var t = Math.abs(a[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0];
    var e1 = cross(a, t), n1 = Math.sqrt(dot(e1, e1));
    e1 = [e1[0] / n1, e1[1] / n1, e1[2] / n1];
    var e2 = cross(a, e1), c = Math.cos(radDeg * D2R), s = Math.sin(radDeg * D2R);
    return circlePts(function (u) {
      return [a[0] * c + s * (Math.cos(u) * e1[0] + Math.sin(u) * e2[0]),
              a[1] * c + s * (Math.cos(u) * e1[1] + Math.sin(u) * e2[1]),
              a[2] * c + s * (Math.cos(u) * e1[2] + Math.sin(u) * e2[2])];
    }, 48);
  }

  function draw() {
    var dpr = window.devicePixelRatio || 1;
    var w = cv.clientWidth, h = cv.clientHeight;
    if (!w || !h) return;
    if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) {
      cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    VW.w = w; VW.h = h; VW.cx = w / 2; VW.cy = h / 2 + 4; VW.R = Math.min(w, h) * 0.34;
    var ink = col('ink'), muted = col('muted'), acc = col('accent'), acc2 = col('accent2'), diag = col('diagram');
    var L = G.L, S = G.S;

    /* back half of grid */
    var eq = circlePts(function (u) { return [Math.cos(u), Math.sin(u), 0]; }, 72);
    var m1 = circlePts(function (u) { return [Math.cos(u), 0, Math.sin(u)]; }, 72);
    var m2 = circlePts(function (u) { return [0, Math.cos(u), Math.sin(u)]; }, 72);
    [eq, m1, m2].forEach(function (c) { polyline(c, muted, 1, false, true, 0.8); });
    /* sphere body */
    ctx.globalAlpha = 0.35;
    ctx.fillStyle = cssv('accent-bg');
    ctx.beginPath(); ctx.arc(VW.cx, VW.cy, VW.R, 0, 2 * Math.PI); ctx.fill();
    ctx.globalAlpha = 1;
    ctx.strokeStyle = muted; ctx.lineWidth = 1.3;
    ctx.beginPath(); ctx.arc(VW.cx, VW.cy, VW.R, 0, 2 * Math.PI); ctx.stroke();
    /* front grid */
    [eq, m1, m2].forEach(function (c) { polyline(c, muted, 1.1, true, false, 0.9); });

    /* axes */
    ctx.font = '13px ' + cssv('sans');
    [['x', [1, 0, 0], '|+⟩'], ['y', [0, 1, 0], '|+i⟩'], ['z', [0, 0, 1], '|0⟩']].forEach(function (ax) {
      var v = ax[1];
      polyline([[-1.18 * v[0], -1.18 * v[1], -1.18 * v[2]], [1.18 * v[0], 1.18 * v[1], 1.18 * v[2]]], muted, 1, false, true, 0.9);
      var q = proj([1.3 * v[0], 1.3 * v[1], 1.3 * v[2]]);
      ctx.fillStyle = ink; ctx.globalAlpha = q.z < -0.2 ? 0.55 : 1;
      ctx.font = 'bold 14px ' + cssv('sans');
      ctx.fillText(ax[0], q.x - 4, q.y + 5);
      ctx.globalAlpha = 1;
    });
    var qb = proj([0, 0, -1.3]);
    ctx.fillStyle = muted; ctx.font = '12px ' + cssv('sans');
    ctx.fillText('|1⟩', qb.x + 6, qb.y + 4);
    var qt = proj([0, 0, 1.12]);
    ctx.fillText('|0⟩', qt.x + 8, qt.y - 2);

    /* target ring */
    if (G.target) {
      var a = dirv(G.target[0], G.target[1]);
      polyline(ringPts(a, 9), acc2, 2.6, false, true, 1);
      var qa = proj(a);
      ctx.fillStyle = acc2; ctx.globalAlpha = qa.z < 0 ? 0.5 : 1;
      ctx.beginPath(); ctx.arc(qa.x, qa.y, 3.5, 0, 2 * Math.PI); ctx.fill();
      ctx.globalAlpha = 1;
    }

    /* trail */
    G.trail.forEach(function (seg) {
      seg.forEach(function (path) { polyline(path, acc, 2, false, false, 0.55); });
    });

    /* field / preview */
    if (G.anim) {
      arrow3(AXES[G.anim.p.axis], diag, 3, 1.38, 'B', 0.9);
    } else if (!L.live && !G.won && L.axes.length) {
      var n = AXES[G.axis];
      arrow3(n, diag, 1.6, 1.32, 'B', 0.5);
      if (!L.noPreview && G.pulses.length < L.budget) {
        var v0 = bloch(S.psi), pts = [];
        for (var i = 0; i <= 60; i++) pts.push(rotVec(v0, n, G.angle * i / 60));
        ctx.setLineDash([5, 5]);
        polyline(pts, acc2, 1.6, false, false, 0.75);
        ctx.setLineDash([]);
        var pe = proj(pts[pts.length - 1]);
        ctx.strokeStyle = acc2; ctx.lineWidth = 1.5; ctx.globalAlpha = 0.8;
        ctx.beginPath(); ctx.arc(pe.x, pe.y, 5, 0, 2 * Math.PI); ctx.stroke();
        ctx.globalAlpha = 1;
      }
    } else if (L.live && G.live.hold) {
      arrow3(G.live.hold, diag, 3, 1.38, 'B', 0.9);
    }

    /* spin arrows */
    if (L.echo) {
      var rs = arrows(S), mean = [0, 0, 0];
      rs.forEach(function (r) { arrow3(r, acc, 2.4, 1, null, 0.85); mean[0] += r[0] / 5; mean[1] += r[1] / 5; mean[2] += r[2] / 5; });
      arrow3(mean, ink, 2, 1, 'avg', 0.8);
    } else {
      arrow3(bloch(S.psi), acc, 3.4, 1, null, 1);
    }

    /* corner text */
    ctx.fillStyle = muted; ctx.font = '12px ' + cssv('sans');
    ctx.fillText('Drag to turn the view', 10, h - 10);
  }

  /* ---------- controls ---------- */
  Array.prototype.forEach.call($('sp-axis').querySelectorAll('button'), function (b) {
    b.addEventListener('click', function () { selectAxis(b.getAttribute('data-axis')); });
  });
  function selectAxis(a) {
    if (!G.L || G.L.axes.indexOf(a) < 0 || G.anim) return;
    G.axis = a;
    Array.prototype.forEach.call($('sp-axis').querySelectorAll('button'), function (b) {
      b.setAttribute('aria-pressed', b.getAttribute('data-axis') === a ? 'true' : 'false');
    });
    update(); draw();
  }
  function setAngle(v) {
    v = Math.max(15, Math.min(720, Math.round(v / 15) * 15));
    G.angle = v; $('sp-angle').value = v;
    update(); draw();
  }
  $('sp-angle').addEventListener('input', function () { setAngle(+this.value); });
  $('sp-minus').addEventListener('click', function () { setAngle(G.angle - 15); });
  $('sp-plus').addEventListener('click', function () { setAngle(G.angle + 15); });
  $('sp-fire').addEventListener('click', fire);
  $('sp-undo').addEventListener('click', undo);
  $('sp-reset').addEventListener('click', function () { setLevel(G.lvl, false); msg(G.L.live ? 'Level reset. Press "Start the clock" when ready.' : 'Level reset.'); });
  $('sp-ov-next').addEventListener('click', function () { setLevel((G.lvl + 1) % NL); });
  $('sp-ov-retry').addEventListener('click', function () { setLevel(G.lvl, true); });
  $('sp-live-start').addEventListener('click', liveStart);

  Array.prototype.forEach.call($('sp-hold').querySelectorAll('button'), function (b) {
    var n = b.getAttribute('data-n').split(',').map(Number);
    b.addEventListener('pointerdown', function (e) {
      e.preventDefault();
      try { b.setPointerCapture(e.pointerId); } catch (er) { /* ignore */ }
      setHold(n, b);
    });
    ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(function (ev) {
      b.addEventListener(ev, function () { if (G.live && G.live.hold === n) setHold(null); });
    });
    b.addEventListener('contextmenu', function (e) { e.preventDefault(); });
  });
  var HOLD_KEYS = { q: 0, w: 1, e: 2, a: 3, s: 4, d: 5 };
  var heldKey = null;
  gameEl.addEventListener('keydown', function (e) {
    var tag = (e.target.tagName || '').toLowerCase();
    var onCanvas = e.target === cv;
    var k = (e.key || '').toLowerCase();
    if (!$('sp-overlay').hidden) return;
    if (G.L.live) {
      if (k in HOLD_KEYS && tag !== 'input') {
        e.preventDefault();
        if (e.repeat || heldKey === k) return;
        var btn = $('sp-hold').querySelectorAll('button')[HOLD_KEYS[k]];
        heldKey = k;
        setHold(btn.getAttribute('data-n').split(',').map(Number), btn);
        return;
      }
      if (onCanvas && (k === 'enter' || k === ' ')) { e.preventDefault(); liveStart(); return; }
      if (k === 'r' && tag !== 'input') { setLevel(G.lvl); return; }
      return;
    }
    if (tag === 'input' || tag === 'select' || tag === 'textarea') return;
    if (k === 'x' || k === 'y' || k === 'z') { e.preventDefault(); selectAxis(k); }
    else if (k === 'u') { e.preventDefault(); undo(); }
    else if (k === 'r') { e.preventDefault(); setLevel(G.lvl, false); msg('Level reset.'); }
    else if (onCanvas && (k === 'arrowleft' || k === 'arrowdown')) { e.preventDefault(); setAngle(G.angle - 15); }
    else if (onCanvas && (k === 'arrowright' || k === 'arrowup')) { e.preventDefault(); setAngle(G.angle + 15); }
    else if (onCanvas && (k === 'enter' || k === ' ')) { e.preventDefault(); fire(); }
  });
  gameEl.addEventListener('keyup', function (e) {
    var k = (e.key || '').toLowerCase();
    if (heldKey === k) { heldKey = null; setHold(null); }
  });
  window.addEventListener('blur', function () { heldKey = null; if (G.live && G.live.hold) setHold(null); });

  /* drag to turn the view */
  cv.addEventListener('pointerdown', function (e) {
    G.dragging = { x: e.clientX, y: e.clientY, az: G.view.az, el: G.view.el };
    try { cv.setPointerCapture(e.pointerId); } catch (er) { /* ignore */ }
    cv.style.cursor = 'grabbing';
  });
  cv.addEventListener('pointermove', function (e) {
    if (!G.dragging) return;
    var d = G.dragging;
    G.view.az = d.az - (e.clientX - d.x) * 0.01;
    G.view.el = Math.max(-80 * D2R, Math.min(80 * D2R, d.el + (e.clientY - d.y) * 0.01));
    if (!G.loop) draw();
  });
  ['pointerup', 'pointercancel'].forEach(function (ev) {
    cv.addEventListener(ev, function () { G.dragging = null; cv.style.cursor = ''; });
  });
  window.addEventListener('resize', function () { draw(); });
  if (window.MutationObserver) new MutationObserver(function () { draw(); }).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  if (window.matchMedia) {
    var mq = window.matchMedia('(prefers-color-scheme: dark)');
    if (mq.addEventListener) mq.addEventListener('change', function () { draw(); });
  }

  /* expose a tiny hook for testing */
  window.SpinPilot = { state: function () { return { lvl: G.lvl, pulses: G.pulses.slice(), r: bloch(G.S.psi), psi: G.S.psi, F: score(G.S), I: brightness(G.S), won: G.won, target: G.target, stage: G.stageHit, live: G.live }; },
                       level: function (i) { setLevel(i); } };

  /* start at the first level not yet finished */
  var first = 0;
  while (first < NL - 1 && best[first] && best[first].stars) first++;
  setLevel(first);

  /* ==========================================================
     2. Precession lab
     ========================================================== */
  (function () {
    var canvas = $('sp-lab-plot');
    if (!canvas || !window.QW || !QW.plot) return;
    var st = { th: 90, ph: 0 };
    function comps(t, B) {
      var a = st.ph * D2R + OMEGA_PER_T_PS * B * t, s = Math.sin(st.th * D2R);
      return [s * Math.cos(a), s * Math.sin(a), Math.cos(st.th * D2R)];
    }
    var plot = QW.plot(canvas, { x: [0, 80], y: [-1.15, 1.15], xLabel: 't (ps)', yLabel: '⟨S⟩ / (ħ/2)', xTicks: 8, yTicks: [-1, 0, 1], grid: true, legend: true, series: [] });
    function upd() {
      var B = +$('sp-lab-b').value, t = +$('sp-lab-t').value;
      $('sp-lab-b-out').textContent = fx(B, 1) + ' T';
      $('sp-lab-t-out').textContent = fx(t, 1) + ' ps';
      var c = comps(t, B), w = OMEGA_PER_T_PS * B;
      plot.set({
        series: [
          { f: function (x) { return comps(x, B)[0]; }, color: 'accent', width: 2.2, label: '⟨Sx⟩', samples: 500 },
          { f: function (x) { return comps(x, B)[1]; }, color: 'accent2', width: 2.2, label: '⟨Sy⟩', samples: 500 },
          { f: function (x) { return comps(x, B)[2]; }, color: 'diagram', width: 2, dash: [6, 4], label: '⟨Sz⟩' }
        ],
        vlines: [{ x: t, color: 'muted', dash: [4, 4] }],
        points: [{ x: t, y: c[0], r: 4, color: 'accent' }, { x: t, y: c[1], r: 4, color: 'accent2' }, { x: t, y: c[2], r: 4, color: 'diagram' }]
      });
      $('sp-lab-w').textContent = fx(1.75882 * B, 2) + '×10¹¹ rad/s';
      $('sp-lab-T').textContent = fx(2 * Math.PI / w, 1) + ' ps';
      $('sp-lab-ang').textContent = Math.round(w * t / D2R) + '°';
      $('sp-lab-px').textContent = fx((1 + c[0]) / 2, 3);
      $('sp-lab-note').textContent = st.th === 0
        ? '|0⟩ is an energy eigenstate (a stationary state): the arrow stays at the north pole and nothing measurable changes.'
        : 'Arrow now at (' + minus(fx(c[0], 2)) + ', ' + minus(fx(c[1], 2)) + ', ' + minus(fx(c[2], 2)) + '). It has turned ' + Math.round(w * t / D2R) + '° about z; its height cos θ = ' + fx(c[2], 2) + ' never changes.';
    }
    Array.prototype.forEach.call($('sp-lab-start').querySelectorAll('button'), function (b) {
      b.addEventListener('click', function () {
        st.th = +b.getAttribute('data-t'); st.ph = +b.getAttribute('data-p');
        Array.prototype.forEach.call($('sp-lab-start').querySelectorAll('button'), function (o) { o.setAttribute('aria-pressed', o === b ? 'true' : 'false'); });
        upd();
      });
    });
    $('sp-lab-b').addEventListener('input', upd);
    $('sp-lab-t').addEventListener('input', upd);
    upd();
  })();

  /* ==========================================================
     3. Neutron interferometer
     ========================================================== */
  (function () {
    var canvas = $('sp-int-plot');
    if (!canvas || !window.QW || !QW.plot) return;
    var plot = QW.plot(canvas, { x: [0, 1080], y: [0, 1.08], xLabel: 'precession angle φ (degrees)', yLabel: 'brightness I', xTicks: [0, 180, 360, 540, 720, 900], yTicks: [0, 0.5, 1], grid: true, legend: true, series: [] });
    function upd() {
      var phi = +$('sp-int-phi').value;
      $('sp-int-phi-out').textContent = phi + '°';
      var I = Math.pow(Math.cos(phi * D2R / 4), 2);
      plot.set({
        series: [
          { f: function (x) { return Math.pow(Math.cos(x * D2R / 4), 2); }, color: 'accent', width: 2.4, label: 'cos²(φ/4)', samples: 500 },
          { f: function (x) { return Math.pow(Math.cos(x * D2R / 2), 2); }, color: 'muted', width: 1.6, dash: [5, 4], label: 'cos²(φ/2)', samples: 500 }
        ],
        vlines: [{ x: phi, color: 'accent2', dash: [4, 4] }],
        points: [{ x: phi, y: I, r: 5, color: 'accent2' }]
      });
      $('sp-int-i').textContent = fx(I, 3);
      var k = minus(fx(Math.cos(phi * D2R / 2), 2)) + (phi % 720 === 0 ? ' (ket +|ψ₀⟩)' : phi % 360 === 0 ? ' (ket −|ψ₀⟩)' : '');
      $('sp-int-k').textContent = k;
    }
    $('sp-int-phi').addEventListener('input', upd);
    upd();
  })();
})();
