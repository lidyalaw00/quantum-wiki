/* Qubit projectors page: the "projector builder" widget. */
(function () {
  'use strict';

  var $ = function (id) { return document.getElementById(id); };
  var th = $('b-theta'), ph = $('b-phi'), ln = $('b-len');
  if (!th || !ph || !ln) return;
  var svg = $('b-sphere');
  var NS = 'http://www.w3.org/2000/svg';
  var R = 92;

  /* A simple slanted drawing: z up, y to the right, x towards the viewer (down-left). */
  function project(x, y, z) {
    return [R * (y - 0.42 * x), -R * (z - 0.30 * x)];
  }
  function el(name, attrs) {
    var e = document.createElementNS(NS, name);
    for (var k in attrs) e.setAttribute(k, attrs[k]);
    svg.appendChild(e);
    return e;
  }
  function line(a, b, cls) {
    return el('line', { x1: a[0], y1: a[1], x2: b[0], y2: b[1], 'class': cls });
  }
  function text(p, s, anchor) {
    var t = el('text', { x: p[0], y: p[1], 'text-anchor': anchor || 'middle', 'dominant-baseline': 'middle' });
    t.textContent = s;
    return t;
  }

  /* Static parts of the sketch */
  el('circle', { cx: 0, cy: 0, r: R, 'class': 'outline' });
  var eq = [];
  for (var k = 0; k <= 72; k++) {
    var t = k / 72 * 2 * Math.PI;
    var p = project(Math.cos(t), Math.sin(t), 0);
    eq.push(p[0].toFixed(1) + ',' + p[1].toFixed(1));
  }
  el('polyline', { points: eq.join(' '), 'class': 'equator' });
  line(project(-1, 0, 0), project(1.25, 0, 0), 'ax');
  line(project(0, -1, 0), project(0, 1.2, 0), 'ax');
  line(project(0, 0, -1), project(0, 0, 1), 'ax');
  text(project(0, 0, 1.17), '|0⟩');
  text(project(0, 0, -1.17), '|1⟩');
  text(project(1.42, 0, 0), 'x');
  text(project(0, 1.3, 0), 'y');
  var shadow1 = line([0, 0], [0, 0], 'shadow-line');
  var shadow2 = line([0, 0], [0, 0], 'shadow-line');
  var vec = line([0, 0], [0, 0], 'vec');
  var tip = el('circle', { cx: 0, cy: 0, r: 5, 'class': 'tip' });

  function num(v) {
    var r = Math.round(v * 100) / 100;
    if (Object.is(r, -0) || Math.abs(r) < 0.005) r = 0;
    return r.toFixed(2);
  }
  /* Format a + b i for KaTeX */
  function complex(a, b) {
    var ra = Math.abs(a) < 0.005 ? 0 : a;
    var rb = Math.abs(b) < 0.005 ? 0 : b;
    if (rb === 0) return num(ra);
    if (ra === 0) return (rb < 0 ? '-' : '') + num(Math.abs(rb)) + 'i';
    return num(ra) + (rb < 0 ? ' - ' : ' + ') + num(Math.abs(rb)) + 'i';
  }
  function tex(target, src) {
    if (window.katex) {
      window.katex.render(src, target, { throwOnError: false, displayMode: true });
    } else {
      target.textContent = src;
    }
  }

  function update() {
    var theta = Number(th.value) * Math.PI / 180;
    var phi = Number(ph.value) * Math.PI / 180;
    var L = Number(ln.value) / 100;
    var x = L * Math.sin(theta) * Math.cos(phi);
    var y = L * Math.sin(theta) * Math.sin(phi);
    var z = L * Math.cos(theta);

    $('b-theta-out').textContent = th.value + '°';
    $('b-phi-out').textContent = ph.value + '°';
    $('b-len-out').textContent = L.toFixed(2);

    /* Sketch */
    var o = [0, 0], end = project(x, y, z), foot = project(x, y, 0);
    vec.setAttribute('x2', end[0]); vec.setAttribute('y2', end[1]);
    tip.setAttribute('cx', end[0]); tip.setAttribute('cy', end[1]);
    shadow1.setAttribute('x1', o[0]); shadow1.setAttribute('y1', o[1]);
    shadow1.setAttribute('x2', foot[0]); shadow1.setAttribute('y2', foot[1]);
    shadow2.setAttribute('x1', foot[0]); shadow2.setAttribute('y1', foot[1]);
    shadow2.setAttribute('x2', end[0]); shadow2.setAttribute('y2', end[1]);

    /* Maths */
    tex($('b-vec'), '\\mathbf r = (' + num(x) + ',\\ ' + num(y) + ',\\ ' + num(z) + ')');
    tex($('b-matrix'),
      '\\Pi = \\begin{pmatrix} ' +
      complex((1 + z) / 2, 0) + ' & ' + complex(x / 2, -y / 2) + ' \\\\ ' +
      complex(x / 2, y / 2) + ' & ' + complex((1 - z) / 2, 0) + ' \\end{pmatrix}');

    var e1 = (1 + L) / 2, e2 = (1 - L) / 2;
    var isProj = L > 0.995;
    $('c-trace').innerHTML = '<span class="ok">✓ 1.00</span>';
    $('c-eig').innerHTML = '<span class="' + (isProj ? 'ok' : 'no') + '">' + num(e1) + ' and ' + num(e2) + '</span>';
    $('c-proj').innerHTML = isProj ? '<span class="ok">✓ yes</span>' : '<span class="no">✗ no</span>';

    var msg = $('b-msg');
    if (isProj) {
      msg.textContent = 'This is a rank-one projector. The arrow has length 1, so it ends on the surface of the Bloch sphere, and the eigenvalues are exactly 1 and 0.';
      msg.className = 'widget-note';
    } else {
      msg.textContent = 'Not a projector. The arrow is shorter than 1, so the eigenvalues are ' + num(e1) + ' and ' + num(e2) +
        ' instead of 1 and 0. Squaring changes the matrix: Π² − Π = (|r|² − 1)/4 · I = ' + num((L * L - 1) / 4) +
        ' · I. A matrix like this describes a mixed state, not a measurement outcome.';
      msg.className = 'widget-note bad';
    }
  }

  [th, ph, ln].forEach(function (inp) { inp.addEventListener('input', update); });
  document.querySelectorAll('#b-presets button').forEach(function (b) {
    b.addEventListener('click', function () {
      th.value = b.getAttribute('data-t');
      ph.value = b.getAttribute('data-p');
      ln.value = '100';
      update();
    });
  });
  update();
})();
