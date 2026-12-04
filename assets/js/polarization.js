/* Quantum Wiki — Chapter 1.2 "Polarised light: an analogy"
   Widgets: filter chain lab (Malus + photons), N-step plot,
   SG <-> light translator, light ellipse <-> spin state. */
(function () {
  'use strict';
  var QW = window.QW || {};
  var D2R = Math.PI / 180;
  function $(id) { return document.getElementById(id); }
  function col(n) { return QW.color ? QW.color(n) : '#888'; }
  function pct(x, d) { return (100 * x).toFixed(d == null ? 1 : d) + '%'; }
  function fmt(x, d) { return QW.fmt ? QW.fmt(x, d) : x.toFixed(d); }
  function tex(el, s, disp) { if (QW.tex) QW.tex(el, s, disp); else el.textContent = s; }

  function setupCanvas(cv) {
    var dpr = window.devicePixelRatio || 1;
    var w = cv.clientWidth || 300, h = cv.clientHeight || 170;
    if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) {
      cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
    }
    var ctx = cv.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    return { ctx: ctx, w: w, h: h };
  }
  var redrawers = [];
  function onRedraw(fn) { redrawers.push(fn); }
  function redrawAll() { redrawers.forEach(function (f) { f(); }); }
  window.addEventListener('resize', redrawAll);
  if (window.MutationObserver) new MutationObserver(redrawAll).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  if (window.matchMedia) { var mq = window.matchMedia('(prefers-color-scheme: dark)'); if (mq.addEventListener) mq.addEventListener('change', redrawAll); }

  function stateRow(label, frac, markFrac) {
    var row = document.createElement('div');
    row.className = 'state-row';
    row.innerHTML = '<span></span><div class="state-track pz-track"><div class="state-fill"></div><div class="pz-mark"></div></div><output></output>';
    row.firstChild.textContent = label;
    row.querySelector('.state-fill').style.width = (100 * frac).toFixed(2) + '%';
    var m = row.querySelector('.pz-mark');
    if (markFrac != null) { m.style.display = 'block'; m.style.left = (100 * markFrac).toFixed(2) + '%'; }
    row.querySelector('output').textContent = pct(frac);
    return row;
  }

  /* =====================================================
     1. Filter chain lab
     ===================================================== */
  (function () {
    var cv = $('pz-chain-cv');
    if (!cv) return;
    var src = 'unpol';
    var sliders = [1, 2, 3].map(function (i) { return $('pz-a' + i); });
    var outs = [1, 2, 3].map(function (i) { return $('pz-a' + i + 'v'); });
    var ons = [1, 2, 3].map(function (i) { return $('pz-on' + i); });
    var counts = null; // {sent, reached:[...per active filter], out}
    var anim = null;   // {t0, stopIdx (index into active list or -1 = passed), xs}

    function active() {
      var list = [];
      for (var i = 0; i < 3; i++) if (ons[i].checked) list.push({ i: i, th: +sliders[i].value });
      return list;
    }
    function malus() {
      var a = active(), I = [1], pol = src === 'x' ? 0 : null, cur = 1, why = [];
      a.forEach(function (f) {
        var keep;
        if (pol === null) { keep = 0.5; why.push('Filter ' + (f.i + 1) + ': unpolarised light → keeps ½'); }
        else {
          var d = Math.abs(f.th - pol) % 180; if (d > 90) d = 180 - d;
          keep = Math.pow(Math.cos(d * D2R), 2);
          why.push('Filter ' + (f.i + 1) + ': ' + d + '° from the light → keeps cos²' + d + '° = ' + fmt(keep, 3));
        }
        cur *= keep; I.push(cur); pol = f.th;
      });
      return { act: a, I: I, why: why };
    }
    function resetCounts() { counts = null; anim = null; }

    function draw() {
      var s = setupCanvas(cv), ctx = s.ctx, w = s.w, h = s.h;
      var m = malus();
      var y = h / 2 - 10, r = Math.max(16, Math.min(30, w / 13));
      var xs = [0.27, 0.5, 0.73].map(function (f) { return f * w; });
      var x0 = 16, xEnd = w - 14;
      var ink = col('ink'), muted = col('muted'), acc = col('accent'), acc2 = col('accent2'), dia = col('diagram'), soft = col('soft');
      // beam segments: from source to first filter, etc.
      var stops = [x0];
      var segI = [1];
      var k = 0;
      for (var i = 0; i < 3; i++) {
        if (ons[i].checked) { stops.push(xs[i]); k++; segI.push(m.I[k]); }
      }
      stops.push(xEnd);
      for (var j = 0; j < stops.length - 1; j++) {
        var I = segI[j];
        var xa = stops[j] + (j === 0 ? 0 : r), xb = stops[j + 1] - (j === stops.length - 2 ? 0 : r);
        if (I < 1e-6) {
          ctx.setLineDash([4, 4]); ctx.strokeStyle = muted; ctx.lineWidth = 1; ctx.globalAlpha = 0.6;
          ctx.beginPath(); ctx.moveTo(xa, y); ctx.lineTo(xb, y); ctx.stroke(); ctx.setLineDash([]); ctx.globalAlpha = 1;
        } else {
          ctx.strokeStyle = dia; ctx.lineWidth = 1.5 + 8 * I; ctx.globalAlpha = 0.25 + 0.75 * I; ctx.lineCap = 'round';
          ctx.beginPath(); ctx.moveTo(xa, y); ctx.lineTo(xb, y); ctx.stroke(); ctx.globalAlpha = 1;
        }
        // polarisation symbol under the segment
        var cx = (xa + xb) / 2, cy = y + r + 14, L = 4 + 11 * Math.sqrt(I);
        ctx.strokeStyle = acc2; ctx.lineWidth = 2;
        var pol = j === 0 ? (src === 'x' ? 0 : null) : m.act[j - 1].th;
        if (I < 1e-6) continue;
        if (pol === null) {
          for (var q = 0; q < 4; q++) { var a = q * 45 * D2R; ctx.beginPath(); ctx.moveTo(cx - L * Math.cos(a), cy + L * Math.sin(a)); ctx.lineTo(cx + L * Math.cos(a), cy - L * Math.sin(a)); ctx.stroke(); }
        } else {
          var ux = Math.cos(pol * D2R), uy = -Math.sin(pol * D2R);
          ctx.beginPath(); ctx.moveTo(cx - L * ux, cy - L * uy); ctx.lineTo(cx + L * ux, cy + L * uy); ctx.stroke();
          [1, -1].forEach(function (sg) {
            var tx = cx + sg * L * ux, ty = cy + sg * L * uy;
            ctx.beginPath(); ctx.moveTo(tx, ty);
            ctx.lineTo(tx - sg * 5 * ux + 3 * uy, ty - sg * 5 * uy - 3 * ux);
            ctx.lineTo(tx - sg * 5 * ux - 3 * uy, ty - sg * 5 * uy + 3 * ux);
            ctx.closePath(); ctx.fillStyle = acc2; ctx.fill();
          });
        }
      }
      // filters
      for (i = 0; i < 3; i++) {
        var on = ons[i].checked, th = +sliders[i].value, fx = xs[i];
        ctx.globalAlpha = on ? 1 : 0.3;
        ctx.fillStyle = soft; ctx.strokeStyle = ink; ctx.lineWidth = 1.2;
        if (!on) ctx.setLineDash([3, 3]);
        ctx.beginPath(); ctx.arc(fx, y, r, 0, 2 * Math.PI); ctx.fill(); ctx.stroke(); ctx.setLineDash([]);
        var ux2 = Math.cos(th * D2R), uy2 = -Math.sin(th * D2R), nx = -uy2, ny = ux2;
        ctx.strokeStyle = acc; ctx.lineWidth = 1.4;
        for (var d = -r + 6; d < r - 3; d += 6) {
          var hh = Math.sqrt(Math.max(r * r - d * d, 0)) - 3;
          if (hh < 2) continue;
          ctx.beginPath(); ctx.moveTo(fx + nx * d - ux2 * hh, y + ny * d - uy2 * hh); ctx.lineTo(fx + nx * d + ux2 * hh, y + ny * d + uy2 * hh); ctx.stroke();
        }
        ctx.fillStyle = on ? ink : muted; ctx.font = '12px system-ui, sans-serif'; ctx.textAlign = 'center';
        ctx.fillText('F' + (i + 1) + (on ? ' · ' + th + '°' : ' off'), fx, y - r - 7);
        ctx.globalAlpha = 1;
      }
      ctx.fillStyle = muted; ctx.font = '11px system-ui, sans-serif'; ctx.textAlign = 'left';
      ctx.fillText(src === 'x' ? 'x-light' : 'lamp', 4, y - 16);
      // photon animation
      if (anim) {
        var t = (performance.now() - anim.t0) * 0.42;
        var xStop = anim.stopIdx < 0 ? xEnd : xs[anim.act[anim.stopIdx].i] - r * 0.2;
        var px = x0 + t;
        if (px < xStop) {
          ctx.fillStyle = acc2; ctx.beginPath(); ctx.arc(px, y, 5.5, 0, 2 * Math.PI); ctx.fill();
        } else {
          var age = px - xStop;
          if (anim.stopIdx >= 0) {
            ctx.strokeStyle = col('bad'); ctx.lineWidth = 2; ctx.globalAlpha = Math.max(0, 1 - age / 160);
            ctx.beginPath(); ctx.arc(xStop, y, 6 + age / 10, 0, 2 * Math.PI); ctx.stroke(); ctx.globalAlpha = 1;
          } else {
            ctx.fillStyle = col('good'); ctx.globalAlpha = Math.max(0, 1 - age / 160);
            ctx.beginPath(); ctx.arc(xEnd - 4, y, 7, 0, 2 * Math.PI); ctx.fill(); ctx.globalAlpha = 1;
          }
          if (age > 160) anim = null;
        }
      }
    }

    function render() {
      for (var i = 0; i < 3; i++) { outs[i].textContent = sliders[i].value + '°'; sliders[i].disabled = !ons[i].checked; }
      var m = malus();
      var bars = $('pz-bars'); bars.innerHTML = '';
      bars.appendChild(stateRow('Src', 1, counts && counts.sent ? 1 : null));
      m.act.forEach(function (f, k) {
        var mk = counts && counts.sent ? counts.reached[k] / counts.sent : null;
        bars.appendChild(stateRow('F' + (f.i + 1), m.I[k + 1], mk));
      });
      var fin = m.I[m.I.length - 1];
      $('pz-final').textContent = pct(fin);
      $('pz-count').textContent = counts ? counts.out + ' / ' + counts.sent : '0 / 0';
      var note = m.why.slice();
      if (m.act.length >= 2 && m.I[1] > 0) note.push('Relative to the light after filter ' + (m.act[0].i + 1) + ': ' + pct(fin / m.I[1]) + ' gets through.');
      if (!m.act.length) note.push('No filter is switched on: all the light reaches the end.');
      if (counts && counts.sent) note.push('Photons: ' + counts.out + ' of ' + counts.sent + ' got through (' + pct(counts.out / counts.sent) + '); Malus predicts ' + pct(fin) + '.');
      $('pz-note').textContent = note.join(' · ');
      draw();
    }

    function sendOne() {
      var a = active();
      if (!counts) counts = { sent: 0, reached: a.map(function () { return 0; }), out: 0 };
      counts.sent++;
      var pol = src === 'x' ? 0 : Math.random() * 180;
      for (var k = 0; k < a.length; k++) {
        var p = Math.pow(Math.cos((a[k].th - pol) * D2R), 2);
        if (Math.random() < p) { counts.reached[k]++; pol = a[k].th; }
        else return { act: a, stopIdx: k };
      }
      counts.out++;
      return { act: a, stopIdx: -1 };
    }
    function loop() {
      draw();
      if (anim) requestAnimationFrame(loop);
    }
    $('pz-fire1').addEventListener('click', function () {
      var res = sendOne();
      var wasAnimating = !!anim;
      anim = { t0: performance.now(), stopIdx: res.stopIdx, act: res.act };
      render();
      if (!wasAnimating) requestAnimationFrame(loop);
    });
    $('pz-fire1000').addEventListener('click', function () {
      for (var n = 0; n < 1000; n++) sendOne();
      anim = null; render();
    });
    $('pz-clear').addEventListener('click', function () { resetCounts(); render(); });

    function setSrc(v) {
      src = v;
      Array.prototype.forEach.call($('pz-src').querySelectorAll('button'), function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-src') === v)); });
    }
    $('pz-src').addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b) return;
      setSrc(b.getAttribute('data-src')); resetCounts(); render();
    });
    sliders.forEach(function (s) { s.addEventListener('input', function () { resetCounts(); render(); }); });
    ons.forEach(function (c) { c.addEventListener('change', function () { resetCounts(); render(); }); });
    function preset(source, cfg) {
      setSrc(source);
      for (var i = 0; i < 3; i++) { ons[i].checked = cfg[i] !== null; if (cfg[i] !== null) sliders[i].value = cfg[i]; }
      resetCounts(); render();
    }
    $('pz-p-crossed').addEventListener('click', function () { preset('unpol', [0, null, 90]); });
    $('pz-p-insert').addEventListener('click', function () { preset('unpol', [0, 45, 90]); });
    $('pz-p-steps').addEventListener('click', function () { preset('x', [30, 60, 90]); });
    onRedraw(draw);
    render();
  })();

  /* =====================================================
     2. N small steps
     ===================================================== */
  (function () {
    var cv = $('pz-nplot');
    if (!cv || !QW.plot) return;
    function T(N) { return Math.pow(Math.cos(Math.PI / (2 * N)), 2 * N); }
    var all = [];
    for (var n = 1; n <= 20; n++) all.push([n, T(n)]);
    var p = QW.plot(cv, { x: [0, 21], y: [0, 1], xLabel: 'N (number of steps)', yLabel: 'T(N)', xTicks: [0, 5, 10, 15, 20], yTicks: [0, 0.25, 0.5, 0.75, 1], grid: true, series: [{ data: all, color: 'accent', width: 1.5, dash: [4, 3] }], points: [] });
    function render() {
      var N = +$('pz-n').value, t = T(N);
      $('pz-nv').textContent = N;
      $('pz-nstep').textContent = (90 / N).toFixed(N > 8 && 90 % N ? 1 : (90 % N ? 1 : 0)) + '°';
      $('pz-nT').textContent = fmt(t, 3);
      $('pz-nnote').textContent = N === 1 ? 'One step of 90° is just crossed filters: nothing gets through.' :
        'Each step keeps cos²(' + (90 / N).toFixed(1).replace(/\.0$/, '') + '°) = ' + fmt(Math.pow(Math.cos(Math.PI / (2 * N)), 2), 3) + ', and there are ' + N + ' steps: ' + fmt(Math.pow(Math.cos(Math.PI / (2 * N)), 2), 3) + '^' + N + ' = ' + fmt(t, 3) + '.';
      var pts = all.map(function (d) { return { x: d[0], y: d[1], r: 3, color: 'accent' }; });
      pts.push({ x: N, y: t, r: 6.5, color: 'accent2', label: 'N = ' + N });
      p.set({ points: pts });
    }
    $('pz-n').addEventListener('input', render);
    render();
  })();

  /* =====================================================
     Complex helpers for 2-component states
     ===================================================== */
  var S = Math.SQRT1_2;
  function c(re, im) { return [re, im || 0]; }
  function overlap(u, v) { // <u|v>
    var re = 0, im = 0;
    for (var k = 0; k < 2; k++) {
      var a = u[k], b = v[k];
      re += a[0] * b[0] + a[1] * b[1];
      im += a[0] * b[1] - a[1] * b[0];
    }
    return re * re + im * im;
  }

  /* =====================================================
     3. SG <-> light translator
     ===================================================== */
  (function () {
    if (!$('pz-d1')) return;
    var ST = {
      zp: { v: [c(1), c(0)], ket: '|S_z;+\\rangle', sg: 'SGẑ, keep +', lt: 'x-filter (0°)', ang: 0 },
      zm: { v: [c(0), c(1)], ket: '|S_z;-\\rangle', sg: 'SGẑ, keep −', lt: 'y-filter (90°)', ang: 90 },
      xp: { v: [c(S), c(S)], ket: '|S_x;+\\rangle', sg: 'SGx̂, keep +', lt: 'x′-filter (45°)', ang: 45 },
      xm: { v: [c(-S), c(S)], ket: '|S_x;-\\rangle', sg: 'SGx̂, keep −', lt: 'y′-filter (135°)', ang: 135 },
      yp: { v: [c(S), c(0, S)], ket: '|S_y;+\\rangle', sg: 'SGŷ, keep +', lt: 'circular filter (x̂ + iŷ)', ang: null },
      ym: { v: [c(S), c(0, -S)], ket: '|S_y;-\\rangle', sg: 'SGŷ, keep −', lt: 'circular filter (x̂ − iŷ)', ang: null }
    };
    var KEYS = ['zp', 'zm', 'xp', 'xm', 'yp', 'ym'];
    var LABEL = { zp: 'Sz+ (SGẑ, keep +)', zm: 'Sz− (SGẑ, keep −)', xp: 'Sx+ (SGx̂, keep +)', xm: 'Sx− (SGx̂, keep −)', yp: 'Sy+ (SGŷ, keep +)', ym: 'Sy− (SGŷ, keep −)' };
    function fill(sel, withNone, def) {
      var h = withNone ? '<option value="none">nothing (no magnet)</option>' : '';
      KEYS.forEach(function (k) { h += '<option value="' + k + '">' + LABEL[k] + '</option>'; });
      sel.innerHTML = h; sel.value = def;
    }
    var s1 = $('pz-d1'), s2 = $('pz-d2'), s3 = $('pz-d3');
    fill(s1, false, 'zp'); fill(s2, true, 'xp'); fill(s3, false, 'zm');
    function chip(text, cls) { var e = document.createElement('span'); e.className = 'pz-chip ' + cls; e.textContent = text; return e; }
    function arrow() { var e = document.createElement('span'); e.className = 'pz-arrow'; e.textContent = '→'; return e; }
    function render() {
      var chain = [s1.value]; if (s2.value !== 'none') chain.push(s2.value); chain.push(s3.value);
      var sg = $('pz-dsg'), lt = $('pz-dlt'); sg.innerHTML = ''; lt.innerHTML = '';
      sg.appendChild(chip('Oven', '')); lt.appendChild(chip('Lamp', ''));
      chain.forEach(function (k) { sg.appendChild(arrow()); sg.appendChild(chip(ST[k].sg, 'sg')); lt.appendChild(arrow()); lt.appendChild(chip(ST[k].lt, 'lt')); });
      var pSpin = 1, pLight = 1, spinTex = [], lightTex = [];
      for (var j = 1; j < chain.length; j++) {
        var A = ST[chain[j - 1]], B = ST[chain[j]];
        var ps = overlap(B.v, A.v);
        pSpin *= ps;
        spinTex.push('\\lvert\\langle ' + B.ket.slice(1, -7) + '|' + A.ket.slice(1, -7) + '\\rangle\\rvert^2');
        var pl;
        if (A.ang !== null && B.ang !== null) {
          var d = Math.abs(B.ang - A.ang); pl = Math.pow(Math.cos(d * D2R), 2);
          lightTex.push('\\cos^2 ' + d + '^\\circ');
        } else {
          pl = overlap(B.v, A.v); // field-component overlap (Jones vectors)
          lightTex.push(fmt(pl, 1).replace(/\.0$/, ''));
        }
        pLight *= pl;
      }
      $('pz-dspin').textContent = pct(pSpin);
      $('pz-dlight').textContent = pct(pLight);
      var calc = $('pz-dcalc');
      calc.innerHTML = '<div></div><div></div>';
      tex(calc.firstChild, '\\text{spin: }' + spinTex.join('\\cdot') + ' = ' + fmt(pSpin, 3));
      tex(calc.lastChild, '\\text{light: }' + lightTex.join('\\cdot') + ' = ' + fmt(pLight, 3));
      var same = Math.abs(pSpin - pLight) < 1e-9;
      $('pz-dnote').textContent = (same ? 'Same number in both languages, as the dictionary promises. ' : '') +
        'Counted from the oven (or lamp), multiply by ½ more: ' + pct(pSpin / 2) + ', because the first selection keeps only half of the random atoms (or of the unpolarised light).' +
        (chain.some(function (k) { return ST[k].ang === null; }) ? ' A circular filter (built from a linear polariser between two quarter-wave plates) lets through only one circular polarisation; it passes ½ of any linearly polarised light.' : '');
    }
    [s1, s2, s3].forEach(function (s) { s.addEventListener('change', render); });
    function preset(a, b, d) { s1.value = a; s2.value = b; s3.value = d; render(); }
    $('pz-dp-a').addEventListener('click', function () { preset('zp', 'none', 'zm'); });
    $('pz-dp-c').addEventListener('click', function () { preset('zp', 'xp', 'zm'); });
    $('pz-dp-y').addEventListener('click', function () { preset('zp', 'yp', 'xm'); });
    render();
  })();

  /* =====================================================
     4. Light ellipse <-> spin state
     ===================================================== */
  (function () {
    var cv = $('pz-ell-cv');
    if (!cv) return;
    var chiEl = $('pz-chi'), phiEl = $('pz-phi'), playBtn = $('pz-play');
    var t = 0.6, playing = false, last = 0, visible = true;
    function vals() { var chi = +chiEl.value * D2R, phi = +phiEl.value * D2R; return { a: Math.cos(chi), b: Math.sin(chi), phi: phi }; }
    function draw() {
      var s = setupCanvas(cv), ctx = s.ctx, w = s.w, h = s.h;
      var v = vals(), cx = w / 2, cy = h / 2, R = Math.min(w, h) / 2 - 22;
      var ink = col('ink'), muted = col('muted'), acc = col('accent'), acc2 = col('accent2');
      ctx.strokeStyle = muted; ctx.lineWidth = 1; ctx.globalAlpha = 0.5;
      ctx.beginPath(); ctx.moveTo(cx - R - 10, cy); ctx.lineTo(cx + R + 10, cy); ctx.moveTo(cx, cy + R + 10); ctx.lineTo(cx, cy - R - 10); ctx.stroke();
      ctx.setLineDash([3, 4]); ctx.beginPath(); ctx.arc(cx, cy, R, 0, 2 * Math.PI); ctx.stroke(); ctx.setLineDash([]);
      ctx.globalAlpha = 1;
      ctx.fillStyle = muted; ctx.font = '12px system-ui, sans-serif';
      ctx.fillText('x', cx + R + 6, cy - 6); ctx.fillText('y', cx + 6, cy - R - 6);
      // trace
      ctx.strokeStyle = acc; ctx.lineWidth = 2.2; ctx.beginPath();
      for (var i = 0; i <= 200; i++) {
        var tt = i / 200 * 2 * Math.PI;
        var ex = v.a * Math.cos(tt), ey = v.b * Math.cos(tt - v.phi);
        if (i === 0) ctx.moveTo(cx + R * ex, cy - R * ey); else ctx.lineTo(cx + R * ex, cy - R * ey);
      }
      ctx.stroke();
      // current vector
      var Ex = v.a * Math.cos(t), Ey = v.b * Math.cos(t - v.phi);
      var tx = cx + R * Ex, ty = cy - R * Ey;
      ctx.strokeStyle = acc2; ctx.fillStyle = acc2; ctx.lineWidth = 2.6;
      ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(tx, ty); ctx.stroke();
      var L = Math.hypot(tx - cx, ty - cy);
      if (L > 8) {
        var ux = (tx - cx) / L, uy = (ty - cy) / L;
        ctx.beginPath(); ctx.moveTo(tx, ty); ctx.lineTo(tx - 10 * ux + 5 * uy, ty - 10 * uy - 5 * ux); ctx.lineTo(tx - 10 * ux - 5 * uy, ty - 10 * uy + 5 * ux); ctx.closePath(); ctx.fill();
      }
      ctx.fillStyle = ink; ctx.font = '12px system-ui, sans-serif';
      ctx.fillText('E', tx + 6, ty - 6);
    }
    function shape(v) {
      var sphi = Math.sin(v.phi);
      if (v.a < 1e-6 || v.b < 1e-6 || Math.abs(sphi) < 1e-6) return 'linear (a straight line)';
      var dir = sphi > 0 ? 'turning anticlockwise, from x towards y' : 'turning clockwise, from x towards −y';
      if (Math.abs(v.a - v.b) < 1e-6 && Math.abs(Math.cos(v.phi)) < 1e-6) return 'circular, ' + dir;
      return 'elliptical, ' + dir;
    }
    function num(x) { var s = fmt(x, 3); return s; }
    function render() {
      var chiDeg = +chiEl.value, phiDeg = +phiEl.value;
      $('pz-chiv').textContent = chiDeg + '°';
      $('pz-phiv').textContent = phiDeg + '°';
      var v = vals();
      $('pz-shape').textContent = shape(v);
      tex($('pz-efield'), '\\vec E = E_0\\big[\\,' + num(v.a) + '\\,\\hat x\\cos(kz-\\omega t) + ' + num(v.b) + '\\,\\hat y\\cos(kz-\\omega t ' + (phiDeg < 0 ? '-' : '+') + ' ' + Math.abs(phiDeg) + '^\\circ)\\big]');
      // spin state a|+> + b e^{i phi}|->
      var re = v.b * Math.cos(v.phi), im = v.b * Math.sin(v.phi);
      var second;
      if (Math.abs(im) < 1e-9) second = (re < -1e-9 ? '- ' : '+ ') + num(Math.abs(re));
      else if (Math.abs(re) < 1e-9) second = (im < 0 ? '- ' : '+ ') + num(Math.abs(im)) + '\\,i';
      else second = '+ (' + num(re) + (im < 0 ? ' - ' : ' + ') + num(Math.abs(im)) + 'i)';
      var name = '';
      var known = { '0,0': '|S_z;+\\rangle', '90,0': '|S_z;-\\rangle', '45,0': '|S_x;+\\rangle', '45,180': '|S_x;-\\rangle', '45,-180': '|S_x;-\\rangle', '45,90': '|S_y;+\\rangle', '45,-90': '|S_y;-\\rangle' };
      var key = chiDeg + ',' + phiDeg;
      if (chiDeg === 90) name = '|S_z;-\\rangle \\text{ (up to a phase)}';
      if (chiDeg === 0) name = '|S_z;+\\rangle';
      if (known[key]) name = known[key];
      tex($('pz-ket'), num(v.a) + '\\,|S_z;+\\rangle ' + second + '\\,|S_z;-\\rangle' + (name ? ' = ' + name : ''));
      var Pz = v.a * v.a, Px = 0.5 * (1 + 2 * v.a * v.b * Math.cos(v.phi)), Py = 0.5 * (1 + 2 * v.a * v.b * Math.sin(v.phi));
      var box = $('pz-probs'); box.innerHTML = '';
      box.appendChild(stateRow('SGẑ', Pz)); box.appendChild(stateRow('SGx̂', Px)); box.appendChild(stateRow('SGŷ', Py));
      var ok = Math.abs(Pz - 0.5) < 0.005 && Math.abs(Px - 0.5) < 0.005;
      var badge = $('pz-badge');
      badge.className = 'pz-badge' + (ok ? ' on' : '');
      badge.textContent = ok ? '✓ 50/50 in both SGẑ and SGx̂: this is an Sy state!' : '50/50 in both SGẑ and SGx̂? Not yet';
      draw();
    }
    function frame(now) {
      if (!playing) return;
      if (last) t += (now - last) / 1000 * 2.2;
      last = now;
      draw();
      if (visible) requestAnimationFrame(frame); else { last = 0; }
    }
    function setPlay(on) {
      playing = on; last = 0;
      playBtn.textContent = on ? 'Pause' : 'Play';
      playBtn.setAttribute('aria-pressed', String(on));
      if (on) requestAnimationFrame(frame);
    }
    playBtn.addEventListener('click', function () { setPlay(!playing); });
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (es) {
        visible = es[0].isIntersecting;
        if (visible && playing) { last = 0; requestAnimationFrame(frame); }
      }).observe(cv);
    }
    chiEl.addEventListener('input', render); phiEl.addEventListener('input', render);
    Array.prototype.forEach.call(document.querySelectorAll('[data-pz-preset]'), function (b) {
      b.addEventListener('click', function () {
        var p = b.getAttribute('data-pz-preset').split(',');
        chiEl.value = p[0]; phiEl.value = p[1]; render();
      });
    });
    onRedraw(draw);
    render();
  })();
})();
