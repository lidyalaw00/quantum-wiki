/* ==========================================================
   Quantum Wiki — small plotting helper (canvas, no library)

   var p = QW.plot(canvasElement, {
     x: [-5, 5], y: [0, 1],            // axis ranges
     xLabel: 'x', yLabel: '|ψ(x)|²',   // plain-text labels
     xTicks: 5, yTicks: 4,             // rough number of ticks (or arrays of values)
     grid: true,
     series: [                          // curves
       { f: function (x) { return ... }, color: 'accent', width: 2.2,
         fill: true, dash: [5, 4], label: 'Re ψ', samples: 400 },
       { data: [[x0, y0], [x1, y1], ...], color: 'accent2' }
     ],
     bars:   [{ x: 0, y: 0.4, w: 0.8, color: 'diagram' }],
     points: [{ x: 1, y: 0.5, r: 5, color: 'accent2', label: 'A' }],
     vlines: [{ x: 0, color: 'muted', dash: [4, 4], label: '⟨x⟩' }],
     hlines: [{ y: 0.5, color: 'muted', dash: [4, 4] }],
     legend: true
   });
   p.set({ series: [...] });   // change options and redraw
   p.draw();

   Colours: 'accent', 'accent2', 'diagram', 'ink', 'muted', 'good',
   'bad', 'line' (read from the page's colour tokens, so the plot
   follows light and dark mode), or any CSS colour like '#c0f'.
   The canvas keeps the size CSS gives it; set a height in CSS,
   e.g. <canvas class="plot" style="height:260px"></canvas>.
   ========================================================== */
(function () {
  'use strict';
  var TOKENS = ['accent', 'accent2', 'diagram', 'ink', 'muted', 'good', 'bad', 'line', 'paper', 'soft', 'bg'];
  var all = [];

  function color(name) {
    if (!name) name = 'accent';
    if (TOKENS.indexOf(name) !== -1) {
      return getComputedStyle(document.documentElement).getPropertyValue('--' + name).trim() || '#888';
    }
    return name;
  }

  function niceTicks(lo, hi, n) {
    if (Array.isArray(n)) return n;
    n = n || 5;
    var span = hi - lo;
    if (!(span > 0)) return [lo];
    var step = Math.pow(10, Math.floor(Math.log10(span / n)));
    var err = (n * step) / span;
    if (err <= 0.15) step *= 10; else if (err <= 0.35) step *= 5; else if (err <= 0.75) step *= 2;
    var out = [];
    for (var v = Math.ceil(lo / step) * step; v <= hi + step * 1e-9; v += step) out.push(Math.abs(v) < step * 1e-9 ? 0 : v);
    return out;
  }
  function fmt(v) {
    if (Math.abs(v) >= 1000 || (Math.abs(v) < 0.01 && v !== 0)) return v.toExponential(0);
    return String(Math.round(v * 1000) / 1000);
  }

  function Plot(canvas, opts) {
    this.c = canvas;
    this.o = {};
    this.set(opts || {}, true);
    var self = this;
    if (window.ResizeObserver) new ResizeObserver(function () { self.draw(); }).observe(canvas);
    all.push(this);
    this.draw();
  }
  Plot.prototype.set = function (opts, silent) {
    for (var k in opts) if (Object.prototype.hasOwnProperty.call(opts, k)) this.o[k] = opts[k];
    if (!silent) this.draw();
    return this;
  };
  Plot.prototype.draw = function () {
    var c = this.c, o = this.o;
    var w = c.clientWidth, h = c.clientHeight;
    if (!w || !h) return;
    var dpr = window.devicePixelRatio || 1;
    if (c.width !== Math.round(w * dpr) || c.height !== Math.round(h * dpr)) {
      c.width = Math.round(w * dpr); c.height = Math.round(h * dpr);
    }
    var g = c.getContext('2d');
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, w, h);

    var font = getComputedStyle(document.body).fontFamily;
    var padL = o.padLeft != null ? o.padLeft : (o.yLabel ? 50 : 40), padR = 12, padT = o.legend ? 26 : 12, padB = o.xLabel ? 40 : 26;
    var X = o.x || [0, 1], Y = o.y || [0, 1];
    var pw = w - padL - padR, ph = h - padT - padB;
    function sx(x) { return padL + (x - X[0]) / (X[1] - X[0]) * pw; }
    function sy(y) { return padT + (1 - (y - Y[0]) / (Y[1] - Y[0])) * ph; }
    this.sx = sx; this.sy = sy;
    this.toData = function (px, py) { return [X[0] + (px - padL) / pw * (X[1] - X[0]), Y[0] + (1 - (py - padT) / ph) * (Y[1] - Y[0])]; };

    var muted = color('muted'), line = color('line'), ink = color('ink');
    g.font = '12px ' + font;
    g.lineWidth = 1;

    // grid and ticks
    var xt = niceTicks(X[0], X[1], o.xTicks), yt = niceTicks(Y[0], Y[1], o.yTicks);
    g.strokeStyle = line; g.fillStyle = muted;
    g.textAlign = 'center'; g.textBaseline = 'top';
    xt.forEach(function (v) {
      var px = sx(v);
      if (o.grid !== false) { g.globalAlpha = 0.7; g.beginPath(); g.moveTo(px, padT); g.lineTo(px, padT + ph); g.stroke(); g.globalAlpha = 1; }
      g.fillText(o.xFormat ? o.xFormat(v) : fmt(v), px, padT + ph + 6);
    });
    g.textAlign = 'right'; g.textBaseline = 'middle';
    yt.forEach(function (v) {
      var py = sy(v);
      if (o.grid !== false) { g.globalAlpha = 0.7; g.beginPath(); g.moveTo(padL, py); g.lineTo(padL + pw, py); g.stroke(); g.globalAlpha = 1; }
      g.fillText(o.yFormat ? o.yFormat(v) : fmt(v), padL - 6, py);
    });
    // axes through zero (if visible), else frame
    g.strokeStyle = muted; g.lineWidth = 1.2;
    var y0 = (Y[0] <= 0 && Y[1] >= 0) ? sy(0) : padT + ph;
    g.beginPath(); g.moveTo(padL, y0); g.lineTo(padL + pw, y0); g.stroke();
    g.beginPath(); g.moveTo(padL, padT); g.lineTo(padL, padT + ph); g.stroke();
    if (o.xLabel) { g.fillStyle = ink; g.textAlign = 'center'; g.textBaseline = 'bottom'; g.fillText(o.xLabel, padL + pw / 2, h - 2); }
    if (o.yLabel) {
      g.save(); g.translate(12, padT + ph / 2); g.rotate(-Math.PI / 2);
      g.fillStyle = ink; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(o.yLabel, 0, 0); g.restore();
    }

    g.save();
    g.beginPath(); g.rect(padL, padT - 1, pw, ph + 2); g.clip();

    (o.bars || []).forEach(function (b) {
      var c0 = color(b.color || 'diagram');
      var x1 = sx(b.x - (b.w || 0.8) / 2), x2 = sx(b.x + (b.w || 0.8) / 2);
      var top = sy(b.y), base = sy(Math.max(Y[0], Math.min(0, Y[1])));
      g.fillStyle = c0; g.globalAlpha = b.alpha != null ? b.alpha : 0.85;
      g.fillRect(Math.min(x1, x2), Math.min(top, base), Math.abs(x2 - x1), Math.abs(base - top));
      g.globalAlpha = 1;
    });

    (o.hlines || []).forEach(function (l) {
      g.strokeStyle = color(l.color || 'muted'); g.lineWidth = l.width || 1.2; g.setLineDash(l.dash || [4, 4]);
      g.beginPath(); g.moveTo(padL, sy(l.y)); g.lineTo(padL + pw, sy(l.y)); g.stroke(); g.setLineDash([]);
    });
    (o.vlines || []).forEach(function (l) {
      g.strokeStyle = color(l.color || 'muted'); g.lineWidth = l.width || 1.2; g.setLineDash(l.dash || [4, 4]);
      g.beginPath(); g.moveTo(sx(l.x), padT); g.lineTo(sx(l.x), padT + ph); g.stroke(); g.setLineDash([]);
    });

    (o.series || []).forEach(function (s) {
      var pts = s.data;
      if (!pts && s.f) {
        var n = s.samples || Math.max(200, Math.round(pw));
        pts = [];
        for (var i = 0; i <= n; i++) {
          var x = X[0] + (X[1] - X[0]) * i / n;
          pts.push([x, s.f(x)]);
        }
      }
      if (!pts || !pts.length) return;
      var col = color(s.color);
      if (s.fill) {
        var base = sy(Math.max(Y[0], Math.min(0, Y[1])));
        g.beginPath(); g.moveTo(sx(pts[0][0]), base);
        pts.forEach(function (p) { g.lineTo(sx(p[0]), sy(p[1])); });
        g.lineTo(sx(pts[pts.length - 1][0]), base); g.closePath();
        g.fillStyle = col; g.globalAlpha = s.fillAlpha != null ? s.fillAlpha : 0.16; g.fill(); g.globalAlpha = 1;
      }
      g.strokeStyle = col; g.lineWidth = s.width || 2.2; g.setLineDash(s.dash || []);
      g.lineJoin = 'round'; g.lineCap = 'round';
      g.beginPath();
      var started = false;
      pts.forEach(function (p) {
        if (!isFinite(p[1])) { started = false; return; }
        if (!started) { g.moveTo(sx(p[0]), sy(p[1])); started = true; } else g.lineTo(sx(p[0]), sy(p[1]));
      });
      g.stroke(); g.setLineDash([]);
    });

    (o.points || []).forEach(function (p) {
      g.fillStyle = color(p.color || 'accent2');
      g.beginPath(); g.arc(sx(p.x), sy(p.y), p.r || 5, 0, 2 * Math.PI); g.fill();
    });
    g.restore();

    // labels drawn unclipped
    g.font = '12px ' + font; g.textBaseline = 'bottom'; g.textAlign = 'left';
    (o.points || []).forEach(function (p) { if (p.label) { g.fillStyle = ink; g.fillText(p.label, sx(p.x) + 7, sy(p.y) - 4); } });
    (o.vlines || []).forEach(function (l) { if (l.label) { g.fillStyle = color(l.color || 'muted'); g.textAlign = 'center'; g.fillText(l.label, sx(l.x), padT - 2 + (o.legend ? 0 : 12)); g.textAlign = 'left'; } });

    if (o.legend) {
      var lx = padL + 4;
      g.textBaseline = 'middle';
      (o.series || []).forEach(function (s) {
        if (!s.label) return;
        g.strokeStyle = color(s.color); g.lineWidth = 3; g.setLineDash(s.dash || []);
        g.beginPath(); g.moveTo(lx, 10); g.lineTo(lx + 18, 10); g.stroke(); g.setLineDash([]);
        g.fillStyle = ink; g.fillText(s.label, lx + 23, 10);
        lx += 23 + g.measureText(s.label).width + 16;
      });
    }
  };

  function redrawAll() { all.forEach(function (p) { p.draw(); }); }
  if (window.MutationObserver) new MutationObserver(redrawAll).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  if (window.matchMedia) {
    var mq = window.matchMedia('(prefers-color-scheme: dark)');
    if (mq.addEventListener) mq.addEventListener('change', redrawAll);
  }

  window.QW = window.QW || {};
  window.QW.plot = function (canvas, opts) { return new Plot(canvas, opts); };
  window.QW.color = color;
  /* Small helpers that many widgets need */
  window.QW.fmt = function (v, d) { d = d == null ? 3 : d; var s = v.toFixed(d); return s === '-' + (0).toFixed(d) ? (0).toFixed(d) : s; };
  window.QW.tex = function (el, src, display) {
    if (window.katex) window.katex.render(src, el, { throwOnError: false, displayMode: !!display });
    else el.textContent = src;
  };
})();
