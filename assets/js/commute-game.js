/* Commute or Not? — card game about commutators + spin-1/2 commutator calculator */
(function () {
  'use strict';

  function $(id) { return document.getElementById(id); }
  function tex(el, s, d) { if (window.QW && QW.tex) QW.tex(el, s, d); else el.textContent = s; }
  function math(el) { if (window.QW && QW.renderMath) QW.renderMath(el); }
  function shuffle(a) {
    for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; }
    return a;
  }

  /* ---------------- Chapters ---------------- */
  var SP = { u: 'spin-half.html', t: '1.7 Spin ½ operators' };
  var CO = { u: 'compatible.html', t: '1.8 Compatible and incompatible observables' };
  var PM = { u: 'position-momentum.html', t: '1.11 Position, momentum and translation' };
  var HO = { u: 'harmonic-oscillator.html', t: '2.5 The harmonic oscillator' };
  var RO = { u: 'rotations.html', t: '3.1 Rotations and angular momentum' };
  var PR = { u: 'projectors.html', t: '1.5+ Projectors' };
  var UN = { u: 'uncertainty.html', t: '1.9 Variance and uncertainty' };

  /* ---------------- The deck ----------------
     b: bracket (TeX), v: value (TeX), t: three wrong values for the Value rounds,
     l: level (1 basic, 2 standard, 3 expert), c: context line, w: one-line reason, ch: chapter. */
  var DECK = [
    // ---- level 1 ----
    { b: '[S_x,S_y]', v: 'i\\hbar S_z', t: ['-i\\hbar S_z', '\\hbar S_z', 'i\\hbar S_x'], l: 1, c: 'Spin ½', w: 'Cyclic order \\(x\\to y\\to z\\): \\(\\epsilon_{xyz}=+1\\), so \\([S_x,S_y]=i\\hbar S_z\\).', ch: SP },
    { b: '[S_y,S_z]', v: 'i\\hbar S_x', t: ['-i\\hbar S_x', 'i\\hbar S_y', '0'], l: 1, c: 'Spin ½', w: '\\(y\\to z\\to x\\) is cyclic, so \\([S_y,S_z]=+i\\hbar S_x\\).', ch: SP },
    { b: '[S_z,S_x]', v: 'i\\hbar S_y', t: ['-i\\hbar S_y', 'i\\hbar S_z', '2i\\hbar S_y'], l: 1, c: 'Spin ½', w: '\\(z\\to x\\to y\\) is cyclic, so \\([S_z,S_x]=+i\\hbar S_y\\).', ch: SP },
    { b: '[S_y,S_x]', v: '-i\\hbar S_z', t: ['i\\hbar S_z', '0', '-\\hbar S_z'], l: 1, c: 'Spin ½', w: 'Swapping flips the sign: \\([S_y,S_x]=-[S_x,S_y]=-i\\hbar S_z\\).', ch: SP },
    { b: '[S_x,S_x]', v: '0', t: ['i\\hbar S_x', '\\tfrac14\\hbar^2', 'i\\hbar S_z'], l: 1, c: 'Spin ½', w: 'Every operator commutes with itself: \\([A,A]=AA-AA=0\\).', ch: SP },
    { b: '[S^2,S_z]', v: '0', t: ['i\\hbar S_z', '\\tfrac34\\hbar^2', '\\hbar S_z'], l: 1, c: 'Spin ½', w: '\\(S^2=\\tfrac34\\hbar^2\\,\\mathbb I\\) for spin ½, and the identity commutes with everything. (\\([S^2,S_i]=0\\) holds for any spin.)', ch: SP },
    { b: '[x,p]', v: 'i\\hbar', t: ['\\hbar', '-i\\hbar', '0'], l: 1, c: 'One dimension, \\(p=p_x\\)', w: 'The canonical commutator: momentum generates translations, so \\([x,p]=i\\hbar\\,\\mathbb I\\). It must carry an \\(i\\).', ch: PM },
    { b: '[x,p_y]', v: '0', t: ['i\\hbar', '-i\\hbar', 'i\\hbar\\,y'], l: 1, c: 'Three dimensions', w: '\\([x_i,p_j]=i\\hbar\\delta_{ij}\\): different directions commute. A shift along \\(y\\) does not change \\(x\\).', ch: PM },
    { b: '[p_x,p_y]', v: '0', t: ['i\\hbar', 'i\\hbar p_z', '\\hbar'], l: 1, c: 'Three dimensions', w: 'Translations along \\(x\\) and \\(y\\) commute, so their generators do: \\([p_i,p_j]=0\\).', ch: PM },
    { b: '[x,y]', v: '0', t: ['i\\hbar', 'i\\hbar z', '1'], l: 1, c: 'Three dimensions', w: 'Position components commute: \\([x_i,x_j]=0\\), so \\(|x,y,z\\rangle\\) are common eigenkets.', ch: PM },
    { b: '[p,x]', v: '-i\\hbar', t: ['i\\hbar', '\\hbar', '0'], l: 1, c: 'One dimension, \\(p=p_x\\)', w: 'Swap the order of \\([x,p]=i\\hbar\\): \\([p,x]=-i\\hbar\\).', ch: PM },
    { b: '[H,\\mathbb I]', v: '0', t: ['H', 'i\\hbar', '-H'], l: 1, c: 'Any Hamiltonian', w: 'The identity (and any number times it) commutes with every operator: \\(H\\mathbb I=\\mathbb IH\\).', ch: CO },
    { b: '[J_x,J_y]', v: 'i\\hbar J_z', t: ['-i\\hbar J_z', '0', 'i\\hbar J_x'], l: 1, c: 'Any angular momentum', w: 'Fundamental commutation relation \\([J_i,J_j]=i\\hbar\\epsilon_{ijk}J_k\\), forced by non-commuting rotations.', ch: RO },
    { b: '[J^2,J_z]', v: '0', t: ['i\\hbar J_z', 'i\\hbar J^2', '\\hbar J_z'], l: 1, c: 'Any angular momentum', w: '\\(J^2\\) commutes with each component, so states can carry both labels \\(|j,m\\rangle\\).', ch: RO },
    { b: '[\\mathbf L^2,L_z]', v: '0', t: ['i\\hbar L_z', 'i\\hbar L_x', '\\hbar^2'], l: 1, c: 'Orbital angular momentum', w: '\\(\\mathbf L^2\\) and \\(L_z\\) are compatible; they share the eigenkets \\(|\\ell,m_\\ell\\rangle\\).', ch: CO },
    // ---- level 2 ----
    { b: '[a,a^\\dagger]', v: '1', t: ['0', '-1', 'i\\hbar'], l: 2, c: 'Oscillator ladder operators', w: 'From \\([x,p]=i\\hbar\\): the two cross terms each give \\(\\tfrac12\\), so \\([a,a^\\dagger]=1\\) (no \\(\\hbar\\)).', ch: HO },
    { b: '[a^\\dagger,a]', v: '-1', t: ['1', '0', 'N'], l: 2, c: 'Oscillator ladder operators', w: 'Swap the order of \\([a,a^\\dagger]=1\\): \\([a^\\dagger,a]=-1\\).', ch: HO },
    { b: '[N,a]', v: '-a', t: ['a', 'a^\\dagger', '0'], l: 2, c: 'Oscillator, \\(N=a^\\dagger a\\)', w: '\\([a^\\dagger a,a]=[a^\\dagger,a]a=-a\\). That is why \\(a\\) lowers \\(n\\) by one.', ch: HO },
    { b: '[N,a^\\dagger]', v: 'a^\\dagger', t: ['-a^\\dagger', 'a', '1'], l: 2, c: 'Oscillator, \\(N=a^\\dagger a\\)', w: '\\([a^\\dagger a,a^\\dagger]=a^\\dagger[a,a^\\dagger]=a^\\dagger\\). So \\(a^\\dagger\\) raises \\(n\\) by one.', ch: HO },
    { b: '[H,N]', v: '0', t: ['\\hbar\\omega', 'N', '\\hbar\\omega N'], l: 2, c: 'Oscillator, \\(H=\\hbar\\omega(N+\\tfrac12)\\)', w: '\\(H\\) is a function of \\(N\\) alone, and \\([A,f(A)]=0\\). They share the eigenkets \\(|n\\rangle\\).', ch: HO },
    { b: '[H_{\\text{free}},p]', v: '0', t: ['i\\hbar p/m', '-i\\hbar', '2i\\hbar p'], l: 2, c: 'Free particle, \\(H=p^2/2m\\)', w: '\\(H_{\\text{free}}\\) is a function of \\(p\\) only, so it commutes with \\(p\\): momentum is conserved.', ch: PM },
    { b: '[\\sigma_x,\\sigma_y]', v: '2i\\sigma_z', t: ['i\\sigma_z', 'i\\hbar\\sigma_z', '0'], l: 2, c: 'Pauli matrices', w: '\\([\\sigma_i,\\sigma_j]=2i\\epsilon_{ijk}\\sigma_k\\). Note the 2: \\(\\sigma_k=2S_k/\\hbar\\).', ch: SP },
    { b: '[\\sigma_y,\\sigma_z]', v: '2i\\sigma_x', t: ['-2i\\sigma_x', 'i\\sigma_x', '2\\sigma_x'], l: 2, c: 'Pauli matrices', w: 'Cyclic \\(y\\to z\\to x\\): \\([\\sigma_y,\\sigma_z]=2i\\sigma_x\\).', ch: SP },
    { b: '\\{\\sigma_x,\\sigma_y\\}', v: '0', t: ['2i\\sigma_z', '2\\,\\mathbb I', 'i\\sigma_z'], l: 2, c: 'Anticommutator \\(\\{A,B\\}=AB+BA\\)', w: '\\(\\sigma_x\\sigma_y=i\\sigma_z\\) and \\(\\sigma_y\\sigma_x=-i\\sigma_z\\) cancel: different Pauli matrices anticommute.', ch: SP, anti: true },
    { b: '\\{\\sigma_x,\\sigma_x\\}', v: '2\\,\\mathbb I', t: ['0', '\\mathbb I', '2i\\sigma_x'], l: 2, c: 'Anticommutator \\(\\{A,B\\}=AB+BA\\)', w: '\\(\\sigma_x^2=\\mathbb I\\), so \\(\\{\\sigma_x,\\sigma_x\\}=2\\sigma_x^2=2\\,\\mathbb I\\) (\\(\\{\\sigma_i,\\sigma_j\\}=2\\delta_{ij}\\mathbb I\\)).', ch: SP, anti: true },
    { b: '[J_z,J_y]', v: '-i\\hbar J_x', t: ['i\\hbar J_x', '0', '-i\\hbar J_z'], l: 2, c: 'Any angular momentum', w: '\\(z\\to y\\) runs against the cycle: \\(\\epsilon_{zyx}=-1\\), so \\([J_z,J_y]=-i\\hbar J_x\\).', ch: RO },
    { b: '[L_z,x]', v: 'i\\hbar\\,y', t: ['-i\\hbar\\,y', 'i\\hbar\\,x', '0'], l: 2, c: '\\(L_z=xp_y-yp_x\\)', w: '\\([xp_y-yp_x,x]=-y[p_x,x]=i\\hbar y\\): \\(L_z\\) turns \\(x\\) towards \\(y\\).', ch: RO },
    { b: '[S_z,S_+]', v: '\\hbar S_+', t: ['-\\hbar S_+', '0', 'i\\hbar S_+'], l: 2, c: 'Spin ½, \\(S_\\pm=S_x\\pm iS_y\\)', w: '\\([S_z,S_x]+i[S_z,S_y]=i\\hbar S_y+\\hbar S_x=\\hbar S_+\\): \\(S_+\\) raises \\(m\\) by one.', ch: SP },
    { b: '[\\,|0\\rangle\\langle0|,\\,|1\\rangle\\langle1|\\,]', v: '0', t: ['|0\\rangle\\langle1|', '\\mathbb I', '\\tfrac{i}{2}\\sigma_y'], l: 2, c: 'Projectors', w: 'Orthogonal projectors commute: \\(P_0P_1=|0\\rangle\\langle0|1\\rangle\\langle1|=0=P_1P_0\\).', ch: PR },
    { b: '[S_x,S^2]', v: '0', t: ['i\\hbar S_x', '-i\\hbar S_z', '\\tfrac34\\hbar^2'], l: 2, c: 'Spin ½', w: '\\(S^2\\) commutes with every component \\(S_i\\), so it is compatible with \\(S_x\\) too.', ch: SP },
    { b: '[y,p_x]', v: '0', t: ['i\\hbar', '-i\\hbar', 'i\\hbar\\,x'], l: 2, c: 'Three dimensions', w: '\\([y,p_x]=0\\): \\(y\\) and \\(p_x\\) refer to different axes, so both can be sharp (no uncertainty limit).', ch: UN },
    // ---- level 3 ----
    { b: '[x^2,p]', v: '2i\\hbar\\,x', t: ['i\\hbar\\,x', '2i\\hbar\\,p', '-2i\\hbar\\,x'], l: 3, c: 'One dimension', w: 'Product rule: \\(x[x,p]+[x,p]x=2i\\hbar x\\). Pattern: \\([f(x),p]=i\\hbar f\'(x)\\).', ch: PM },
    { b: '[x,p^2]', v: '2i\\hbar\\,p', t: ['i\\hbar\\,p', '2i\\hbar\\,x', '0'], l: 3, c: 'One dimension', w: 'Product rule: \\([x,p]p+p[x,p]=2i\\hbar p\\). Pattern: \\([x,g(p)]=i\\hbar g\'(p)\\).', ch: PM },
    { b: '[p,x^2]', v: '-2i\\hbar\\,x', t: ['2i\\hbar\\,x', '-i\\hbar\\,x', '-2i\\hbar\\,p'], l: 3, c: 'One dimension', w: 'Swap the order of \\([x^2,p]=2i\\hbar x\\): the sign flips.', ch: PM },
    { b: '[x^3,p]', v: '3i\\hbar\\,x^2', t: ['i\\hbar\\,x^2', '3i\\hbar\\,x', '2i\\hbar\\,x^2'], l: 3, c: 'One dimension', w: '\\(x^2[x,p]+[x^2,p]x=i\\hbar x^2+2i\\hbar x^2=3i\\hbar x^2\\), the derivative of \\(x^3\\) times \\(i\\hbar\\).', ch: PM },
    { b: '[x,H_{\\text{free}}]', v: 'i\\hbar\\,p/m', t: ['0', '2i\\hbar\\,p', '-i\\hbar\\,p/m'], l: 3, c: 'Free particle, \\(H=p^2/2m\\)', w: '\\([x,p^2]/2m=2i\\hbar p/2m=i\\hbar p/m\\): position changes with velocity \\(p/m\\).', ch: PM },
    { b: '[L_z,y]', v: '-i\\hbar\\,x', t: ['i\\hbar\\,x', 'i\\hbar\\,y', '0'], l: 3, c: '\\(L_z=xp_y-yp_x\\)', w: '\\([xp_y,y]=x[p_y,y]=-i\\hbar x\\): \\(L_z\\) turns \\(y\\) towards \\(-x\\).', ch: RO },
    { b: '[L_z,z]', v: '0', t: ['i\\hbar\\,z', 'i\\hbar\\,x', '-i\\hbar\\,y'], l: 3, c: '\\(L_z=xp_y-yp_x\\)', w: '\\(L_z\\) contains no \\(p_z\\), so it commutes with \\(z\\): a rotation about \\(z\\) leaves \\(z\\) alone.', ch: RO },
    { b: '[L_z,p_x]', v: 'i\\hbar\\,p_y', t: ['-i\\hbar\\,p_y', 'i\\hbar\\,y', '0'], l: 3, c: '\\(L_z=xp_y-yp_x\\)', w: '\\([xp_y,p_x]=[x,p_x]p_y=i\\hbar p_y\\). \\(\\vec p\\) is a vector, so it rotates like \\(\\vec r\\).', ch: RO },
    { b: '\\{S_x,S_y\\}', v: '0', t: ['i\\hbar S_z', '\\tfrac12\\hbar^2', '2i\\hbar S_z'], l: 3, c: 'Spin ½, anticommutator', w: '\\(\\{S_j,S_k\\}=\\tfrac12\\hbar^2\\delta_{jk}\\mathbb I\\): different spin-½ components anticommute.', ch: SP, anti: true },
    { b: '\\{S_z,S_z\\}', v: '\\tfrac12\\hbar^2', t: ['0', '\\tfrac14\\hbar^2', '\\hbar^2'], l: 3, c: 'Spin ½, anticommutator', w: '\\(S_z^2=\\tfrac14\\hbar^2\\mathbb I\\), so \\(\\{S_z,S_z\\}=2S_z^2=\\tfrac12\\hbar^2\\,\\mathbb I\\).', ch: SP, anti: true },
    { b: '[S_x^2,S_y]', v: '0', t: ['i\\hbar S_z', '2i\\hbar S_xS_z', '\\tfrac14\\hbar^2'], l: 3, c: 'Spin ½ (trap!)', w: 'For spin ½, \\(S_x^2=\\tfrac14\\hbar^2\\mathbb I\\) is a number, so it commutes with everything. (Not true for higher spin.)', ch: SP },
    { b: '[S_z,S_-]', v: '-\\hbar S_-', t: ['\\hbar S_-', '-i\\hbar S_-', '0'], l: 3, c: 'Spin ½, \\(S_-=S_x-iS_y\\)', w: '\\([S_z,S_x]-i[S_z,S_y]=i\\hbar S_y-\\hbar S_x=-\\hbar(S_x-iS_y)=-\\hbar S_-\\): \\(S_-\\) lowers \\(m\\) by one.', ch: SP },
    { b: '[S_+,S_-]', v: '2\\hbar S_z', t: ['\\hbar S_z', '0', '-2\\hbar S_z'], l: 3, c: 'Spin ½, \\(S_\\pm=S_x\\pm iS_y\\)', w: '\\([S_x+iS_y,S_x-iS_y]=-i[S_x,S_y]+i[S_y,S_x]=\\hbar S_z+\\hbar S_z=2\\hbar S_z\\).', ch: SP },
    { b: '[\\,|0\\rangle\\langle0|,\\,|+\\rangle\\langle+|\\,]', v: '\\tfrac{i}{2}\\sigma_y', t: ['0', 'i\\sigma_y', '\\tfrac12\\sigma_x'], l: 3, c: 'Projectors of different observables', w: '\\(\\tfrac14[\\mathbb I+\\sigma_z,\\mathbb I+\\sigma_x]=\\tfrac14[\\sigma_z,\\sigma_x]=\\tfrac14\\cdot2i\\sigma_y\\). Projectors of \\(S_z\\) and \\(S_x\\) do not commute.', ch: PR },
    { b: '[H,a]', v: '-\\hbar\\omega\\,a', t: ['\\hbar\\omega\\,a', '-a', '0'], l: 3, c: 'Oscillator, \\(H=\\hbar\\omega(N+\\tfrac12)\\)', w: '\\(\\hbar\\omega[N,a]=-\\hbar\\omega a\\): each lowering step removes one quantum \\(\\hbar\\omega\\).', ch: HO },
    { b: '[p,H]', v: '-i\\hbar m\\omega^2 x', t: ['0', 'i\\hbar p/m', 'i\\hbar m\\omega^2 x'], l: 3, c: 'Oscillator, \\(H=\\tfrac{p^2}{2m}+\\tfrac12m\\omega^2x^2\\)', w: '\\(\\tfrac12m\\omega^2[p,x^2]=\\tfrac12m\\omega^2(-2i\\hbar x)\\). So \\(|n\\rangle\\) is not a momentum eigenket.', ch: HO },
    { b: '[p_x,\\mathcal T(\\Delta x\\,\\hat x)]', v: '0', t: ['\\Delta x', 'i\\hbar', '-i\\hbar\\Delta x'], l: 3, c: 'Translation \\(\\mathcal T=e^{-ip_x\\Delta x/\\hbar}\\)', w: '\\(\\mathcal T\\) is a function of \\(p_x\\), so it commutes with \\(p_x\\): momentum eigenkets only pick up a phase.', ch: PM },
    { b: '[x,\\mathcal T(\\mathrm dx\\,\\hat x)]', v: '\\mathrm dx', t: ['0', '-\\mathrm dx', 'i\\hbar\\,\\mathrm dx'], l: 3, c: 'Tiny translation \\(\\mathcal T|x\\rangle=|x+\\mathrm dx\\rangle\\)', w: '"Shift then read \\(x\\)" minus "read then shift" is \\((x+\\mathrm dx)-x=\\mathrm dx\\) on every \\(|x\\rangle\\) (to first order in \\(\\mathrm dx\\)).', ch: PM },
    { b: '[\\sigma_z,\\sigma_x]', v: '2i\\sigma_y', t: ['-2i\\sigma_y', 'i\\hbar S_y', '2\\sigma_y'], l: 3, c: 'Pauli matrices', w: 'Cyclic \\(z\\to x\\to y\\): \\([\\sigma_z,\\sigma_x]=2i\\sigma_y\\).', ch: SP }
  ];
  DECK.forEach(function (c) {
    c.zero = (c.v === '0');
  });

  /* ---------------- Modes ---------------- */
  var MODES = [
    { name: 'Learn', goal: '12 cards, no clock. Is the bracket zero (they commute) or not? Read the one-line reason after each card.', kind: 'bin', n: 12, stars: [7, 9, 11], by: 'right' },
    { name: 'Quick 60 s', goal: '60 seconds. Right answers build a streak multiplier (up to ×5); every 6 right the level rises and harder cards join. A miss costs 3 s.', kind: 'bin', time: 60, stars: [100, 250, 500], by: 'score' },
    { name: 'Value', goal: '10 cards. Pick the value of the bracket from four options. Faster answers and streaks score extra.', kind: 'val', n: 10, stars: [6, 8, 10], by: 'right' },
    { name: 'Expert', goal: '10 tricky cards: products like [x², p], L_z with positions, anticommutators, S±, projectors and translations. Pick the value.', kind: 'val', n: 10, stars: [6, 8, 10], by: 'right' }
  ];

  var game = $('cg-game');

  function initDeckTable() {
    var body = $('cg-deck');
    if (!body) return;
    var sorted = DECK.slice().sort(function (a, b) { return a.l - b.l; });
    var html = '';
    sorted.forEach(function (c) {
      html += '<tr><td>\\(' + c.b + '\\)</td><td>\\(' + c.v + '\\)</td><td>' + c.l + '</td><td>' + c.w +
        ' <a href="' + c.ch.u + '">' + c.ch.t + '</a></td></tr>';
    });
    body.innerHTML = html;
    math(body);
  }

  function initGame() {
    var best = [0, 0, 0, 0];
    try { var s = JSON.parse(localStorage.getItem('qw-commute-best') || 'null'); if (s && s.length === 4) best = s.map(function (x) { return +x || 0; }); } catch (e) {}

    var el = {
      modes: $('cg-modes'), name: $('cg-mode-name'), goal: $('cg-mode-goal'), total: $('cg-total'),
      h1l: $('cg-h1-label'), h1: $('cg-h1'), score: $('cg-score'), streak: $('cg-streak'), h4l: $('cg-h4-label'), h4: $('cg-h4'),
      tbar: $('cg-timebar'), tfill: $('cg-timefill'), card: $('cg-card'), ctx: $('cg-ctx'), ask: $('cg-ask'), expr: $('cg-expr'),
      swipe: $('cg-swipe'), stamp: $('cg-stamp'), bin: $('cg-bin'), zero: $('cg-zero'), nonzero: $('cg-nonzero'),
      opts: $('cg-opts'), fb: $('cg-feedback'), start: $('cg-start'), next: $('cg-next'), quit: $('cg-quit'),
      ov: $('cg-overlay'), ovTitle: $('cg-ov-title'), ovStars: $('cg-ov-stars'), ovScore: $('cg-ov-score'), ovNote: $('cg-ov-note'),
      ovAgain: $('cg-ov-again'), ovNext: $('cg-ov-next'), ovClose: $('cg-ov-close'), missed: $('cg-missed')
    };
    var optBtns = Array.prototype.slice.call(el.opts.querySelectorAll('button'));

    var S = { mode: 0, state: 'idle', cards: [], idx: 0, card: null, options: [], right: 0, done: 0, score: 0, streak: 0, bestStreak: 0,
      missed: [], level: 1, timeLeft: 60, lastT: 0, raf: 0, paused: false, used: {}, shownAt: 0, autoT: 0 };
    window.__cg = S; // for testing

    function starsFor(m, v) { var t = MODES[m].stars, n = 0; for (var i = 0; i < 3; i++) if (v >= t[i]) n = i + 1; return n; }
    function starStr(n) { return '★★★'.slice(0, n) + '☆☆☆'.slice(0, 3 - n); }
    function paintBest() {
      var tot = 0;
      for (var m = 0; m < 4; m++) { $('cg-st' + m).textContent = starStr(best[m]); tot += best[m]; }
      el.total.textContent = 'Stars ' + tot + ' / 12';
    }
    function mult() { return Math.min(5, 1 + Math.floor(S.streak / 4)); }

    function paintHud() {
      var m = MODES[S.mode];
      if (m.time) {
        el.h1l.textContent = 'Time';
        el.h1.textContent = Math.max(0, Math.ceil(S.timeLeft)) + ' s';
        el.h4l.textContent = 'Level';
        el.h4.textContent = S.level;
        el.tfill.style.width = Math.max(0, S.timeLeft / m.time * 100) + '%';
        el.tbar.classList.toggle('low', S.timeLeft < 10);
      } else {
        el.h1l.textContent = 'Card';
        el.h1.textContent = Math.min(S.idx + (S.state === 'idle' ? 0 : 1), m.n) + ' / ' + m.n;
        el.h4l.textContent = 'Right';
        el.h4.textContent = S.right;
      }
      el.score.textContent = S.score;
      el.streak.textContent = S.streak + (m.time && mult() > 1 ? ' ×' + mult() : '');
    }

    function selectMode(m) {
      stopClock();
      clearTimeout(S.autoT);
      S.mode = m;
      Array.prototype.forEach.call(el.modes.querySelectorAll('button'), function (b) {
        b.setAttribute('aria-pressed', String(+b.getAttribute('data-mode') === m));
      });
      el.name.textContent = MODES[m].name;
      el.goal.textContent = MODES[m].goal;
      el.tbar.hidden = !MODES[m].time;
      el.bin.hidden = MODES[m].kind !== 'bin';
      el.opts.hidden = MODES[m].kind !== 'val';
      resetIdle();
    }

    function resetIdle() {
      S.state = 'idle'; S.idx = 0; S.right = 0; S.done = 0; S.score = 0; S.streak = 0; S.bestStreak = 0; S.missed = [];
      S.level = 1; S.levelUp = false; S.timeLeft = MODES[S.mode].time || 0; S.card = null;
      el.ov.hidden = true;
      el.card.classList.remove('good', 'bad');
      el.stamp.hidden = true;
      el.ctx.textContent = 'Press Start (or Enter) to deal the first card';
      el.ask.textContent = '';
      tex(el.expr, MODES[S.mode].kind === 'bin' ? '[A,B]\\;\\overset{?}{=}\\;0' : '[A,B]\\;=\\;?');
      el.swipe.textContent = MODES[S.mode].kind === 'bin' ? 'Swipe left: zero · swipe right: not zero' : 'Tap an answer or press 1–4';
      el.fb.innerHTML = '';
      el.zero.disabled = el.nonzero.disabled = true;
      optBtns.forEach(function (b) { b.disabled = true; b.classList.remove('right', 'wrong'); b.querySelector('.cg-opt-tex').textContent = ''; });
      el.start.hidden = false; el.start.textContent = 'Start';
      el.next.hidden = true; el.quit.hidden = true;
      paintHud();
    }

    function pick(pool, n, zeroShare) {
      var z = shuffle(pool.filter(function (c) { return c.zero; }));
      var nz = shuffle(pool.filter(function (c) { return !c.zero; }));
      var nZero = Math.min(z.length, Math.round(n * zeroShare));
      var out = z.slice(0, nZero).concat(nz.slice(0, n - nZero));
      if (out.length < n) out = out.concat(z.slice(nZero, nZero + n - out.length));
      return shuffle(out);
    }

    function startRound() {
      var m = S.mode;
      resetIdle();
      if (m === 0) S.cards = pick(DECK.filter(function (c) { return c.l <= 2; }), 12, 0.5);
      else if (m === 2) S.cards = pick(DECK.filter(function (c) { return c.l <= 2; }), 10, 0.3);
      else if (m === 3) S.cards = pick(DECK.filter(function (c) { return c.l === 3; }), 10, 0.3);
      else { S.cards = []; S.used = {}; }
      S.state = 'ask';
      el.start.hidden = true; el.quit.hidden = false;
      deal();
      if (MODES[m].time) startClock();
      el.card.focus({ preventScroll: true });
    }

    function nextQuickCard() {
      var pool = DECK.filter(function (c) { return c.l <= S.level && !S.used[c.b]; });
      if (!pool.length) { S.used = {}; pool = DECK.filter(function (c) { return c.l <= S.level && c !== S.card; }); }
      var fresh = pool.filter(function (c) { return c.l === S.level; });
      var src = (S.level > 1 && fresh.length && Math.random() < 0.6) ? fresh : pool;
      var c = src[Math.floor(Math.random() * src.length)];
      S.used[c.b] = true;
      return c;
    }

    function deal() {
      var m = MODES[S.mode];
      var c = m.time ? nextQuickCard() : S.cards[S.idx];
      S.card = c; S.state = 'ask'; S.shownAt = performance.now();
      el.card.classList.remove('good', 'bad');
      el.card.style.transform = '';
      el.stamp.hidden = true;
      el.fb.innerHTML = '';
      el.ctx.innerHTML = c.c + (m.time ? ' · level ' + c.l : '');
      math(el.ctx);
      if (m.kind === 'bin') {
        el.ask.textContent = c.anti ? 'Anticommutator: is it zero?' : 'Commute or not?';
        tex(el.expr, c.b + '\\;\\overset{?}{=}\\;0');
        el.zero.querySelector('small').textContent = c.anti ? 'they anticommute' : 'they commute';
                el.zero.disabled = el.nonzero.disabled = false;
        el.zero.classList.remove('right', 'wrong'); el.nonzero.classList.remove('right', 'wrong');
      } else {
        el.ask.textContent = 'Pick the value';
        tex(el.expr, c.b + '\\;=\\;?');
        S.options = shuffle([c.v].concat(c.t));
        optBtns.forEach(function (b, i) {
          b.disabled = false; b.classList.remove('right', 'wrong');
          tex(b.querySelector('.cg-opt-tex'), S.options[i]);
          b.setAttribute('aria-label', 'Option ' + (i + 1));
        });
      }
      el.next.hidden = true;
      paintHud();
    }

    function answer(choice) {
      if (S.state !== 'ask') return;
      var c = S.card, m = MODES[S.mode], ok;
      if (m.kind === 'bin') ok = (choice === 'zero') === c.zero;
      else ok = S.options[choice] === c.v;
      S.state = 'shown';
      S.done++;
      var secs = (performance.now() - S.shownAt) / 1000;
      if (ok) {
        S.right++; S.streak++; S.bestStreak = Math.max(S.bestStreak, S.streak);
        if (m.time) {
          S.score += 10 * mult();
          var newLevel = Math.min(3, 1 + Math.floor(S.right / 6));
          if (newLevel > S.level) { S.level = newLevel; S.levelUp = true; }
        } else if (m.kind === 'val') {
          S.score += 10 + Math.max(0, Math.round(10 - secs)) + (S.streak >= 3 ? 5 : 0);
        } else S.score += 10;
      } else {
        S.streak = 0;
        S.missed.push(c);
        if (m.time) S.timeLeft = Math.max(0, S.timeLeft - 3);
      }
      // visual feedback
      el.card.classList.add(ok ? 'good' : 'bad');
      el.card.style.transform = '';
      el.stamp.hidden = false;
      el.stamp.className = 'cg-stamp ' + (ok ? 'good' : 'bad');
      el.stamp.textContent = ok ? '✓ right' : '✗ miss';
      if (m.kind === 'bin') {
        el.zero.disabled = el.nonzero.disabled = true;
        (c.zero ? el.zero : el.nonzero).classList.add('right');
        if (!ok) (c.zero ? el.nonzero : el.zero).classList.add('wrong');
      } else {
        optBtns.forEach(function (b, i) {
          b.disabled = true;
          if (S.options[i] === c.v) b.classList.add('right');
          else if (i === choice) b.classList.add('wrong');
        });
      }
      tex(el.expr, c.b + '\\;=\\;' + c.v);
      var lvl = '';
      if (S.levelUp) { lvl = ' <strong>Level ' + S.level + '!</strong> Harder cards join the deck.'; S.levelUp = false; }
      el.fb.innerHTML = '<p><span class="' + (ok ? 'ok' : 'no') + '">' + (ok ? 'Right!' : 'Not quite.') + '</span> ' +
        (m.time && !ok ? '(−3 s) ' : '') + c.w + lvl + '</p><p class="smalltext">More: <a href="' + c.ch.u + '">' + c.ch.t + '</a></p>';
      math(el.fb);
      paintHud();
      var finished = m.time ? S.timeLeft <= 0 : (S.idx + 1 >= m.n);
      if (m.time) {
        S.paused = true;
        if (finished) { S.autoT = setTimeout(endRound, 1100); return; }
        if (ok) S.autoT = setTimeout(goNext, 1300);
        else { el.next.hidden = false; el.next.textContent = 'Next card'; }
      } else {
        el.next.hidden = false;
        el.next.textContent = finished ? 'See result' : 'Next card';
      }
    }

    function goNext() {
      if (S.state !== 'shown') return;
      clearTimeout(S.autoT);
      var m = MODES[S.mode];
      if (m.time) {
        if (S.timeLeft <= 0) { endRound(); return; }
        S.paused = false; S.lastT = performance.now();
        deal();
        return;
      }
      if (S.idx + 1 >= m.n) { endRound(); return; }
      S.idx++;
      deal();
    }

    function startClock() {
      S.paused = false; S.lastT = performance.now();
      clearInterval(S.raf);
      // a 100 ms interval (not requestAnimationFrame) so the clock keeps exact time even when frames are throttled
      var tick = function () {
        var t = performance.now();
        if (S.state === 'idle' || S.state === 'over') { stopClock(); return; }
        if (!S.paused) {
          S.timeLeft -= (t - S.lastT) / 1000;
          if (S.timeLeft <= 0) { S.timeLeft = 0; paintHud(); timeUp(); return; }
          paintHud();
        }
        S.lastT = t;
      };
      S.raf = setInterval(tick, 100);
    }
    function stopClock() { clearInterval(S.raf); S.raf = 0; }
    function timeUp() {
      stopClock();
      if (S.state === 'ask') { S.state = 'shown'; el.zero.disabled = el.nonzero.disabled = true; }
      endRound();
    }

    function endRound() {
      stopClock();
      clearTimeout(S.autoT);
      if (S.state === 'over') return;
      S.state = 'over';
      var m = MODES[S.mode];
      var val = m.by === 'score' ? S.score : S.right;
      var st = starsFor(S.mode, val);
      var newBest = st > best[S.mode];
      if (newBest) { best[S.mode] = st; try { localStorage.setItem('qw-commute-best', JSON.stringify(best)); } catch (e) {} }
      paintBest();
      var titles = ['Keep practising', 'Nice start!', 'Great work!', 'Perfect commutation!'];
      el.ovTitle.textContent = titles[st];
      el.ovStars.textContent = starStr(st);
      el.ovStars.setAttribute('aria-label', st + ' of 3 stars');
      el.ovScore.innerHTML = '<strong>' + S.right + ' right</strong> out of ' + S.done + ' · score <strong>' + S.score + '</strong> · best streak ' + S.bestStreak;
      var t = m.stars;
      var nextGoal = st < 3 ? ('Next star at ' + t[st] + (m.by === 'score' ? ' points.' : ' right.')) : 'All three stars!';
      el.ovNote.textContent = nextGoal + (newBest ? ' New best for this mode.' : '');
      if (S.missed.length) {
        var html = '<p><strong>Cards you missed</strong></p><ul>';
        var seen = {};
        S.missed.forEach(function (c) {
          if (seen[c.b]) return; seen[c.b] = 1;
          html += '<li>\\(' + c.b + '=' + c.v + '\\). ' + c.w + ' <a href="' + c.ch.u + '">' + c.ch.t + '</a></li>';
        });
        el.missed.innerHTML = html + '</ul>';
        el.missed.hidden = false;
        math(el.missed);
      } else { el.missed.innerHTML = '<p>No cards missed. Well done!</p>'; }
      el.ovNext.textContent = S.mode < 3 ? 'Next mode: ' + MODES[S.mode + 1].name : 'Back to Learn';
      el.ov.hidden = false;
      el.next.hidden = true; el.quit.hidden = true;
      el.start.hidden = false; el.start.textContent = 'Play again';
      el.zero.disabled = el.nonzero.disabled = true;
      optBtns.forEach(function (b) { b.disabled = true; });
      el.ovAgain.focus({ preventScroll: true });
    }

    /* ---- events ---- */
    el.modes.addEventListener('click', function (e) {
      var b = e.target.closest('button[data-mode]');
      if (b) selectMode(+b.getAttribute('data-mode'));
    });
    el.start.addEventListener('click', startRound);
    el.next.addEventListener('click', goNext);
    el.quit.addEventListener('click', function () { if (S.state === 'ask' || S.state === 'shown') endRound(); });
    el.zero.addEventListener('click', function () { answer('zero'); });
    el.nonzero.addEventListener('click', function () { answer('nonzero'); });
    optBtns.forEach(function (b, i) { b.addEventListener('click', function () { answer(i); }); });
    el.ovAgain.addEventListener('click', startRound);
    el.ovNext.addEventListener('click', function () { selectMode((S.mode + 1) % 4); startRound(); });
    el.ovClose.addEventListener('click', function () { el.ov.hidden = true; el.start.focus({ preventScroll: true }); });

    // swipe (pointer events: mouse, pen and touch)
    var drag = null;
    el.card.addEventListener('pointerdown', function (e) {
      if (S.state !== 'ask' || MODES[S.mode].kind !== 'bin') return;
      drag = { x: e.clientX, y: e.clientY, id: e.pointerId };
      try { el.card.setPointerCapture(e.pointerId); } catch (er) {}
    });
    el.card.addEventListener('pointermove', function (e) {
      if (!drag || e.pointerId !== drag.id) return;
      var dx = e.clientX - drag.x;
      el.card.style.transform = 'translateX(' + dx + 'px) rotate(' + (dx / 25) + 'deg)';
    });
    function endDrag(e) {
      if (!drag || e.pointerId !== drag.id) return;
      var dx = e.clientX - drag.x;
      drag = null;
      el.card.style.transform = '';
      if (Math.abs(dx) > 70) answer(dx < 0 ? 'zero' : 'nonzero');
    }
    el.card.addEventListener('pointerup', endDrag);
    el.card.addEventListener('pointercancel', function () { drag = null; el.card.style.transform = ''; });

    // keyboard
    document.addEventListener('keydown', function (e) {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      var tg = e.target, tag = tg && tg.tagName;
      if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') return;
      var r = game.getBoundingClientRect();
      var inView = r.top < window.innerHeight && r.bottom > 0;
      var inside = game.contains(tg);
      if (!inView && !inside) return;
      var k = e.key;
      if (k === 'Enter' || k === ' ') {
        if (tag === 'BUTTON' || tag === 'A' || tag === 'SUMMARY') return; // native click
        if (k === ' ' && !inside) return;
        if (!el.ov.hidden) { startRound(); e.preventDefault(); return; }
        if (S.state === 'idle' || S.state === 'over') { startRound(); e.preventDefault(); }
        else if (S.state === 'shown') { goNext(); e.preventDefault(); }
        return;
      }
      if (S.state !== 'ask') return;
      var m = MODES[S.mode];
      if (m.kind === 'bin' && (k === 'ArrowLeft' || k === 'ArrowRight')) {
        answer(k === 'ArrowLeft' ? 'zero' : 'nonzero'); e.preventDefault();
      } else if (m.kind === 'val' && /^[1-4]$/.test(k)) {
        answer(+k - 1); e.preventDefault();
      }
    });

    // pause the Quick clock when the tab is hidden
    document.addEventListener('visibilitychange', function () {
      if (MODES[S.mode].time && S.state === 'ask') {
        if (document.hidden) S.paused = true; else { S.paused = false; S.lastT = performance.now(); }
      }
    });

    paintBest();
    selectMode(0);
  }

  /* ---------------- Commutator calculator (2×2, ħ = 1 numerically, power of ħ tracked) ---------------- */
  function C(re, im) { return [re, im || 0]; }
  function cadd(a, b) { return [a[0] + b[0], a[1] + b[1]]; }
  function csub(a, b) { return [a[0] - b[0], a[1] - b[1]]; }
  function cmul(a, b) { return [a[0] * b[0] - a[1] * b[1], a[0] * b[1] + a[1] * b[0]]; }
  function mmul(A, B) {
    var R = [[C(0), C(0)], [C(0), C(0)]];
    for (var i = 0; i < 2; i++) for (var j = 0; j < 2; j++) for (var k = 0; k < 2; k++) R[i][j] = cadd(R[i][j], cmul(A[i][k], B[k][j]));
    return R;
  }
  function mop(A, B, f) { return [[f(A[0][0], B[0][0]), f(A[0][1], B[0][1])], [f(A[1][0], B[1][0]), f(A[1][1], B[1][1])]]; }
  function msc(A, s) { return mop(A, A, function (a) { return [a[0] * s, a[1] * s]; }); }
  function isZero(A) { for (var i = 0; i < 2; i++) for (var j = 0; j < 2; j++) if (Math.abs(A[i][j][0]) > 1e-9 || Math.abs(A[i][j][1]) > 1e-9) return false; return true; }

  var I2 = [[C(1), C(0)], [C(0), C(1)]];
  var SX = [[C(0), C(1)], [C(1), C(0)]];
  var SY = [[C(0), C(0, -1)], [C(0, 1), C(0)]];
  var SZ = [[C(1), C(0)], [C(0), C(-1)]];
  var OPS = [
    { id: 'Sx', label: 'Sx (spin x)', t: 'S_x', m: msc(SX, 0.5), k: 1, h: true },
    { id: 'Sy', label: 'Sy (spin y)', t: 'S_y', m: msc(SY, 0.5), k: 1, h: true },
    { id: 'Sz', label: 'Sz (spin z)', t: 'S_z', m: msc(SZ, 0.5), k: 1, h: true },
    { id: 'Sp', label: 'S+ = Sx + iSy', t: 'S_+', m: [[C(0), C(1)], [C(0), C(0)]], k: 1, h: false },
    { id: 'Sm', label: 'S− = Sx − iSy', t: 'S_-', m: [[C(0), C(0)], [C(1), C(0)]], k: 1, h: false },
    { id: 'S2', label: 'S² (total spin squared)', t: 'S^2', m: msc(I2, 0.75), k: 2, h: true },
    { id: 'sx', label: 'σx (Pauli x)', t: '\\sigma_x', m: SX, k: 0, h: true },
    { id: 'sy', label: 'σy (Pauli y)', t: '\\sigma_y', m: SY, k: 0, h: true },
    { id: 'sz', label: 'σz (Pauli z)', t: '\\sigma_z', m: SZ, k: 0, h: true },
    { id: 'I', label: '𝕀 (identity)', t: '\\mathbb I', m: I2, k: 0, h: true },
    { id: 'P0', label: '|0⟩⟨0| (projector)', t: '|0\\rangle\\langle0|', m: [[C(1), C(0)], [C(0), C(0)]], k: 0, h: true },
    { id: 'P1', label: '|1⟩⟨1| (projector)', t: '|1\\rangle\\langle1|', m: [[C(0), C(0)], [C(0), C(1)]], k: 0, h: true },
    { id: 'Pp', label: '|+⟩⟨+| (projector)', t: '|+\\rangle\\langle+|', m: [[C(0.5), C(0.5)], [C(0.5), C(0.5)]], k: 0, h: true },
    { id: 'Pm', label: '|−⟩⟨−| (projector)', t: '|-\\rangle\\langle-|', m: [[C(0.5), C(-0.5)], [C(-0.5), C(0.5)]], k: 0, h: true }
  ];

  function fracTex(x) {
    if (Math.abs(x) < 1e-9) return '0';
    var dens = [1, 2, 4, 8, 3, 6, 16];
    for (var i = 0; i < dens.length; i++) {
      var d = dens[i], n = Math.round(x * d);
      if (Math.abs(n / d - x) < 1e-9) {
        var sg = n < 0 ? '-' : ''; n = Math.abs(n);
        return d === 1 ? sg + n : sg + '\\tfrac{' + n + '}{' + d + '}';
      }
    }
    return (Math.round(x * 1000) / 1000).toString();
  }
  // complex number as TeX; returns string, "1"/"-1" handled by callers
  function cTex(c) {
    var re = Math.abs(c[0]) < 1e-9 ? 0 : c[0], im = Math.abs(c[1]) < 1e-9 ? 0 : c[1];
    if (!im) return fracTex(re);
    var imT = fracTex(Math.abs(im));
    var imPart = (imT === '1' ? '' : imT) + 'i';
    if (!re) return (im < 0 ? '-' : '') + imPart;
    return fracTex(re) + (im < 0 ? '-' : '+') + imPart;
  }
  function hb(p) { return p <= 0 ? '' : (p === 1 ? '\\hbar' : '\\hbar^{' + p + '}'); }
  function term(c, p, sym) {
    var re = Math.abs(c[0]) < 1e-9 ? 0 : c[0], im = Math.abs(c[1]) < 1e-9 ? 0 : c[1];
    if (!re && !im) return '';
    var both = re && im, s = cTex(c), body = hb(p) + (sym ? (hb(p) ? '\\,' : '') + sym : '');
    if (both) return '+(' + s + ')' + body;
    if (s === '1' || s === '-1') {
      if (!body) return (s === '1' ? '+' : '-') + '1';
      return (s === '1' ? '+' : '-') + body;
    }
    return (s.charAt(0) === '-' ? '' : '+') + s + body;
  }
  function joinTerms(ts) {
    var s = ts.join('');
    if (!s) return '0';
    return s.charAt(0) === '+' ? s.slice(1) : s;
  }
  function matTex(M, p) {
    if (isZero(M)) return '0';
    return hb(p) + '\\begin{pmatrix}' + cTex(M[0][0]) + '&' + cTex(M[0][1]) + '\\\\' + cTex(M[1][0]) + '&' + cTex(M[1][1]) + '\\end{pmatrix}';
  }
  function decompose(M, p) {
    if (isZero(M)) return '0';
    var basis = [I2, SX, SY, SZ];
    var cs = basis.map(function (B) { var P = mmul(M, B); var tr = cadd(P[0][0], P[1][1]); return [tr[0] / 2, tr[1] / 2]; });
    // pure S_+ or S_- recognition
    var only01 = Math.abs(M[0][0][0]) + Math.abs(M[0][0][1]) + Math.abs(M[1][1][0]) + Math.abs(M[1][1][1]) + Math.abs(M[1][0][0]) + Math.abs(M[1][0][1]) < 1e-9;
    var only10 = Math.abs(M[0][0][0]) + Math.abs(M[0][0][1]) + Math.abs(M[1][1][0]) + Math.abs(M[1][1][1]) + Math.abs(M[0][1][0]) + Math.abs(M[0][1][1]) < 1e-9;
    if (p >= 1 && only01) return joinTerms([term(M[0][1], p - 1, 'S_+')]);
    if (p >= 1 && only10) return joinTerms([term(M[1][0], p - 1, 'S_-')]);
    var ts = [term(cs[0], p, '\\mathbb I')];
    var syms = p >= 1 ? ['S_x', 'S_y', 'S_z'] : ['\\sigma_x', '\\sigma_y', '\\sigma_z'];
    for (var i = 1; i < 4; i++) {
      var c = p >= 1 ? [cs[i][0] * 2, cs[i][1] * 2] : cs[i];
      ts.push(term(c, p >= 1 ? p - 1 : 0, syms[i - 1]));
    }
    return joinTerms(ts);
  }

  function initCalc() {
    var sa = $('cg-ca'), sb = $('cg-cb'), out = $('cg-cout'), badges = $('cg-cbadges');
    if (!sa || !sb || !out) return;
    OPS.forEach(function (o, i) {
      sa.add(new Option(o.label, String(i)));
      sb.add(new Option(o.label, String(i)));
    });
    sa.value = '0'; sb.value = '1';
    function run() {
      var A = OPS[+sa.value], B = OPS[+sb.value], p = A.k + B.k;
      var AB = mmul(A.m, B.m), BA = mmul(B.m, A.m);
      var com = mop(AB, BA, csub), anti = mop(AB, BA, cadd);
      var a = A.t, b = B.t;
      var rows = [
        [a + b, matTex(AB, p)],
        [b + a, matTex(BA, p)],
        ['[' + a + ',' + b + ']', matTex(com, p) + (isZero(com) ? '' : '=' + decompose(com, p))],
        ['\\{' + a + ',' + b + '\\}', matTex(anti, p) + (isZero(anti) ? '' : '=' + decompose(anti, p))]
      ];
      out.innerHTML = '';
      rows.forEach(function (r) {
        var pEl = document.createElement('p');
        tex(pEl, r[0] + '=' + r[1]);
        out.appendChild(pEl);
      });
      var note = document.createElement('p');
      note.className = 'smalltext';
      note.textContent = 'Check: AB = ½([A,B] + {A,B}).';
      out.appendChild(note);
      var bs = [];
      var cz = isZero(com), az = isZero(anti);
      bs.push(cz ? '<span class="cg-badge yes">commute: [A,B] = 0</span>' : '<span class="cg-badge no">do not commute</span>');
      if (az) bs.push('<span class="cg-badge info">anticommute: {A,B} = 0</span>');
      if (A.h && B.h) bs.push(cz ? '<span class="cg-badge yes">compatible observables</span>' : '<span class="cg-badge no">incompatible observables</span>');
      else bs.push('<span class="cg-badge info">S± is not Hermitian, so not an observable</span>');
      badges.innerHTML = bs.join(' ');
      window.__cgCalc = { com: decompose(com, p), anti: decompose(anti, p) };
    }
    sa.addEventListener('change', run);
    sb.addEventListener('change', run);
    $('cg-cswap').addEventListener('click', function () { var t = sa.value; sa.value = sb.value; sb.value = t; run(); });
    $('cg-crand').addEventListener('click', function () {
      var i = Math.floor(Math.random() * OPS.length), j;
      do { j = Math.floor(Math.random() * OPS.length); } while (j === i);
      sa.value = String(i); sb.value = String(j); run();
    });
    run();
  }
  if (game) initGame();
  initCalc();
  initDeckTable();
})();
