/* Projectors page: small matrices + the four-level projector demo. */
(function () {
  'use strict';

  /* Draw the 4x4 diagonal matrices next to each example. */
  document.querySelectorAll('.matrix[data-rank]').forEach(function (m) {
    var r = Number(m.getAttribute('data-rank'));
    for (var i = 0; i < 4; i++) {
      for (var j = 0; j < 4; j++) {
        var s = document.createElement('span');
        var one = i === j && i < r;
        s.textContent = one ? '1' : '0';
        if (one) s.className = 'on';
        m.appendChild(s);
      }
    }
  });

  var sliders = document.getElementById('sliders');
  var post = document.getElementById('post-state');
  if (!sliders || !post) return;

  var rank = 2;
  var weights = [25, 25, 25, 25];
  var inputs = [], values = [], fills = [], postValues = [];

  for (var i = 0; i < 4; i++) {
    (function (i) {
      var row = document.createElement('div');
      row.className = 'slider-row';
      var label = document.createElement('label');
      label.htmlFor = 'weight-' + i;
      label.textContent = '|' + i + '⟩';
      var input = document.createElement('input');
      input.type = 'range'; input.min = '0'; input.max = '100'; input.step = '1';
      input.value = String(weights[i]); input.id = 'weight-' + i;
      input.setAttribute('aria-label', 'Starting weight of basis state ' + i);
      var value = document.createElement('output');
      value.htmlFor = input.id;
      input.addEventListener('input', function () { weights[i] = Number(input.value); update(); });
      row.append(label, input, value);
      sliders.appendChild(row);
      inputs.push(input); values.push(value);

      var out = document.createElement('div');
      out.className = 'state-row';
      var name = document.createElement('span');
      name.textContent = '|' + i + '⟩';
      var track = document.createElement('div');
      track.className = 'state-track';
      var fill = document.createElement('div');
      fill.className = 'state-fill';
      track.appendChild(fill);
      var v = document.createElement('output');
      out.append(name, track, v);
      post.appendChild(out);
      fills.push(fill); postValues.push(v);
    })(i);
  }

  function update() {
    var total = weights.reduce(function (a, b) { return a + b; }, 0);
    var kept = weights.slice(0, rank).reduce(function (a, b) { return a + b; }, 0);
    var p = total ? kept / total : 0;
    document.getElementById('prob').textContent = total ? (p * 100).toFixed(1) + '%' : '—';
    document.getElementById('prob-bar').style.width = (p * 100) + '%';
    values.forEach(function (el, i) {
      el.textContent = total ? Math.round(100 * weights[i] / total) + '%' : '0%';
    });
    for (var i = 0; i < 4; i++) {
      var v = kept && i < rank ? weights[i] / kept : 0;
      fills[i].style.width = (v * 100) + '%';
      postValues[i].textContent = kept ? (v * 100).toFixed(0) + '%' : '—';
    }
    var note = document.getElementById('sim-note');
    note.textContent =
      !total ? 'All weights are zero. Move a slider to make a state.' :
      !kept ? 'This outcome can never happen: the state has no part inside the kept subspace.' :
      rank === 4 ? 'The projector is the identity, so the state does not change.' :
      'The kept parts are rescaled to add up to 100%. The other parts are removed.';
    note.className = (!kept && total) ? 'widget-note bad' : 'widget-note';
    document.querySelectorAll('#rank-buttons button').forEach(function (b) {
      b.setAttribute('aria-pressed', String(Number(b.getAttribute('data-rank')) === rank));
    });
  }

  document.querySelectorAll('#rank-buttons button').forEach(function (b) {
    b.addEventListener('click', function () { rank = Number(b.getAttribute('data-rank')); update(); });
  });
  document.getElementById('reset').addEventListener('click', function () {
    rank = 2;
    weights.fill(25);
    inputs.forEach(function (inp, j) { inp.value = String(weights[j]); });
    update();
  });
  update();
})();
