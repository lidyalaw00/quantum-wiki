/* Stern–Gerlach Lab — minigame and small widgets for sg-lab-game.html
   Physics: spin ½. A magnet along the unit vector n splits an atom with
   spin direction m into + (prob ½(1+m·n) = cos²(Θ/2)) and − (prob ½(1−m·n)).
   After the magnet the atom is in the eigenstate |n;±⟩ (spin along ±n).
   Oven atoms are unpolarised (m = 0, so ½ / ½ at the first magnet).      */
(function () {
  'use strict';

  function $(id) { return document.getElementById(id); }
  function col(n) { return (window.QW && QW.color) ? QW.color(n) : '#888'; }
  var DEG = Math.PI / 180, EPS = 1e-9;

  /* ---------------- physics ---------------- */
  function clean(v) { return Math.abs(v) < 1e-12 ? 0 : v; }
  function dirOf(d) {
    if (d.y) return [0, 1, 0];
    var t = d.theta * DEG;
    return [clean(Math.sin(t)), 0, clean(Math.cos(t))];
  }
  function dot(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }
  function neg(a) { return [-a[0], -a[1], -a[2]]; }
  function passes(d, s) { return s > 0 ? d.keep !== '-' : d.keep !== '+'; }

  // exact probabilities (fractions of the atoms that leave the oven)
  function exact(list) {
    var dist = [{ r: [0, 0, 0], p: 1, oven: true }], steps = [], last = -1;
    for (var i = 0; i < list.length; i++) {
      var d = list[i];
      if (d.removed) { steps.push(null); continue; }
      var n = dirOf(d), pin = 0, pp = 0, pm = 0, parts = [];
      for (var k = 0; k < dist.length; k++) {
        var e = dist[k], c = clean(dot(e.r, n));
        pin += e.p; pp += e.p * (1 + c) / 2; pm += e.p * (1 - c) / 2;
        parts.push({ p: e.p, c: c, oven: !!e.oven, from: e.from });
      }
      var nd = [];
      if (passes(d, 1) && pp > EPS) nd.push({ r: n, p: pp, from: { i: i, s: 1 } });
      if (passes(d, -1) && pm > EPS) nd.push({ r: neg(n), p: pm, from: { i: i, s: -1 } });
      steps.push({ pin: pin, plus: pp, minus: pm, parts: parts });
      dist = nd; last = i;
    }
    var res = { steps: steps, last: last, plus: 0, minus: 0, first: -1 };
    for (var j = 0; j < list.length; j++) if (steps[j]) { res.first = j; break; }
    if (last >= 0) {
      var dl = list[last], sl = steps[last];
      res.plus = passes(dl, 1) ? sl.plus : 0;
      res.minus = passes(dl, -1) ? sl.minus : 0;
    }
    return res;
  }

  function sampleAtom(list) {
    var r = [0, 0, 0], path = [], lastS = 0, first = true, passedFirst = false;
    for (var i = 0; i < list.length; i++) {
      var d = list[i];
      if (d.removed) continue;
      var n = dirOf(d), pp = (1 + clean(dot(r, n))) / 2;
      var s = Math.random() < pp ? 1 : -1;
      path.push({ i: i, s: s });
      lastS = s;
      if (!passes(d, s)) return { path: path, absorbed: true, s: s, passedFirst: passedFirst };
      if (first) passedFirst = true;
      first = false;
      r = s > 0 ? n : neg(n);
    }
    return { path: path, absorbed: false, s: lastS, passedFirst: passedFirst };
  }

  /* ---------------- labels and formatting ---------------- */
  function axisName(d) {
    if (d.y) return 'y';
    if (d.theta === 0) return 'z';
    if (d.theta === 90) return 'x';
    return d.theta + '°';
  }
  function portHTML(d, s) { return 'S<sub>' + axisName(d) + '</sub>' + (s > 0 ? '+' : '−'); }
  function pct(p) {
    var v = p * 100;
    if (Math.abs(v - Math.round(v)) < 0.05) return Math.round(v) + '%';
    return v.toFixed(1) + '%';
  }
  var FR = [[0, '0'], [1 / 16, '1/16'], [1 / 8, '1/8'], [3 / 16, '3/16'], [1 / 4, '1/4'], [9 / 32, '9/32'],
    [3 / 8, '3/8'], [1 / 2, '1/2'], [5 / 8, '5/8'], [3 / 4, '3/4'], [1, '1']];
  function frac(p) {
    for (var i = 0; i < FR.length; i++) if (Math.abs(FR[i][0] - p) < 1e-6) return FR[i][1];
    return pct(p);
  }
  function angleTo(c) { return Math.round(Math.acos(Math.max(-1, Math.min(1, c))) / DEG); }
  function starStr(n) { return '★★★'.slice(0, n) + '☆☆☆'.slice(0, 3 - n); }

  /* ---------------- devices and levels ---------------- */
  function mk(o) {
    var d = { theta: 0, y: false, keep: 'both', lockAxis: false, lockKeep: false, removed: false,
      removable: false, deletable: false, tag: '' };
    for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) d[k] = o[k];
    return d;
  }
  function source(keep) { return mk({ keep: keep || '+', lockAxis: true, lockKeep: true, tag: 'source' }); }
  function analyser() { return mk({ lockAxis: true, lockKeep: true, tag: 'analyser' }); }
  function fixed(theta, keep, extra) {
    var d = mk({ theta: theta, keep: keep, lockAxis: true, lockKeep: true, tag: 'fixed' });
    if (extra) for (var k in extra) d[k] = extra[k];
    return d;
  }
  function fixedY(keep) { return fixed(0, keep, { y: true }); }

  var ALL_AXES = ['z', 'x', 'y'];

  var LEVELS = [
    {
      name: 'Level 1 · Spin up only', short: 'Up only',
      goal: 'Atoms from the oven go through <b>your</b> S<sub>z</sub> magnet and then a fixed S<sub>z</sub> magnet (the analyser). Make the analyser’s <b>lower (S<sub>z</sub>−) counter stay at zero</b> while atoms still reach the upper one. Tip: click an output beam of your magnet to block it.',
      setup: function () { return [mk({ lockAxis: true }), analyser()]; },
      axes: [], angles: false, maxDevices: 2,
      readout: { label: 'Analyser S<sub>z</sub>− counter (share of oven atoms)', port: -1, rel: 'oven' },
      check: function (r, ds) {
        if (r.minus < EPS && r.plus > EPS) return { ok: true };
        if (ds[0].keep === 'both') return { why: 'Both beams of your magnet reach the analyser, so the S<sub>z</sub>− atoms arrive there too. Block the lower beam of your magnet.' };
        return { why: 'You kept the S<sub>z</sub>− beam, so the analyser now sees only S<sub>z</sub>− atoms. Keep the upper beam instead.' };
      },
      win: function () { return 'Every atom that left your magnet as S<sub>z</sub>+ came out of the second S<sub>z</sub> magnet as S<sub>z</sub>+ again. Measuring the same thing twice gives the same answer: this is experiment (a), and it shows that the output of a magnet is an <b>eigenstate</b> of that spin component.'; }
    },
    {
      name: 'Level 2 · Split it 50/50', short: '50/50',
      goal: 'The source sends out pure S<sub>z</sub>+ atoms. Turn <b>your magnet</b> so that its two output beams are <b>equally bright: 50% / 50%</b>.',
      setup: function () { return [source(), mk({ lockKeep: true })]; },
      axes: ALL_AXES, angles: true, maxDevices: 2,
      readout: { label: 'Split of your magnet (upper / lower)', kind: 'split' },
      check: function (r, ds) {
        var s = r.steps[r.last], f = s.plus / s.pin;
        if (Math.abs(f - 0.5) < 1e-3) return { ok: true };
        var d = ds[r.last], th = d.y ? 90 : d.theta;
        return { why: 'Your split is ' + pct(f) + ' / ' + pct(1 - f) + '. The angle between z and your axis is Θ = ' + th + '°, so P(+) = cos²(Θ/2) = cos²(' + (th / 2) + '°) = ' + pct(f) + '. Which angle makes cos²(Θ/2) = ½?' };
      },
      win: function (r, ds) {
        var d = ds[r.last];
        return 'You used the ' + axisName(d) + ' axis. Any axis at <b>90°</b> to z works (x, y, or anything in between), because cos²(45°) = ½. This is experiment (b): an S<sub>z</sub>+ atom has <b>no definite</b> S<sub>x</sub> value, only a 50/50 chance.';
      }
    },
    {
      name: 'Level 3 · Bring back S<sub>z</sub>−', short: 'Revival',
      goal: 'The source keeps only S<sub>z</sub>+ atoms and the analyser measures S<sub>z</sub> again. Right now its S<sub>z</sub>− counter reads zero. <b>Get at least 10% of the source’s atoms out as S<sub>z</sub>−</b>. You may add one magnet in between (press “Add magnet”).',
      setup: function () { return [source(), analyser()]; },
      axes: ALL_AXES, angles: true, maxDevices: 3, allowAdd: true,
      readout: { label: 'Analyser S<sub>z</sub>− (share of S<sub>z</sub>+ atoms from the source)', port: -1, rel: 'source' },
      check: function (r, ds) {
        var v = r.minus / r.steps[0].plus;
        if (v >= 0.1 - EPS) return { ok: true };
        if (ds.length === 2) return { why: 'With nothing in between, an S<sub>z</sub>+ atom stays S<sub>z</sub>+, so the S<sub>z</sub>− counter stays at 0. Add a magnet with a different axis in the middle.' };
        return { why: 'Only ' + pct(v) + ' come out as S<sub>z</sub>−. A middle magnet along z just confirms S<sub>z</sub>+. Try an axis far from z, such as x.' };
      },
      win: function (r) {
        var v = r.minus / r.steps[0].plus;
        return pct(v) + ' of the pure S<sub>z</sub>+ atoms came out as S<sub>z</sub>−! This is the famous surprise of experiment (c): measuring S<sub>x</sub> wipes out what we knew about S<sub>z</sub>. Keeping one S<sub>x</sub> beam gives 25%; letting <b>both</b> S<sub>x</sub> beams go on gives 50%, because each atom still went through one of them.';
      }
    },
    {
      name: 'Level 4 · Exactly one eighth', short: '1/8',
      goal: 'Starting from the oven, deliver <b>exactly 12.5% (1/8) of the oven atoms</b> into the <b>lower (S<sub>z</sub>−) beam of the last magnet</b>, which must point along z. Use at most 3 magnets, with axes x, y or z only.',
      setup: function () { return [mk({ deletable: true })]; },
      axes: ALL_AXES, angles: false, maxDevices: 3, allowAdd: true,
      readout: { label: 'Last magnet, lower beam (share of oven atoms)', port: -1, rel: 'oven' },
      check: function (r, ds) {
        var d = ds[r.last];
        if (d.y || d.theta !== 0) return { why: 'The last magnet points along ' + axisName(d) + '. It must point along z, so that its lower beam is S<sub>z</sub>−.' };
        if (Math.abs(r.minus - 0.125) < 1e-6) return { ok: true };
        return { why: 'The final S<sub>z</sub>− beam gets ' + pct(r.minus) + ' of the oven atoms, not 12.5%. Every magnet at 90° to the spin coming in halves the beam, and a blocker keeps one half.' };
      },
      win: function () { return 'One half three times: ½ · ½ · ½ = 1/8. A classic answer is S<sub>z</sub> (keep +) → S<sub>x</sub> (keep +) → S<sub>z</sub>, which is exactly experiment (c). Other chains such as S<sub>x</sub>+ → S<sub>y</sub>+ → S<sub>z</sub> work too, because every pair of different axes among x, y, z is at 90°.'; }
    },
    {
      name: 'Level 5 · Zeno ladder', short: 'Zeno',
      goal: 'Turn as many S<sub>z</sub>+ atoms as possible into S<sub>z</sub>−. Add <b>up to 5 tilted magnets</b> between the source and the analyser and keep one output of each. ★ at 25%, ★★ at 50%, ★★★ at 65% of the source’s atoms.',
      setup: function () { return [source(), analyser()]; },
      axes: ALL_AXES, angles: true, maxDevices: 7, allowAdd: true,
      newDevice: function () { return mk({ theta: 90, keep: '+', deletable: true }); },
      readout: { label: 'Analyser S<sub>z</sub>− (share of S<sub>z</sub>+ atoms from the source)', port: -1, rel: 'source' },
      liveStars: true,
      stars: function (r) { var v = r.minus / r.steps[0].plus; return v >= 0.65 - 1e-6 ? 3 : v >= 0.5 - 1e-6 ? 2 : v >= 0.25 - 1e-6 ? 1 : 0; },
      check: function (r) {
        var v = r.minus / r.steps[0].plus;
        if (v >= 0.25 - 1e-6) return { ok: true };
        return { why: 'Only ' + pct(v) + ' of the S<sub>z</sub>+ atoms come out as S<sub>z</sub>−. Tilt your magnets step by step from z (0°) towards −z (180°) and keep the + beam of each.' };
      },
      win: function (r) {
        var v = r.minus / r.steps[0].plus;
        return 'You turned ' + pct(v) + ' of the S<sub>z</sub>+ atoms into S<sub>z</sub>−. With N equal steps of 180°/N, each magnet passes cos²(90°/N), so the total is cos<sup>2N</sup>(90°/N): 25% for one magnet at 90°, 42% for two (60°, 120°), 66% for five (30°, 60°, 90°, 120°, 150°). More, smaller steps drag the spin round with less loss.';
      }
    },
    {
      name: 'Level 6 · Make it vanish', short: 'Vanish',
      goal: 'S<sub>z</sub>+ atoms pass a middle S<sub>x</sub> magnet with <b>both</b> beams open, then the analyser. Half of them come out S<sub>z</sub>−. <b>Make the S<sub>z</sub>− counter read exactly zero</b> — without blocking any beam.',
      setup: function () { return [source(), mk({ theta: 90, lockKeep: true, removable: true }), analyser()]; },
      axes: ALL_AXES, angles: true, maxDevices: 3, allowRemove: true,
      readout: { label: 'Analyser S<sub>z</sub>− (share of S<sub>z</sub>+ atoms from the source)', port: -1, rel: 'source' },
      check: function (r) {
        if (r.minus < EPS) return { ok: true };
        return { why: 'The S<sub>z</sub>− counter still gets ' + pct(r.minus / r.steps[0].plus) + '. Hint: what happens if the middle magnet is not there at all? Or if it measures something that S<sub>z</sub>+ atoms already have a definite value of?' };
      },
      win: function (r, ds) {
        var mid = ds[1];
        var how = mid.removed ? 'You took the middle magnet out.' : 'You turned the middle magnet to the ' + axisName(mid) + ' axis, which commutes with S<sub>z</sub>.';
        return how + ' With S<sub>x</sub> measured, the probabilities of the two routes add: ¼ + ¼ = ½. With the magnet gone, the two route <b>amplitudes</b> (+½ and −½) add first and cancel: |½ − ½|² = 0. That is <b>interference</b>. The two answers are always equal when B commutes with A or with C (as the z axis does).';
      }
    },
    {
      name: 'Level 7 · Predict the fraction', short: 'Predict', predict: true,
      goal: 'Each round shows a fixed set-up. <b>Predict</b> what fraction of the <b>oven atoms</b> lands in the <b>marked detector</b>, then watch 1000 atoms. All beams look equally bright until you answer. Five rounds; you need 3 right to pass.',
      setup: function () { return pred.round ? pred.round.devs() : [source(), analyser()]; },
      axes: [], angles: false, maxDevices: 0,
      stars: function () { return pred.correct >= 5 ? 3 : pred.correct >= 4 ? 2 : pred.correct >= 3 ? 1 : 0; },
      win: function () { return 'You predicted ' + pred.correct + ' of 5 set-ups correctly. All of them follow from one rule, P(±) = cos²(Θ/2) or sin²(Θ/2), applied magnet by magnet, plus the fact that each output is an eigenstate.'; }
    },
    {
      name: 'Free lab', short: 'Lab', sandbox: true,
      goal: 'Build anything: up to 7 magnets, any axis, block any beam, take magnets out. Try the presets below, then make your own experiments.',
      setup: function () { return [mk({ keep: '+', deletable: true, removable: true }), mk({ theta: 90, keep: '+', deletable: true, removable: true }), mk({ deletable: true, removable: true })]; },
      axes: ALL_AXES, angles: true, maxDevices: 7, allowAdd: true, allowRemove: true,
      newDevice: function () { return mk({ theta: 90, deletable: true, removable: true }); },
      readout: { label: 'Atoms reaching the screen (share of oven atoms)', kind: 'total' }
    }
  ];
  var NLEV = 7; // levels with stars

  /* ---------------- predict rounds ---------------- */
  var ROUNDS = [
    { devs: function () { return [fixed(0, '+'), fixed(0, 'both')]; }, target: 1, opts: [0, 1 / 4, 1 / 2, 1],
      why: 'Half the oven atoms pass the first S<sub>z</sub> magnet as S<sub>z</sub>+. The second S<sub>z</sub> magnet sends every one of them up again (experiment (a)). Answer: 1/2.' },
    { devs: function () { return [fixed(0, '+'), fixed(90, '+'), fixed(0, 'both')]; }, target: -1, opts: [0, 1 / 8, 1 / 4, 1 / 2],
      why: '½ pass the S<sub>z</sub> filter, ½ of those are S<sub>x</sub>+, and ½ of those come out S<sub>z</sub>−: ½ · ½ · ½ = 1/8 (experiment (c)).' },
    { devs: function () { return [fixed(0, '+'), fixed(90, 'both'), fixed(0, 'both')]; }, target: -1, opts: [0, 1 / 8, 1 / 4, 1 / 2],
      why: 'Both S<sub>x</sub> beams go on, so ½ of the oven atoms reach the last magnet, each now S<sub>x</sub>+ or S<sub>x</sub>−. Either way it comes out S<sub>z</sub>− half the time: ½ · ½ = 1/4.' },
    { devs: function () { return [fixed(0, '+'), fixed(90, 'both', { removed: true }), fixed(0, 'both')]; }, target: -1, opts: [0, 1 / 8, 1 / 4, 1 / 2],
      why: 'The middle magnet has been taken out. The atoms are still S<sub>z</sub>+ when they reach the last magnet, so none come out S<sub>z</sub>−: 0. Removing the middle measurement removes the S<sub>z</sub>− atoms.' },
    { devs: function () { return [fixed(0, '+'), fixed(60, 'both')]; }, target: 1, opts: [1 / 8, 1 / 4, 3 / 8, 1 / 2],
      why: '½ pass the source. The angle between z and the 60° axis is Θ = 60°, so P(+) = cos²(30°) = ¾. Total ½ · ¾ = 3/8.' },
    { devs: function () { return [fixed(0, '+'), fixedY('+'), fixed(90, 'both')]; }, target: 1, opts: [0, 1 / 8, 1 / 4, 1 / 2],
      why: 'y is at 90° to z, and x is at 90° to y, so each step halves: ½ · ½ · ½ = 1/8.' },
    { devs: function () { return [fixed(0, '-'), fixed(120, 'both')]; }, target: 1, opts: [1 / 8, 1 / 4, 3 / 8, 1 / 2],
      why: 'The first magnet keeps S<sub>z</sub>−, a spin along −z. The angle between −z and the 120° axis is 60°, so P(+) = cos²(30°) = ¾. Total ½ · ¾ = 3/8.' },
    { devs: function () { return [fixed(0, '+'), fixed(90, '+'), fixed(90, 'both')]; }, target: -1, opts: [0, 1 / 8, 1 / 4, 1 / 2],
      why: 'After the S<sub>x</sub>+ filter every atom is S<sub>x</sub>+. A second S<sub>x</sub> magnet sends all of them up and none down: 0.' },
    { devs: function () { return [fixed(90, '+'), fixed(0, '+'), fixed(90, 'both')]; }, target: -1, opts: [0, 1 / 8, 1 / 4, 1 / 2],
      why: 'The S<sub>z</sub> magnet in the middle erases the S<sub>x</sub>+ information, so S<sub>x</sub>− comes back: ½ · ½ · ½ = 1/8.' },
    { devs: function () { return [fixed(0, '+'), fixed(120, '-'), fixed(0, 'both')]; }, target: 1, opts: [1 / 8, 9 / 32, 3 / 8, 1 / 2],
      why: 'At the 120° magnet, P(−) = sin²(60°) = ¾. The atom then points along the opposite of 120°, which is 60° away from +z, so P(z+) = cos²(30°) = ¾. Total ½ · ¾ · ¾ = 9/32.' }
  ];
  var pred = { list: [], k: 0, correct: 0, answered: false, round: null };

  /* ---------------- state ---------------- */
  var game = $('sg-game');
  if (!game) return;
  var canvas = $('sg-stage'), ctx = canvas.getContext('2d');
  var cur = 0, devs = [], sel = 0, failed = 0, best = [0, 0, 0, 0, 0, 0, 0];
  var run = { queue: [], dots: [], counts: null, raf: 0, onDone: null, flashes: [], t0: 0, single: false };
  var STORE = 'qw-sg-lab-stars';
  try { var saved = JSON.parse(localStorage.getItem(STORE) || 'null'); if (saved && saved.length === NLEV) best = saved.map(function (v) { return +v || 0; }); } catch (e) { /* ignore */ }
  function save() { try { localStorage.setItem(STORE, JSON.stringify(best)); } catch (e) { /* ignore */ } }
  function L() { return LEVELS[cur]; }
  function zeroCounts() { return { plus: 0, minus: 0, absorbed: 0, fired: 0, passedFirst: 0, done: 0 }; }
  run.counts = zeroCounts();

  /* ---------------- geometry ---------------- */
  function geom() {
    var W = canvas.clientWidth || 600, H = canvas.clientHeight || 250, small = W < 520;
    var ovenW = small ? 30 : 46, ovenX0 = 6, ovenX1 = ovenX0 + ovenW;
    var detW = small ? 36 : 50, detX = W - detW - 6;
    var left = ovenX1 + (small ? 6 : 14), right = detX - (small ? 10 : 22);
    var n = Math.max(1, devs.length), slot = (right - left) / n;
    var bw = Math.min(64, slot * 0.52), bh = Math.min(60, H * 0.25), y0 = Math.round(H * 0.5);
    var spread = Math.min(H * 0.19, 46);
    var nodes = devs.map(function (d, i) {
      var xc = left + slot * (i + 0.5);
      return { xc: xc, x0: xc - bw / 2, x1: xc + bw / 2, yUp: y0 - bh * 0.28, yDn: y0 + bh * 0.28 };
    });
    return { W: W, H: H, small: small, ovenX0: ovenX0, ovenX1: ovenX1, detX: detX, detW: detW, y0: y0, bw: bw, bh: bh,
      spread: spread, nodes: nodes, detUp: y0 - H * 0.3, detDn: y0 + H * 0.3, slot: slot };
  }
  function nextActive(i) { for (var j = i + 1; j < devs.length; j++) if (!devs[j].removed) return j; return -1; }
  function firstActive() { return nextActive(-1); }
  function port(g, i, s) { var nd = g.nodes[i]; return { x: nd.x1, y: s > 0 ? nd.yUp : nd.yDn }; }
  // polyline for the beam leaving device i through output s
  function beamPts(g, i, s) {
    var p = port(g, i, s), j = nextActive(i), d = devs[i];
    var endX = j < 0 ? g.detX : g.nodes[j].x0;
    var mid = { x: p.x + (endX - p.x) * 0.42, y: g.y0 - s * g.spread };
    if (j < 0) mid = { x: p.x + (endX - p.x) * 0.3, y: s > 0 ? g.detUp : g.detDn };
    if (!passes(d, s)) {
      var dx = mid.x - p.x, dy = mid.y - p.y, L0 = Math.hypot(dx, dy), t = Math.min(1, Math.min(18, 0.4 * L0) / L0);
      return { pts: [p, { x: p.x + dx * t, y: p.y + dy * t }], blocked: true };
    }
    var end = j < 0 ? { x: g.detX, y: s > 0 ? g.detUp : g.detDn } : { x: g.nodes[j].x0, y: g.y0 };
    return { pts: [p, mid, end], blocked: false };
  }
  function atomPts(g, atom) {
    var pts = [], colr = 'muted', fa = atom.path.length ? atom.path[0].i : -1;
    pts.push({ x: g.ovenX1, y: g.y0, c: colr });
    if (fa < 0) { pts.push({ x: g.detX, y: g.y0, c: colr }); return pts; }
    pts.push({ x: g.nodes[fa].x0, y: g.y0, c: colr });
    for (var k = 0; k < atom.path.length; k++) {
      var st = atom.path[k], nd = g.nodes[st.i];
      pts.push({ x: nd.xc, y: g.y0, c: colr });
      colr = st.s > 0 ? 'accent' : 'accent2';
      var b = beamPts(g, st.i, st.s);
      for (var m = 0; m < b.pts.length; m++) pts.push({ x: b.pts[m].x, y: b.pts[m].y, c: colr });
    }
    return pts;
  }

  /* ---------------- drawing ---------------- */
  function fitCanvas() {
    var dpr = window.devicePixelRatio || 1, w = canvas.clientWidth, h = canvas.clientHeight;
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
      canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  function rrect(x, y, w, h, r) {
    ctx.beginPath(); ctx.moveTo(x + r, y); ctx.lineTo(x + w - r, y); ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r); ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h); ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r); ctx.lineTo(x, y + r); ctx.quadraticCurveTo(x, y, x + r, y); ctx.closePath();
  }
  function poly(pts) { ctx.beginPath(); ctx.moveTo(pts[0].x, pts[0].y); for (var i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y); }
  function beamStyle(p, c) {
    ctx.setLineDash(p < EPS ? [3, 4] : []);
    ctx.strokeStyle = p < EPS ? col('muted') : col(c);
    ctx.globalAlpha = p < EPS ? 0.35 : 0.25 + 0.75 * Math.sqrt(Math.min(1, p));
    ctx.lineWidth = p < EPS ? 1 : 1.2 + 4.5 * Math.min(1, p);
  }
  function hatch(x, y, w, h) {
    ctx.save(); ctx.globalAlpha = 1;
    ctx.fillStyle = col('soft'); ctx.strokeStyle = col('ink'); ctx.lineWidth = 1.2; ctx.setLineDash([]);
    ctx.fillRect(x, y, w, h); ctx.strokeRect(x, y, w, h);
    ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
    ctx.beginPath();
    for (var k = -h; k < w + h; k += 4) { ctx.moveTo(x + k, y); ctx.lineTo(x + k - h, y + h); }
    ctx.lineWidth = 1; ctx.stroke(); ctx.restore();
  }

  function draw() {
    fitCanvas();
    var g = geom(), res = exact(devs), lv = L();
    ctx.clearRect(0, 0, g.W, g.H);
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    var font = g.small ? 10 : 11;
    // oven
    ctx.globalAlpha = 1; ctx.setLineDash([]);
    rrect(g.ovenX0, g.y0 - 22, g.ovenX1 - g.ovenX0, 44, 6);
    ctx.fillStyle = col('paper'); ctx.fill(); ctx.strokeStyle = col('accent2'); ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = col('accent2');
    for (var f = 0; f < 3; f++) { ctx.beginPath(); ctx.arc(g.ovenX0 + (g.ovenX1 - g.ovenX0) * (0.3 + 0.2 * f), g.y0 + 10, 2.2, 0, 7); ctx.fill(); }
    ctx.fillStyle = col('muted'); ctx.font = font + 'px ' + 'system-ui, sans-serif'; ctx.textAlign = 'center';
    ctx.fillText('oven', (g.ovenX0 + g.ovenX1) / 2, g.y0 + 36);
    // ghost (taken-out) magnets
    devs.forEach(function (d, i) {
      if (!d.removed) return;
      var nd = g.nodes[i];
      ctx.globalAlpha = 0.55; ctx.setLineDash([4, 4]); ctx.strokeStyle = col('muted'); ctx.lineWidth = 1.4;
      rrect(nd.x0, g.y0 - g.bh / 2, g.bw, g.bh, 6); ctx.stroke(); ctx.setLineDash([]);
      ctx.fillStyle = col('muted'); ctx.font = (g.small ? 12 : 14) + 'px Georgia, serif';
      ctx.fillText(axisName(d), nd.xc, g.y0 - g.bh / 2 - 6);
      ctx.font = font + 'px system-ui, sans-serif';
      ctx.fillText('out', nd.xc, g.y0 + g.bh / 2 + 13);
      if (i === sel) { ctx.globalAlpha = 1; ctx.strokeStyle = col('accent'); ctx.lineWidth = 2.5; rrect(nd.x0 - 3, g.y0 - g.bh / 2 - 3, g.bw + 6, g.bh + 6, 8); ctx.stroke(); }
      ctx.globalAlpha = 1;
    });
    // beams
    var fa = firstActive();
    if (fa >= 0) {
      beamStyle(1, 'muted'); ctx.strokeStyle = col('ink'); ctx.globalAlpha = 0.55;
      poly([{ x: g.ovenX1, y: g.y0 }, { x: g.nodes[fa].x0, y: g.y0 }]); ctx.stroke();
    }
    var hideP = lv.predict && !pred.answered; // do not give the answer away by beam thickness
    devs.forEach(function (d, i) {
      if (d.removed) return;
      var st = res.steps[i];
      [1, -1].forEach(function (s) {
        var b = beamPts(g, i, s), p = s > 0 ? st.plus : st.minus;
        beamStyle(hideP ? 0.3 : p, s > 0 ? 'accent' : 'accent2'); poly(b.pts); ctx.stroke();
        if (b.blocked) { var e = b.pts[1]; ctx.globalAlpha = 1; hatch(e.x - 3, e.y - 9, 7, 18); }
      });
    });
    ctx.globalAlpha = 1; ctx.setLineDash([]);
    // magnets
    devs.forEach(function (d, i) {
      if (d.removed) return;
      var nd = g.nodes[i], x = nd.x0, y = g.y0 - g.bh / 2, locked = d.lockAxis && d.lockKeep;
      rrect(x, y, g.bw, g.bh, 6);
      ctx.fillStyle = locked ? col('soft') : col('paper'); ctx.fill();
      ctx.strokeStyle = i === sel ? col('accent') : col('ink'); ctx.lineWidth = i === sel ? 3 : 1.5; ctx.stroke();
      // axis arrow (z up, x to the right) when there is room
      if (g.bw >= 40 && !d.y) {
        var t = d.theta * DEG, cx = nd.xc - g.bw * 0.18, cy = g.y0 - 2, R = Math.min(g.bh * 0.3, 14);
        var ex = cx + R * Math.sin(t), ey = cy - R * Math.cos(t);
        ctx.strokeStyle = col('diagram'); ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(cx - (ex - cx) * 0.6, cy - (ey - cy) * 0.6); ctx.lineTo(ex, ey); ctx.stroke();
        var a = Math.atan2(ey - cy, ex - cx); ctx.fillStyle = col('diagram'); ctx.beginPath();
        ctx.moveTo(ex, ey); ctx.lineTo(ex - 6 * Math.cos(a - 0.5), ey - 6 * Math.sin(a - 0.5)); ctx.lineTo(ex - 6 * Math.cos(a + 0.5), ey - 6 * Math.sin(a + 0.5)); ctx.fill();
      }
      ctx.fillStyle = col('ink'); ctx.font = 'bold ' + (g.small ? 13 : 16) + 'px Georgia, serif';
      ctx.textAlign = 'center';
      var lx = g.bw >= 40 && !d.y ? nd.xc + g.bw * 0.16 : nd.xc;
      ctx.fillText(axisName(d), lx, g.y0 + 5);
      ctx.font = (g.small ? 9 : 10) + 'px system-ui, sans-serif'; ctx.fillStyle = col('muted');
      ctx.textAlign = 'right';
      ctx.fillText('+', nd.x1 - 3, nd.yUp - 1); ctx.fillText('−', nd.x1 - 3, nd.yDn + 7);
      ctx.textAlign = 'center'; ctx.font = font + 'px system-ui, sans-serif';
      var tag = d.tag || (lv.sandbox || lv.predict ? '' : 'yours');
      if (tag) ctx.fillText(tag, nd.xc, g.y0 + g.bh / 2 + 13);
    });
    // detectors (screen)
    var li = res.last;
    [1, -1].forEach(function (s) {
      var y = s > 0 ? g.detUp : g.detDn, open = li >= 0 && passes(devs[li], s);
      rrect(g.detX, y - 15, g.detW, 30, 5);
      ctx.fillStyle = col('paper'); ctx.fill(); ctx.lineWidth = 1.5; ctx.strokeStyle = open ? col(s > 0 ? 'accent' : 'accent2') : col('line'); ctx.stroke();
      ctx.fillStyle = col('ink'); ctx.font = 'bold ' + (g.small ? 12 : 14) + 'px system-ui, sans-serif'; ctx.textAlign = 'center';
      ctx.fillText(String(s > 0 ? run.counts.plus : run.counts.minus), g.detX + g.detW / 2, y + 5);
      ctx.font = font + 'px system-ui, sans-serif'; ctx.fillStyle = col('muted');
      if (li >= 0) ctx.fillText((axisName(devs[li])) + (s > 0 ? '+' : '−'), g.detX + g.detW / 2, s > 0 ? y - 20 : y + 27);
      if (lv.predict && pred.round && pred.round.target === s) {
        ctx.strokeStyle = col('good'); ctx.lineWidth = 2.5; ctx.setLineDash([5, 3]);
        rrect(g.detX - 4, y - 19, g.detW + 8, 38, 8); ctx.stroke(); ctx.setLineDash([]);
      }
    });
    // flashes at blockers / detectors
    var now = performance.now();
    run.flashes = run.flashes.filter(function (fl) { return now - fl.t < 300; });
    run.flashes.forEach(function (fl) {
      var a = 1 - (now - fl.t) / 300; ctx.globalAlpha = a * 0.6; ctx.fillStyle = col(fl.c);
      ctx.beginPath(); ctx.arc(fl.x, fl.y, 4 + 8 * (1 - a), 0, 7); ctx.fill();
    });
    // atoms
    ctx.globalAlpha = 1;
    var r = run.single ? 5 : (g.small ? 2 : 2.4);
    run.dots.forEach(function (dt) {
      ctx.fillStyle = col(dt.c); ctx.beginPath(); ctx.arc(dt.x, dt.y, r, 0, 7); ctx.fill();
    });
    ctx.globalAlpha = 1;
  }

  /* ---------------- firing atoms ---------------- */
  function cancelRun() {
    run.queue = []; run.dots = []; run.onDone = null; run.flashes = [];
    if (run.raf) { cancelAnimationFrame(run.raf); run.raf = 0; }
    setBusy(false);
  }
  function clearRun() { cancelRun(); run.counts = zeroCounts(); }
  function fire(n, onDone, opts) {
    opts = opts || {};
    var now = performance.now(), spreadT = n === 1 ? 0 : Math.min(opts.fast ? 1300 : 2200, n * 14);
    var dur = n === 1 ? 2000 : (opts.fast ? 1000 : 1300);
    // big single-atom mode only when nothing else is in flight
    run.single = n === 1 && !run.queue.length && !run.dots.length;
    var start = run.queue.length ? run.queue[run.queue.length - 1].t : now;
    if (run.dots.length && !run.queue.length) start = now;
    for (var k = 0; k < n; k++) {
      var a = sampleAtom(devs);
      run.queue.push({ t: Math.max(now, start) + (n === 1 ? 0 : spreadT * k / n), atom: a, dur: dur });
    }
    run.counts.fired += n;
    if (onDone) run.onDone = onDone;
    setBusy(!!onDone);
    if (!run.raf) run.raf = requestAnimationFrame(tick);
    updatePanel();
  }
  function tick(now) {
    run.raf = 0;
    var g = geom();
    while (run.queue.length && run.queue[0].t <= now) {
      var q = run.queue.shift(), pts = atomPts(g, q.atom), lens = [0];
      for (var i = 1; i < pts.length; i++) lens.push(lens[i - 1] + Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y));
      run.dots.push({ pts: pts, lens: lens, t0: q.t, dur: q.dur, atom: q.atom, x: pts[0].x, y: pts[0].y, c: 'muted' });
    }
    var changed = false;
    run.dots = run.dots.filter(function (dt) {
      var u = (now - dt.t0) / dt.dur;
      if (u >= 1) { arrive(dt); changed = true; return false; }
      var Ltot = dt.lens[dt.lens.length - 1], s = Math.max(0, u) * Ltot, k = 1;
      while (k < dt.lens.length - 1 && dt.lens[k] < s) k++;
      var seg = dt.lens[k] - dt.lens[k - 1] || 1, w = (s - dt.lens[k - 1]) / seg;
      dt.x = dt.pts[k - 1].x + (dt.pts[k].x - dt.pts[k - 1].x) * w;
      dt.y = dt.pts[k - 1].y + (dt.pts[k].y - dt.pts[k - 1].y) * w;
      dt.c = dt.pts[k - 1].c;
      return true;
    });
    draw();
    if (changed) updatePanel();
    if (run.queue.length || run.dots.length || run.flashes.length) { run.raf = requestAnimationFrame(tick); return; }
    var cb = run.onDone; run.onDone = null; setBusy(false);
    if (cb) cb();
  }
  function arrive(dt) {
    var a = dt.atom, end = dt.pts[dt.pts.length - 1], c = run.counts;
    c.done++;
    if (a.passedFirst) c.passedFirst++;
    if (a.absorbed) c.absorbed++;
    else if (a.s > 0) c.plus++; else c.minus++;
    run.flashes.push({ x: end.x, y: end.y, t: performance.now(), c: a.absorbed ? 'muted' : (a.s > 0 ? 'accent' : 'accent2') });
    if (run.single) {
      var last = a.path.length ? devs[a.path[a.path.length - 1].i] : null;
      if (!last) return;
      var where = a.absorbed ? 'was stopped by the blocker on the ' + portHTML(last, a.s) + ' output of magnet ' + (a.path[a.path.length - 1].i + 1)
        : 'landed in the ' + portHTML(last, a.s) + ' detector';
      setMsg('The atom ' + where + '. One atom gives one random outcome; fire many to see the probabilities.');
    }
  }
  var busy = false;
  function setBusy(b) {
    busy = b;
    ['sg-test', 'sg-fire1', 'sg-fire100', 'sg-fire1000'].forEach(function (id) { var e = $(id); if (e) e.disabled = b; });
  }

  /* ---------------- panel ---------------- */
  function setMsg(html, bad) { var m = $('sg-msg'); m.innerHTML = html || ''; m.className = 'widget-note' + (bad ? ' bad' : ''); }
  function measuredAndExact(res) {
    var lv = L(), c = run.counts, spec = lv.predict ? { port: pred.round ? pred.round.target : 1, rel: 'oven' } : lv.readout;
    var out = { label: lv.predict ? 'Marked detector (share of oven atoms)' : spec.label, meas: '—', exact: '' };
    if (spec.kind === 'split') {
      var st = res.steps[res.last], f = st.plus / st.pin, tot = c.plus + c.minus;
      if (tot) out.meas = pct(c.plus / tot) + ' / ' + pct(c.minus / tot);
      out.exact = pct(f) + ' / ' + pct(1 - f); out.bar = tot ? c.plus / tot : 0;
      return out;
    }
    if (spec.kind === 'total') {
      if (c.done) out.meas = pct((c.plus + c.minus) / c.done);
      out.exact = pct(res.plus + res.minus); out.bar = c.done ? (c.plus + c.minus) / c.done : 0;
      return out;
    }
    var num = spec.port > 0 ? c.plus : c.minus, ex = spec.port > 0 ? res.plus : res.minus;
    var den = spec.rel === 'source' ? c.passedFirst : c.done;
    if (spec.rel === 'source') ex = ex / res.steps[0].plus;
    if (den) out.meas = pct(num / den);
    out.exact = pct(ex); out.bar = den ? num / den : 0; out.ex = ex;
    return out;
  }
  function updatePanel() {
    var lv = L(), res = exact(devs), c = run.counts, m = measuredAndExact(res);
    var hideExact = lv.predict && !pred.answered;
    $('sg-main-label').innerHTML = m.label;
    $('sg-main').textContent = m.meas;
    $('sg-bar').style.width = Math.round(100 * Math.min(1, m.bar || 0)) + '%';
    $('sg-exact').innerHTML = hideExact ? 'Exact value: hidden until you answer' :
      (c.done ? 'Measured from ' + c.done + ' atoms · exact value ' : 'Fire atoms to measure · exact value ') + '<b>' + m.exact + '</b>';
    var li = res.last;
    [1, -1].forEach(function (s) {
      var id = s > 0 ? 'up' : 'dn', d = devs[li], open = d && passes(d, s);
      $('sg-' + id + '-label').innerHTML = d ? (s > 0 ? 'Upper detector · ' : 'Lower detector · ') + portHTML(d, s) : '—';
      var ex = s > 0 ? res.plus : res.minus;
      $('sg-' + id).innerHTML = (s > 0 ? c.plus : c.minus) + (hideExact ? '' : ' <small>exact ' + (open ? pct(ex) : 'blocked') + '</small>');
    });
    $('sg-fired').textContent = c.done + ' / ' + c.fired;
    $('sg-absorbed').textContent = c.absorbed;
    // stars now
    var sn = $('sg-stars-now');
    sn.className = lv.predict ? '' : 'sg-stars-live';
    if (lv.sandbox) sn.textContent = '—';
    else if (lv.predict) sn.textContent = pred.correct + ' of ' + Math.min(5, pred.k + (pred.answered ? 1 : 0)) + ' right';
    else if (lv.liveStars) sn.textContent = starStr(lv.stars(res));
    else sn.textContent = starStr(Math.max(1, 3 - failed));
    updateSteps(res, hideExact);
  }
  function updateSteps(res, hide) {
    var rows = [];
    devs.forEach(function (d, i) {
      var name = (i + 1) + '. ' + axisName(d) + (d.tag ? ' (' + d.tag + ')' : '');
      if (d.removed) { rows.push('<tr><td>' + name + '</td><td colspan="3">taken out — the beam passes straight through</td></tr>'); return; }
      var st = res.steps[i], how = [];
      st.parts.forEach(function (pt) {
        if (pt.oven) { how.push('oven atoms (unpolarised): ½ / ½'); return; }
        var th = angleTo(pt.c), src = devs[pt.from.i];
        how.push('from ' + portHTML(src, pt.from.s) + ': Θ = ' + th + '°, cos²(' + (th / 2) + '°) = ' + ((1 + pt.c) / 2).toFixed(3) + ' / ' + ((1 - pt.c) / 2).toFixed(3));
      });
      var kept = d.keep === 'both' ? 'both' : (d.keep === '+' ? '+ only' : '− only');
      rows.push('<tr><td>' + name + '</td><td>' + pct(st.pin) + '</td><td>' + how.join('<br>') + '</td><td>' + pct(st.plus) + ' / ' + pct(st.minus) + '<br><small>keeps ' + kept + '</small></td></tr>');
    });
    $('sg-steps').innerHTML = hide ? '<tr><td colspan="4">Hidden until you answer.</td></tr>' : rows.join('');
  }

  /* ---------------- controls ---------------- */
  function editable(d) { return d && !(d.lockAxis && d.lockKeep && !d.removable && !d.deletable); }
  function syncControls() {
    var lv = L(), d = devs[sel];
    $('sg-edit-group').hidden = !!lv.predict;
    $('sg-fire-group').hidden = !!lv.predict;
    $('sg-predict-group').hidden = !lv.predict;
    $('sg-presets-group').hidden = !lv.sandbox;
    $('sg-test').hidden = !!(lv.sandbox || lv.predict);
    $('sg-sel-label').textContent = d ? 'Selected: magnet ' + (sel + 1) + ' of ' + devs.length + ' (' + axisName(d) + (d.tag ? ', ' + d.tag : '') + ')' : 'No magnet selected';
    var axisOK = d && !d.lockAxis && lv.axes.length;
    Array.prototype.forEach.call($('sg-axis').querySelectorAll('button'), function (b) {
      var a = b.getAttribute('data-axis');
      var on = d && ((a === 'y' && d.y) || (!d.y && ((a === 'z' && d.theta === 0) || (a === 'x' && d.theta === 90))));
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
      b.disabled = !axisOK || lv.axes.indexOf(a) < 0;
    });
    $('sg-theta-row').hidden = !lv.angles;
    var th = $('sg-theta');
    th.disabled = !axisOK || !lv.angles;
    if (d) { th.value = d.y ? 90 : d.theta; $('sg-theta-out').textContent = d.y ? 'y' : d.theta + '°'; }
    Array.prototype.forEach.call($('sg-keep').querySelectorAll('button'), function (b) {
      b.setAttribute('aria-pressed', d && d.keep === b.getAttribute('data-keep') ? 'true' : 'false');
      b.disabled = !d || d.lockKeep;
    });
    var add = $('sg-add'), del = $('sg-del'), out = $('sg-out');
    add.hidden = !lv.allowAdd; del.hidden = !lv.allowAdd; out.hidden = !lv.allowRemove;
    add.disabled = devs.length >= lv.maxDevices;
    var nAct = devs.filter(function (x) { return !x.removed; }).length;
    del.disabled = !d || !d.deletable || devs.length <= 1 || (!d.removed && nAct <= 1);
    out.disabled = !d || !d.removable || (!d.removed && nAct <= 1);
    out.textContent = d && d.removed ? 'Put back' : 'Take out';
    var lock = $('sg-lock-note');
    if (d && d.lockAxis && d.lockKeep && !d.removable) lock.textContent = 'This magnet is fixed for this level. Select one marked “yours”.';
    else if (d && d.lockAxis) lock.textContent = 'This magnet’s axis is fixed for this level.';
    else if (d && d.lockKeep) lock.textContent = 'In this level you cannot block this magnet’s beams.';
    else lock.textContent = '';
  }
  function changed() {
    var wasTesting = busy && !!run.onDone;
    cancelRun(); run.counts = zeroCounts();
    if (wasTesting) setMsg('Test stopped because you changed the set-up. Press “Test my set-up” again.');
    syncControls(); updatePanel(); draw();
  }
  function selectDevice(i) {
    if (i < 0 || i >= devs.length) return;
    sel = i; syncControls(); draw();
  }
  function setAxis(a) {
    var d = devs[sel]; if (!d || d.lockAxis) return;
    if (a === 'y') { d.y = true; } else { d.y = false; d.theta = a === 'x' ? 90 : 0; }
    setMsg(''); changed();
  }
  function setTheta(v) {
    var d = devs[sel]; if (!d || d.lockAxis || !L().angles) return;
    d.y = false; d.theta = Math.max(0, Math.min(180, Math.round(v / 5) * 5)); changed();
  }
  function setKeep(k) {
    var d = devs[sel]; if (!d || d.lockKeep) return;
    d.keep = k; setMsg(''); changed();
  }
  function togglePort(i, s) {
    var d = devs[i]; if (!d || d.lockKeep || d.removed) return;
    var blocked = !passes(d, s);
    d.keep = blocked ? 'both' : (s > 0 ? '-' : '+');
    sel = i; setMsg(''); changed();
  }
  function addDevice() {
    var lv = L(); if (!lv.allowAdd || devs.length >= lv.maxDevices) return;
    var nd = lv.newDevice ? lv.newDevice() : mk({ theta: 90, keep: '+', deletable: true, removable: !!lv.allowRemove });
    var at = sel + 1;
    if (at < 1 && devs[0] && devs[0].tag === 'source') at = 1;
    if (devs[at - 1] && devs[at - 1].tag === 'analyser') at = at - 1;
    devs.splice(at, 0, nd); sel = at; setMsg('Magnet added. Choose its axis and which beams to keep.'); changed();
  }
  function deleteDevice() {
    var d = devs[sel]; if (!d || !d.deletable || devs.length <= 1) return;
    var nAct = devs.filter(function (x) { return !x.removed; }).length;
    if (!d.removed && nAct <= 1) return;
    devs.splice(sel, 1); sel = Math.min(sel, devs.length - 1); setMsg(''); changed();
  }
  function toggleRemoved() {
    var d = devs[sel]; if (!d || !d.removable) return;
    var nAct = devs.filter(function (x) { return !x.removed; }).length;
    if (!d.removed && nAct <= 1) return;
    d.removed = !d.removed;
    setMsg(d.removed ? 'Magnet taken out: the beam now flies straight past where it was.' : 'Magnet put back.'); changed();
  }

  /* ---------------- levels ---------------- */
  function buildLevelButtons() {
    var box = $('sg-levels'); box.innerHTML = '';
    LEVELS.forEach(function (lv, i) {
      var b = document.createElement('button');
      b.type = 'button'; b.setAttribute('data-lvl', i);
      b.innerHTML = (lv.sandbox ? 'Lab' : (i + 1)) + '<small>' + (lv.sandbox ? 'free' : starStr(best[i])) + '</small>';
      b.setAttribute('aria-label', lv.sandbox ? 'Free lab' : 'Level ' + (i + 1) + ', ' + best[i] + ' stars');
      b.setAttribute('aria-pressed', i === cur ? 'true' : 'false');
      b.addEventListener('click', function () { loadLevel(i); });
      box.appendChild(b);
    });
    var tot = best.reduce(function (a, b) { return a + b; }, 0);
    $('sg-total').textContent = 'Stars ' + tot + ' / ' + (3 * NLEV);
  }
  function loadLevel(i) {
    cancelRun();
    cur = i; failed = 0;
    var lv = L();
    if (lv.predict) startPredict();
    devs = lv.setup();
    sel = 0;
    for (var k = 0; k < devs.length; k++) if (!devs[k].lockAxis || !devs[k].lockKeep || devs[k].removable) { sel = k; break; }
    $('sg-lvl-name').innerHTML = lv.name;
    $('sg-lvl-goal').innerHTML = lv.goal;
    var kh = game.querySelector('.sg-hint-line'); if (kh) kh.hidden = !!lv.predict;
    $('sg-overlay').hidden = true;
    $('sg-hint').innerHTML = HINTS[i] || '';
    setMsg(lv.predict ? '' : (lv.sandbox ? 'Free lab: no goal, no stars. Exact probabilities are in “Show the maths for this set-up”.' : 'Build your set-up, fire atoms to see what happens, then press “Test my set-up”.'));
    buildLevelButtons(); run.counts = zeroCounts();
    if (lv.predict) loadRound();
    syncControls(); updatePanel(); draw();
  }
  var HINTS = [
    'Click the lower beam just to the right of your magnet (or select your magnet and press “Keep +”).',
    'P(+) = cos²(Θ/2), where Θ is the angle between z and your magnet’s axis. You need cos²(Θ/2) = ½.',
    'Add a magnet and set it to the x axis. Keep either beam, or both.',
    'Each magnet at 90° to the incoming spin halves the beam. You need three halvings, and the last magnet must be along z.',
    'Use several magnets with angles that grow in equal steps between 0° and 180°, for example 60° and 120°, or 30°, 60°, 90°, 120°, 150°. Keep the + beam of each.',
    'Select the middle magnet. Either press “Take out”, or turn it to the z axis.',
    'For each magnet: find the angle Θ between the spin coming in and the magnet’s axis. The + beam gets cos²(Θ/2), the − beam sin²(Θ/2). Multiply along the chain, starting with ½ at the first magnet.',
    'Try the presets, then change one thing at a time and predict the new numbers before you fire.'
  ];
  function test() {
    var lv = L(); if (lv.sandbox || lv.predict || busy) return;
    cancelRun(); run.counts = zeroCounts();
    setMsg('Testing your set-up with 1000 atoms…');
    fire(1000, evaluate, { fast: true });
  }
  function evaluate() {
    var lv = L(), res = exact(devs), out = lv.check(res, devs);
    if (out.ok) {
      var st = lv.stars ? lv.stars(res) : Math.max(1, 3 - failed);
      if (st > best[cur]) { best[cur] = st; save(); }
      buildLevelButtons();
      setMsg('Solved! ' + starStr(st));
      showOverlay(true, st, lv.win(res, devs));
    } else {
      failed++;
      setMsg('Not yet. ' + out.why, true);
    }
    updatePanel();
  }
  function showOverlay(ok, st, why) {
    var allDone = best.every(function (b) { return b > 0; });
    var tot = best.reduce(function (a, b) { return a + b; }, 0);
    $('sg-ov-title').textContent = ok ? (allDone ? 'Lab complete!' : 'Level complete!') : 'Not this time';
    $('sg-ov-stars').textContent = starStr(st);
    $('sg-ov-stars').setAttribute('aria-label', st + ' of 3 stars');
    $('sg-ov-score').textContent = ok ? (allDone ? 'All levels solved · total ' + tot + ' / ' + (3 * NLEV) + ' stars' : 'Total so far: ' + tot + ' / ' + (3 * NLEV) + ' stars') : 'You need 3 of 5 right to pass.';
    $('sg-ov-why').innerHTML = why;
    var nxt = $('sg-ov-next');
    nxt.textContent = !ok ? 'Try again' : (cur < NLEV - 1 ? 'Next level' : 'Free lab');
    $('sg-ov-reset').hidden = !(ok && allDone);
    $('sg-ov-stay').textContent = cur === 4 && ok ? 'Improve my score' : 'Stay here';
    $('sg-overlay').hidden = false;
    try { nxt.focus({ preventScroll: true }); } catch (e) { nxt.focus(); }
  }

  /* ---------------- predict level ---------------- */
  function shuffle(a) { a = a.slice(); for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  function startPredict() { pred.list = shuffle(ROUNDS).slice(0, 5); pred.k = 0; pred.correct = 0; pred.answered = false; pred.round = pred.list[0]; }
  function loadRound() {
    pred.round = pred.list[pred.k]; pred.answered = false;
    devs = pred.round.devs(); sel = -1;
    run.counts = zeroCounts();
    var box = $('sg-options'); box.innerHTML = '';
    pred.round.opts.forEach(function (v) {
      var b = document.createElement('button'); b.type = 'button'; b.className = 'sg-opt';
      b.textContent = frac(v); b.setAttribute('data-v', v); b.setAttribute('aria-pressed', 'false');
      b.addEventListener('click', function () { answer(v, b); });
      box.appendChild(b);
    });
    $('sg-next-round').hidden = true;
    $('sg-round').textContent = 'Round ' + (pred.k + 1) + ' of 5 · ' + pred.correct + ' right so far';
    setMsg('Look at the chain. The marked detector is circled. Which fraction of the oven atoms will land there?');
  }
  function answer(v, btn) {
    if (pred.answered || busy) return;
    pred.answered = true;
    Array.prototype.forEach.call($('sg-options').querySelectorAll('button'), function (b) { b.disabled = true; });
    btn.setAttribute('aria-pressed', 'true');
    setMsg('Firing 1000 atoms…');
    fire(1000, function () {
      var res = exact(devs), ex = pred.round.target > 0 ? res.plus : res.minus, ok = Math.abs(ex - v) < 1e-6;
      if (ok) pred.correct++;
      Array.prototype.forEach.call($('sg-options').querySelectorAll('button'), function (b) {
        var bv = +b.getAttribute('data-v');
        if (Math.abs(bv - ex) < 1e-6) b.classList.add('right'); else if (b === btn) b.classList.add('wrong');
      });
      setMsg((ok ? '<b>Correct!</b> ' : '<b>Not quite.</b> The answer is ' + frac(ex) + '. ') + pred.round.why, !ok);
      $('sg-round').textContent = 'Round ' + (pred.k + 1) + ' of 5 · ' + pred.correct + ' right so far';
      var nb = $('sg-next-round'); nb.hidden = false; nb.textContent = pred.k < 4 ? 'Next round' : 'See result';
      updatePanel(); draw();
    }, { fast: true });
    updatePanel();
  }
  function nextRound() {
    if (!pred.answered || busy) return;
    if (pred.k < 4) { pred.k++; cancelRun(); loadRound(); syncControls(); updatePanel(); draw(); return; }
    var st = L().stars();
    if (st > best[cur]) { best[cur] = st; save(); }
    buildLevelButtons();
    showOverlay(st > 0, st, st > 0 ? L().win() : 'You got ' + pred.correct + ' of 5. Use the rule P(+) = cos²(Θ/2) magnet by magnet, starting with ½ at the first magnet, and try a new set of rounds.');
  }

  /* ---------------- presets (free lab) ---------------- */
  function sb(theta, keep, extra) { var d = mk({ theta: theta, keep: keep, deletable: true, removable: true }); if (extra) for (var k in extra) d[k] = extra[k]; return d; }
  var PRESETS = {
    a: { devs: function () { return [sb(0, '+'), sb(0, 'both')]; }, msg: 'Experiment (a): S<sub>z</sub>+ then S<sub>z</sub> again. No S<sub>z</sub>− at all.' },
    b: { devs: function () { return [sb(0, '+'), sb(90, 'both')]; }, msg: 'Experiment (b): S<sub>z</sub>+ then S<sub>x</sub>. A 50/50 split.' },
    c: { devs: function () { return [sb(0, '+'), sb(90, '+'), sb(0, 'both')]; }, msg: 'Experiment (c): S<sub>z</sub>+, then S<sub>x</sub>+, then S<sub>z</sub>. S<sub>z</sub>− is back!' },
    abc: { devs: function () { return [sb(0, '+'), sb(90, 'both'), sb(0, 'both')]; }, msg: 'A–B–C chain with B = S<sub>x</sub>, both beams open. Now select the middle magnet and press “Take out” to compare.' },
    zeno: { devs: function () { return [sb(0, '+'), sb(45, '+'), sb(90, '+'), sb(135, '+'), sb(0, 'both')]; }, msg: 'Zeno ladder: four steps of 45°. Each passes cos²(22.5°) ≈ 0.854.' }
  };

  /* ---------------- events ---------------- */
  $('sg-axis').addEventListener('click', function (e) { var b = e.target.closest('button'); if (b) setAxis(b.getAttribute('data-axis')); });
  $('sg-keep').addEventListener('click', function (e) { var b = e.target.closest('button'); if (b) setKeep(b.getAttribute('data-keep')); });
  $('sg-theta').addEventListener('input', function () { setTheta(+this.value); });
  $('sg-add').addEventListener('click', addDevice);
  $('sg-del').addEventListener('click', deleteDevice);
  $('sg-out').addEventListener('click', toggleRemoved);
  $('sg-fire1').addEventListener('click', function () {
    if (busy) return;
    // a single atom still in flight is replaced by the new one (and not counted)
    if (run.single && (run.dots.length || run.queue.length)) { run.counts.fired -= run.dots.length + run.queue.length; cancelRun(); }
    fire(1);
  });
  $('sg-fire100').addEventListener('click', function () { if (!busy) fire(100); });
  $('sg-fire1000').addEventListener('click', function () { if (!busy) fire(1000); });
  $('sg-clear').addEventListener('click', function () { clearRun(); setMsg(''); updatePanel(); draw(); });
  $('sg-test').addEventListener('click', test);
  $('sg-reset').addEventListener('click', function () { loadLevel(cur); });
  $('sg-next-round').addEventListener('click', nextRound);
  $('sg-presets').addEventListener('click', function (e) {
    var b = e.target.closest('button'); if (!b) return;
    var p = PRESETS[b.getAttribute('data-preset')]; if (!p) return;
    devs = p.devs(); sel = 0; changed(); setMsg(p.msg);
  });
  $('sg-ov-next').addEventListener('click', function () {
    var ok = $('sg-ov-next').textContent !== 'Try again';
    $('sg-overlay').hidden = true;
    if (!ok) { loadLevel(cur); return; }
    loadLevel(Math.min(cur + 1, LEVELS.length - 1));
  });
  $('sg-ov-stay').addEventListener('click', function () { $('sg-overlay').hidden = true; canvas.focus(); });
  $('sg-ov-reset').addEventListener('click', function () { best = [0, 0, 0, 0, 0, 0, 0]; save(); loadLevel(0); });

  canvas.addEventListener('pointerdown', function (e) {
    var rect = canvas.getBoundingClientRect(), x = e.clientX - rect.left, y = e.clientY - rect.top, g = geom();
    if (L().predict) return;
    // output beam hot spots
    for (var i = 0; i < devs.length; i++) {
      if (devs[i].removed) continue;
      var nd = g.nodes[i], hot = Math.max(14, Math.min(30, (g.slot - g.bw) * 0.5));
      if (x > nd.x1 && x < nd.x1 + hot) {
        if (Math.abs(y - (nd.yUp - 6)) < 16) { togglePort(i, 1); return; }
        if (Math.abs(y - (nd.yDn + 6)) < 16) { togglePort(i, -1); return; }
      }
    }
    for (var k = 0; k < devs.length; k++) {
      var n2 = g.nodes[k];
      if (x > n2.x0 - 6 && x < n2.x1 + 2 && Math.abs(y - g.y0) < g.bh / 2 + 16) { selectDevice(k); return; }
    }
  });
  canvas.addEventListener('keydown', function (e) {
    var lv = L(), d = devs[sel], handled = true;
    if (lv.predict || e.ctrlKey || e.metaKey || e.altKey) return;
    var key = e.key.length === 1 ? e.key.toLowerCase() : e.key;
    switch (key) {
      case 'ArrowLeft': selectDevice(Math.max(0, sel - 1)); break;
      case 'ArrowRight': selectDevice(Math.min(devs.length - 1, sel + 1)); break;
      case 'ArrowUp': case 'ArrowDown':
        if (d && !d.lockAxis) {
          var step = (e.shiftKey ? 15 : 5) * (e.key === 'ArrowUp' ? 1 : -1);
          if (lv.angles) setTheta((d.y ? 90 : d.theta) + step);
          else if (lv.axes.length) { var order = ['z', 'x', 'y'], curA = d.y ? 'y' : (d.theta === 90 ? 'x' : 'z'); setAxis(order[(order.indexOf(curA) + (step > 0 ? 1 : 2)) % 3]); }
        }
        break;
      case '1': case '+': setKeep('+'); break;
      case '2': case '-': setKeep('-'); break;
      case '3': case 'b': setKeep('both'); break;
      case 'Enter': case ' ': if (!busy) fire(100); break;
      case 'Delete': deleteDevice(); break;
      case 'o': toggleRemoved(); break;
      case 'a': addDevice(); break;
      default: handled = false;
    }
    if (handled) e.preventDefault();
  });
  window.addEventListener('resize', function () { draw(); });
  try { new MutationObserver(function () { draw(); }).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] }); } catch (e) { /* ignore */ }
  try { window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', function () { draw(); }); } catch (e) { /* ignore */ }

  // expose a tiny hook for automated tests
  window.SGLab = { exact: function () { return exact(devs); }, devs: function () { return devs; }, load: loadLevel, best: function () { return best.slice(); }, pred: pred, busy: function () { return busy; } };

  var first = 0;
  for (var q = 0; q < NLEV; q++) if (best[q] > 0) first = Math.min(q + 1, NLEV - 1);
  loadLevel(first);
})();

/* ===== Widget: A–B–C chain, middle magnet present or absent ===== */
(function () {
  'use strict';
  var cv = document.getElementById('sg-abc-plot');
  if (!cv || !window.QW || !QW.plot) return;
  var th = document.getElementById('sg-abc-theta'), out = document.getElementById('sg-abc-theta-out');
  var cseg = document.getElementById('sg-abc-c');
  var cmode = 'zm';
  function amps(theta) {
    var h = theta * Math.PI / 360, a = [1, 0];
    var bp = [Math.cos(h), Math.sin(h)], bm = [-Math.sin(h), Math.cos(h)];
    var c = cmode === 'zm' ? [0, 1] : [Math.SQRT1_2, Math.SQRT1_2];
    function d(u, v) { return u[0] * v[0] + u[1] * v[1]; }
    return [d(c, bp) * d(bp, a), d(c, bm) * d(bm, a)];
  }
  function withB(t) { var x = amps(t); return x[0] * x[0] + x[1] * x[1]; }
  function withoutB(t) { var x = amps(t); return (x[0] + x[1]) * (x[0] + x[1]); }
  var p = QW.plot(cv, { x: [0, 180], y: [0, 1], xLabel: 'angle of magnet B from z (degrees)', yLabel: 'P(reach c)', xTicks: [0, 30, 60, 90, 120, 150, 180], yTicks: 4, grid: true, legend: true, series: [] });
  function fmt(v) { return (Math.abs(v) < 5e-4 ? 0 : v).toFixed(3); }
  function update() {
    var t = +th.value, x = amps(t), w = withB(t), wo = withoutB(t);
    out.textContent = t + '°';
    p.set({ series: [
      { f: withB, color: 'accent', width: 2.4, label: 'with B' },
      { f: withoutB, color: 'accent2', width: 2.4, dash: [6, 4], label: 'without B' }
    ], vlines: [{ x: t, color: 'muted', dash: [4, 4] }], points: [{ x: t, y: w, r: 5, color: 'accent' }, { x: t, y: wo, r: 5, color: 'accent2' }] });
    document.getElementById('sg-abc-with').textContent = fmt(w);
    document.getElementById('sg-abc-without').textContent = fmt(wo);
    document.getElementById('sg-abc-amps').innerHTML = 'Route amplitudes: x<sub>+</sub> = ' + fmt(x[0]) + ', x<sub>−</sub> = ' + fmt(x[1]) +
      '. Sum of squares = ' + fmt(w) + '; square of sum = ' + fmt(wo) + '; interference term 2x<sub>+</sub>x<sub>−</sub> = ' + fmt(2 * x[0] * x[1]) + '.';
    var same = Math.abs(w - wo) < 5e-4, note = document.getElementById('sg-abc-note');
    var commutes = t === 0 || t === 180 || (cmode === 'xp' && t === 90);
    note.className = 'widget-note' + (same ? '' : ' bad');
    note.textContent = same ? (commutes ? 'Equal: B is parallel to A or to C, so B commutes with one of them and only one route counts.' : 'Equal here, although B commutes with neither A nor C: the interference term happens to vanish.')
      : 'Different! Measuring B removes the interference term.';
  }
  th.addEventListener('input', update);
  cseg.addEventListener('click', function (e) {
    var b = e.target.closest('button'); if (!b) return;
    cmode = b.getAttribute('data-c');
    Array.prototype.forEach.call(cseg.querySelectorAll('button'), function (x) { x.setAttribute('aria-pressed', x === b ? 'true' : 'false'); });
    update();
  });
  update();
})();

/* ===== Widget: Zeno ladder, N equal steps ===== */
(function () {
  'use strict';
  var cv = document.getElementById('sg-zeno-plot');
  if (!cv || !window.QW || !QW.plot) return;
  var sl = document.getElementById('sg-zeno-n'), out = document.getElementById('sg-zeno-n-out');
  function T(n) { return Math.pow(Math.cos(Math.PI / (2 * n)), 2 * n); }
  var data = []; for (var n = 1; n <= 30; n++) data.push([n, T(n)]);
  var p = QW.plot(cv, { x: [0, 30], y: [0, 1], xLabel: 'number of steps N', yLabel: 'share Sz+ → Sz−', xTicks: 6, yTicks: 4, grid: true, series: [] });
  function update() {
    var N = +sl.value, v = T(N);
    out.textContent = N;
    p.set({ series: [{ data: data, color: 'diagram', width: 1.6 }], points: [{ x: N, y: v, r: 6, color: 'accent2' }], hlines: [{ y: 1, color: 'muted', dash: [4, 4] }] });
    var angs = []; for (var k = 1; k < N; k++) angs.push(Math.round(180 * k / N * 10) / 10 + '°');
    document.getElementById('sg-zeno-val').textContent = (100 * v).toFixed(1) + '%';
    document.getElementById('sg-zeno-note').innerHTML = N === 1 ? 'N = 1: no magnet in between. The analyser alone sees an S<sub>z</sub>+ atom, so S<sub>z</sub>− gets 0%.'
      : (N - 1) + ' magnet' + (N > 2 ? 's' : '') + ' in between, at ' + angs.join(', ') + '. Each step is ' + (Math.round(1800 / N) / 10) + '° and passes cos²(' + (Math.round(900 / N) / 10) + '°) = ' + Math.pow(Math.cos(Math.PI / (2 * N)), 2).toFixed(4) + '.';
  }
  sl.addEventListener('input', update);
  update();
})();
