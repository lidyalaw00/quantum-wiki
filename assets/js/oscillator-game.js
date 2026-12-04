/* ==========================================================
   Ladder Climber — harmonic-oscillator ladder puzzle
   Exact arithmetic: every coefficient is a sum  Σ c·√r
   (c integer, r square-free), so √6|3⟩ is stored exactly.
   Cards:  a†|n⟩ = √(n+1)|n+1⟩,  a|n⟩ = √n|n−1⟩ (a|0⟩ = 0),
           N|n⟩ = n|n⟩,  X = a + a† (scaled position).
   ========================================================== */
(function () {
  'use strict';
  var root = document.getElementById('lc-game');
  if (!root) return;

  var MAXN = 12;               // highest rung drawn / tracked
  var STORE = 'qw-ladder-climber-stars';

  /* ---------------- exact surd arithmetic ---------------- */
  function sqf(m) {            // m = s² · r with r square-free
    var s = 1, r = 1, k = 2;
    while (k * k <= m) {
      var e = 0;
      while (m % k === 0) { m /= k; e++; }
      if (e) { s *= Math.pow(k, e >> 1); if (e & 1) r *= k; }
      k++;
    }
    return [s, r * m];
  }
  function clean(S) { var o = {}; for (var r in S) if (S[r] !== 0) o[r] = S[r]; return o; }
  function isZero(S) { for (var r in S) if (S[r] !== 0) return false; return true; }
  function addInto(T, S) { for (var r in S) T[r] = (T[r] || 0) + S[r]; return T; }
  function mulSqrt(S, k) {     // S · √k
    var o = {};
    if (k === 0) return o;
    for (var r in S) {
      var sr = sqf(Number(r) * k);
      o[sr[1]] = (o[sr[1]] || 0) + S[r] * sr[0];
    }
    return clean(o);
  }
  function mulInt(S, k) { var o = {}; if (k === 0) return o; for (var r in S) o[r] = S[r] * k; return clean(o); }
  function surdVal(S) { var v = 0; for (var r in S) v += S[r] * Math.sqrt(Number(r)); return v; }
  function surdEq(A, B) {
    A = clean(A); B = clean(B);
    var k; for (k in A) if (A[k] !== B[k]) return false;
    for (k in B) if (A[k] !== B[k]) return false;
    return true;
  }
  function keys(S) { return Object.keys(S).map(Number).sort(function (a, b) { return a - b; }); }
  function termTex(c, r) {
    var a = Math.abs(c);
    if (r === 1) return String(a);
    return (a === 1 ? '' : a) + '\\sqrt{' + r + '}';
  }
  function termTxt(c, r) {
    var a = Math.abs(c);
    if (r === 1) return String(a);
    return (a === 1 ? '' : a) + '√' + r;
  }
  function surdTex(S, txt) {
    var ks = keys(clean(S)), out = '';
    ks.forEach(function (r, i) {
      var c = S[r];
      var t = txt ? termTxt(c, r) : termTex(c, r);
      if (i === 0) out += (c < 0 ? '-' : '') + t;
      else out += (c < 0 ? ' - ' : ' + ') + t;
    });
    return out || '0';
  }
  function isOne(S) { S = clean(S); var k = Object.keys(S); return k.length === 1 && k[0] === '1' && S[1] === 1; }
  function multiTerm(S) { return Object.keys(clean(S)).length > 1; }

  /* ---------------- states: array of surds per rung ---------------- */
  function emptyState() { var s = []; for (var n = 0; n <= MAXN; n++) s.push({}); return s; }
  function mkState(spec) {     // spec: [[n, c, r], ...] meaning c·√r |n⟩
    var s = emptyState();
    spec.forEach(function (t) { s[t[0]][t[2]] = (s[t[0]][t[2]] || 0) + t[1]; });
    return s;
  }
  function copyState(s) { return s.map(function (S) { return addInto({}, S); }); }
  function stateZero(s) { return s.every(isZero); }
  function stateEq(a, b) { for (var n = 0; n <= MAXN; n++) if (!surdEq(a[n], b[n])) return false; return true; }
  function occupied(s) { var o = []; for (var n = 0; n <= MAXN; n++) if (!isZero(s[n])) o.push(n); return o; }
  function stateKey(s) { return s.map(function (S) { return keys(clean(S)).map(function (r) { return r + ':' + S[r]; }).join(','); }).join('|'); }

  // apply one card. returns {s: newState, over: true if it would leave the drawn ladder}
  function apply(s, op) {
    var o = emptyState(), over = false;
    for (var n = 0; n <= MAXN; n++) {
      var S = s[n];
      if (isZero(S)) continue;
      if (op === 'ad' || op === 'x') {
        if (n + 1 > MAXN) over = true; else addInto(o[n + 1], mulSqrt(S, n + 1));
      }
      if ((op === 'a' || op === 'x') && n >= 1) addInto(o[n - 1], mulSqrt(S, n));
      if (op === 'N') addInto(o[n], mulInt(S, n));
    }
    return { s: o.map(clean), over: over };
  }

  function stateTex(s) {
    var occ = occupied(s);
    if (!occ.length) return '0 \\quad(\\text{the null ket})';
    return occ.map(function (n) {
      var S = s[n], c;
      if (isOne(S)) c = '';
      else if (multiTerm(S)) c = '\\left(' + surdTex(S) + '\\right)';
      else c = surdTex(S);
      return c + (c ? '\\,' : '') + '|' + n + '\\rangle';
    }).join(' + ');
  }
  function stateDec(s) {
    var occ = occupied(s);
    if (!occ.length) return '0';
    return occ.map(function (n) { return QW.fmt(surdVal(s[n]), 3) + '·|' + n + '⟩'; }).join(' + ');
  }

  /* ---------------- par solver (breadth-first) ---------------- */
  var OPS = ['ad', 'a', 'N', 'x'];
  function solvePar(start, target, deck) {
    var q = [{ s: start, d: deck, k: 0 }], seen = {};
    if (stateEq(start, target)) return 0;
    while (q.length) {
      var cur = q.shift();
      for (var i = 0; i < OPS.length; i++) {
        var op = OPS[i];
        if (!cur.d[op]) continue;
        var r = apply(cur.s, op);
        if (r.over || stateZero(r.s)) continue;
        var d = {}; for (var k in cur.d) d[k] = cur.d[k]; d[op]--;
        if (stateEq(r.s, target)) return cur.k + 1;
        var key = stateKey(r.s) + '#' + OPS.map(function (o) { return d[o] || 0; }).join(',');
        if (seen[key]) continue;
        seen[key] = 1;
        q.push({ s: r.s, d: d, k: cur.k + 1 });
      }
    }
    return null;
  }

  /* ---------------- level list ---------------- */
  var LEVELS = [
    { name: 'First rung', start: [[0, 1, 1]], target: [[1, 1, 1]], deck: { ad: 2, a: 1 },
      goal: 'Climb from the ground state \\(|0\\rangle\\) to the first rung \\(|1\\rangle\\).',
      hint: '\\(a^\\dagger\\) moves you up one rung and multiplies by \\(\\sqrt{n+1}\\). On rung 0 that factor is \\(\\sqrt1 = 1\\).',
      lesson: '\\(a^\\dagger|0\\rangle = \\sqrt{1}\\,|1\\rangle = |1\\rangle\\). One quantum \\(\\hbar\\omega\\) was added: the energy went from \\(\\tfrac12\\hbar\\omega\\) to \\(\\tfrac32\\hbar\\omega\\).' },
    { name: 'Square-root steps', start: [[0, 1, 1]], target: [[3, 1, 6]], deck: { ad: 4, a: 2 },
      goal: 'Make exactly \\(\\sqrt6\\,|3\\rangle\\), starting from \\(|0\\rangle\\).',
      hint: 'Each \\(a^\\dagger\\) multiplies by the square root of the rung you land on: \\(\\sqrt1\\), then \\(\\sqrt2\\), then \\(\\sqrt3\\).',
      lesson: '\\((a^\\dagger)^3|0\\rangle = \\sqrt1\\sqrt2\\sqrt3\\,|3\\rangle = \\sqrt{3!}\\,|3\\rangle\\). So \\(|3\\rangle = (a^\\dagger)^3|0\\rangle/\\sqrt{6}\\), and in general \\(|n\\rangle = (a^\\dagger)^n|0\\rangle/\\sqrt{n!}\\).' },
    { name: 'Same rung, new number', start: [[0, 1, 1]], target: [[1, 2, 1]], deck: { ad: 3, a: 2 },
      goal: 'Make \\(2\\,|1\\rangle\\). Plain \\(|1\\rangle\\) is not enough: the number in front must be 2.',
      hint: 'Going up from rung \\(n\\) and straight back down multiplies by \\(\\sqrt{n+1}\\cdot\\sqrt{n+1} = n+1\\). Where do you need to do that?',
      lesson: '\\(a\\,a^\\dagger a^\\dagger|0\\rangle = a\\,\\sqrt2\\,|2\\rangle = 2\\,|1\\rangle\\). Up-then-down is <em>not</em> “nothing”: \\(a a^\\dagger|n\\rangle = (n+1)|n\\rangle\\).' },
    { name: 'The counting card', start: [[0, 1, 1]], target: [[2, 2, 2]], deck: { ad: 3, a: 1, N: 1 },
      goal: 'Make \\(2\\sqrt2\\,|2\\rangle\\). You now have the number card \\(N\\).',
      hint: '\\(N\\) does not move you. It multiplies by the rung number \\(n\\). On rung 2 it doubles the coefficient.',
      lesson: '\\(N a^\\dagger a^\\dagger|0\\rangle = N\\sqrt2\\,|2\\rangle = 2\\sqrt2\\,|2\\rangle\\). \\(N = a^\\dagger a\\) counts the quanta: \\(N|n\\rangle = n|n\\rangle\\), and \\(H = \\hbar\\omega(N+\\tfrac12)\\).' },
    { name: 'Mind the floor', start: [[3, 1, 1]], target: [[0, 2, 6]], deck: { a: 4, ad: 1, N: 1 },
      goal: 'You start high, on \\(|3\\rangle\\). Get down to \\(2\\sqrt6\\,|0\\rangle\\). Careful: there is nothing below rung 0.',
      hint: 'Three \\(a\\) cards give \\(\\sqrt3\\sqrt2\\sqrt1 = \\sqrt6\\). You need one more factor 2. \\(N\\) on rung 2 gives exactly 2.',
      lesson: 'Going down gives \\(\\sqrt n\\) each step, and \\(a|0\\rangle = 0\\): the null ket, not a state. That floor is why \\(n\\) must be a whole number \\(\\ge 0\\).' },
    { name: 'The position card', start: [[0, 1, 1]], target: [[0, 1, 1], [2, 1, 2]], deck: { x: 2, ad: 1, a: 1 },
      goal: 'Make the superposition \\(|0\\rangle + \\sqrt2\\,|2\\rangle\\). New card: \\(X = a + a^\\dagger\\) (position in units of \\(\\sqrt{\\hbar/2m\\omega}\\)).',
      hint: '\\(X\\) acts like \\(a\\) and \\(a^\\dagger\\) at the same time and adds the two results.',
      lesson: '\\(X|0\\rangle = |1\\rangle\\), then \\(X|1\\rangle = \\sqrt1|0\\rangle + \\sqrt2|2\\rangle\\). Position moves the oscillator one rung up <em>and</em> down at once, so it makes superpositions.' },
    { name: 'Paths that add up', start: [[0, 1, 1]], target: [[1, 3, 1], [3, 1, 6]], deck: { x: 3, ad: 1 },
      goal: 'Make \\(3\\,|1\\rangle + \\sqrt6\\,|3\\rangle\\). Where does the 3 come from?',
      hint: 'Two different routes end on rung 1. Their numbers add.',
      lesson: '\\(X^3|0\\rangle\\): the route \\(0\\to1\\to0\\to1\\) gives 1 and the route \\(0\\to1\\to2\\to1\\) gives \\(\\sqrt2\\cdot\\sqrt2 = 2\\). Amplitudes of routes to the same rung add: \\(1+2 = 3\\).' },
    { name: 'Trim a branch', start: [[0, 1, 1], [2, 1, 1]], target: [[0, 1, 2]], deck: { a: 3, ad: 1 },
      goal: 'You start in the superposition \\(|0\\rangle + |2\\rangle\\). Make \\(\\sqrt2\\,|0\\rangle\\).',
      hint: '\\(a\\) acts on each part. What does it do to the \\(|0\\rangle\\) part?',
      lesson: '\\(a(|0\\rangle + |2\\rangle) = 0 + \\sqrt2\\,|1\\rangle\\). The \\(|0\\rangle\\) part is wiped out, the rest survives. Only when <em>every</em> part is gone is the result the null ket.' },
    { name: 'Order matters', kind: 'commute', start: [[2, 1, 1]],
      stages: [
        { target: [[2, 3, 1]], deck: { ad: 1, a: 1 }, goal: 'Stage 1 of 3. Using one \\(a\\) and one \\(a^\\dagger\\), turn \\(|2\\rangle\\) into \\(3\\,|2\\rangle\\).' },
        { target: [[2, 2, 1]], deck: { ad: 1, a: 1 }, goal: 'Stage 2 of 3. Same two cards, same start. Now make \\(2\\,|2\\rangle\\).' }
      ],
      hint: 'The card you play first acts first. Try both orders.',
      lesson: '\\(a a^\\dagger|n\\rangle = (n+1)|n\\rangle\\) and \\(a^\\dagger a|n\\rangle = n|n\\rangle\\) for every \\(n\\). The difference is always \\(1\\cdot|n\\rangle\\), so \\([a, a^\\dagger] = a a^\\dagger - a^\\dagger a = 1\\).' },
    { name: 'Grand climb', start: [[0, 1, 1]], target: [[4, 4, 6]], deck: { ad: 5, a: 2, N: 1 },
      goal: 'Make \\(4\\sqrt6\\,|4\\rangle\\) with as few cards as you can.',
      hint: '\\((a^\\dagger)^4|0\\rangle = 2\\sqrt6\\,|4\\rangle\\). You need an extra factor 2. Which rung has \\(n = 2\\)?',
      lesson: '\\(a^\\dagger a^\\dagger N a^\\dagger a^\\dagger|0\\rangle\\) (read right to left) \\(= \\sqrt{4!}\\cdot 2\\,|4\\rangle = 4\\sqrt6\\,|4\\rangle\\). A detour \\(a a^\\dagger\\) on rung 1 also gives 2, but costs one card more.' },
    { name: 'Zero or not?', kind: 'zero',
      goal: 'Bonus round: 10 quick questions about matrix elements and kets. Is each one zero or not? Answer with the buttons or the \\(\\leftarrow\\) / \\(\\rightarrow\\) keys.',
      hint: 'Count rungs: \\(a\\) goes down 1, \\(a^\\dagger\\) up 1, \\(x\\propto a + a^\\dagger\\) up or down 1, \\(x^2\\) by 0 or 2. \\(\\langle m|\\cdots|n\\rangle\\) is zero unless you can land exactly on \\(m\\).',
      lesson: 'Selection rule: \\(\\langle m|x|n\\rangle \\ne 0\\) only when \\(m = n\\pm1\\). Different rungs are orthogonal, so any operator that cannot carry \\(n\\) to \\(m\\) gives zero.' },
    { name: 'Free play', kind: 'free' }
  ];
  var NPLAY = LEVELS.length - 1;          // levels that give stars

  LEVELS.forEach(function (L) {
    if (L.start) L.startS = mkState(L.start);
    if (L.target) { L.targetS = mkState(L.target); L.par = solvePar(L.startS, L.targetS, L.deck); }
    if (L.stages) L.stages.forEach(function (st) { st.targetS = mkState(st.target); st.par = solvePar(L.startS, st.targetS, st.deck); });
  });

  /* ---------------- DOM ---------------- */
  function $(id) { return document.getElementById(id); }
  var els = {
    levels: $('lc-levels'), total: $('lc-total'), name: $('lc-lvl-name'), goal: $('lc-lvl-goal'),
    ladder: $('lc-ladder'), cards: $('lc-cards'), undo: $('lc-undo'), reset: $('lc-reset'),
    hint: $('lc-hint'), hintBox: $('lc-hint-box'), freeStart: $('lc-free-start'), freeGroup: $('lc-free-group'),
    state: $('lc-state'), dec: $('lc-dec'), ops: $('lc-ops'), energy: $('lc-energy'), probs: $('lc-probs'),
    target: $('lc-target'), used: $('lc-used'), starsNow: $('lc-stars-now'), msg: $('lc-msg'),
    wave: $('lc-wave'), playPanel: $('lc-play-panel'), zeroPanel: $('lc-zero-panel'), playOut: $('lc-play-out'),
    zq: $('lc-zq'), zno: $('lc-z-zero'), zyes: $('lc-z-nonzero'), znext: $('lc-z-next'), zfb: $('lc-z-fb'),
    zcount: $('lc-z-count'), zscore: $('lc-z-score'), zstreak: $('lc-z-streak'),
    cq: $('lc-commute-q'), cqOpts: $('lc-cq-opts'), cqFb: $('lc-cq-fb'), cqTable: $('lc-cq-table'), cqRecap: $('lc-cq-recap'),
    overlay: $('lc-overlay'), ovTitle: $('lc-ov-title'), ovStars: $('lc-ov-stars'), ovScore: $('lc-ov-score'),
    ovWhy: $('lc-ov-why'), ovNext: $('lc-ov-next'), ovRetry: $('lc-ov-retry'),
    targetStat: $('lc-target-stat'), usedStat: $('lc-used-stat'), starsStat: $('lc-stars-stat')
  };

  var best = [];
  try { var saved = JSON.parse(localStorage.getItem(STORE) || '[]'); if (Array.isArray(saved)) best = saved; } catch (e) { best = []; }
  function saveBest() { try { localStorage.setItem(STORE, JSON.stringify(best)); } catch (e) { /* ignore */ } }

  var G = {
    li: 0, stage: 0, s: null, history: [], played: [], deck: {}, status: 'play', mistakes: 0,
    startS: null, targetS: null, par: null, commuteResults: [], zero: null, token: 0
  };

  /* ---------------- level buttons ---------------- */
  function starStr(k) { var s = ''; for (var i = 0; i < 3; i++) s += i < k ? '★' : '☆'; return s; }
  function buildLevelButtons() {
    els.levels.innerHTML = '';
    LEVELS.forEach(function (L, i) {
      var b = document.createElement('button');
      b.type = 'button';
      b.setAttribute('data-li', i);
      var lab = L.kind === 'zero' ? 'Bonus' : L.kind === 'free' ? 'Free' : String(i + 1);
      b.innerHTML = lab + '<small>' + (L.kind === 'free' ? '∞' : starStr(best[i] || 0)) + '</small>';
      b.setAttribute('aria-label', (L.kind === 'free' ? 'Free play' : 'Level ' + lab + ': ' + L.name + ', ' + (best[i] || 0) + ' stars'));
      b.setAttribute('aria-pressed', i === G.li ? 'true' : 'false');
      b.addEventListener('click', function () { loadLevel(i); });
      els.levels.appendChild(b);
    });
    var tot = 0; for (var i = 0; i < NPLAY; i++) tot += best[i] || 0;
    els.total.textContent = 'Stars ' + tot + ' / ' + (NPLAY * 3);
  }

  /* ---------------- KaTeX helpers ---------------- */
  function tex(el, src) { QW.tex(el, src, false); }
  function html(el, s) { el.innerHTML = s; if (QW.renderMath) QW.renderMath(el); }

  /* ---------------- loading levels ---------------- */
  var FREE_STARTS = [
    { label: '|0⟩', spec: [[0, 1, 1]] }, { label: '|1⟩', spec: [[1, 1, 1]] }, { label: '|2⟩', spec: [[2, 1, 1]] },
    { label: '|3⟩', spec: [[3, 1, 1]] }, { label: '|0⟩+|1⟩', spec: [[0, 1, 1], [1, 1, 1]] }
  ];
  var freeStartIdx = 0;

  function loadLevel(i) {
    G.token++;
    G.li = i;
    var L = LEVELS[i];
    G.stage = 0; G.mistakes = 0; G.commuteResults = [];
    hideOverlay();
    buildLevelButtons();
    els.name.textContent = (L.kind === 'free' ? 'Free play' : L.kind === 'zero' ? 'Bonus · ' + L.name : 'Level ' + (i + 1) + ' · ' + L.name);
    els.hintBox.hidden = !L.hint;
    els.hintBox.open = false;
    if (L.hint) html(els.hint, L.hint);
    els.freeGroup.hidden = L.kind !== 'free';
    els.cq.hidden = true;
    if (L.kind === 'zero') { els.playPanel.hidden = true; els.playOut.hidden = true; els.zeroPanel.hidden = false; html(els.goal, L.goal); startZero(); return; }
    els.playPanel.hidden = false; els.playOut.hidden = false; els.zeroPanel.hidden = true;
    if (L.kind === 'free') {
      html(els.goal, 'No target, no limits. Pick a starting state and play any cards. Watch the numbers, the energy and the wave function change. (The picture stops at \\(n = ' + MAXN + '\\); the real ladder goes on forever.)');
      G.startS = mkState(FREE_STARTS[freeStartIdx].spec); G.targetS = null; G.par = null;
      G.deckMax = { ad: Infinity, a: Infinity, N: Infinity, x: Infinity };
    } else if (L.kind === 'commute') {
      setupStage();
      return;
    } else {
      html(els.goal, L.goal);
      G.startS = L.startS; G.targetS = L.targetS; G.par = L.par;
      G.deckMax = L.deck;
    }
    restart();
  }
  function setupStage() {
    var L = LEVELS[G.li];
    if (G.stage < L.stages.length) {
      var st = L.stages[G.stage];
      html(els.goal, st.goal);
      G.startS = L.startS; G.targetS = st.targetS; G.par = st.par; G.deckMax = st.deck;
      els.playPanel.hidden = false; els.cq.hidden = true;
      restart();
    } else {
      // stage 3: the question
      html(els.goal, 'Stage 3 of 3. Put your two results together.');
      showCommuteQuestion();
    }
  }

  function restart() {
    G.token++;
    G.s = copyState(G.startS);
    G.history = []; G.played = [];
    G.deck = {}; for (var k in G.deckMax) G.deck[k] = G.deckMax[k];
    G.status = 'play';
    anim = null;
    setMsg('', false);
    buildCards();
    render();
  }

  /* ---------------- cards ---------------- */
  var CARD_INFO = {
    ad: { sym: 'a†', sub: 'raise', key: '↑' },
    a: { sym: 'a', sub: 'lower', key: '↓' },
    N: { sym: 'N', sub: 'count', key: 'n' },
    x: { sym: 'X', sub: 'a + a†', key: 'x' }
  };
  var cardBtns = {};
  function buildCards() {
    els.cards.innerHTML = '';
    cardBtns = {};
    ['ad', 'a', 'N', 'x'].forEach(function (op) {
      if (!(op in G.deckMax)) return;
      var info = CARD_INFO[op];
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'lc-card';
      b.setAttribute('data-op', op);
      b.innerHTML = '<span class="lc-card-sym">' + info.sym + '</span><span class="lc-card-sub">' + info.sub +
        ' <span class="kbd">' + info.key + '</span></span><span class="lc-card-fx"></span><span class="lc-card-count"></span>';
      b.addEventListener('click', function () { play(op); });
      els.cards.appendChild(b);
      cardBtns[op] = b;
    });
  }
  function sqrtTex(k) { if (k === 0) return '0'; var sr = sqf(k); return termTex(sr[0], sr[1]); }
  function sqrtTxt(k) { var sr = sqf(k); if (k === 0) return '0'; return termTxt(sr[0], sr[1]); }
  function updateCards() {
    var occ = occupied(G.s), single = occ.length === 1 ? occ[0] : null;
    for (var op in cardBtns) {
      var b = cardBtns[op], left = G.deck[op];
      b.querySelector('.lc-card-count').textContent = left === Infinity ? '∞' : '×' + left;
      var fx = '';
      if (single !== null) {
        var n = single;
        if (op === 'ad') fx = n + 1 > MAXN ? 'top of picture' : '→ |' + (n + 1) + '⟩ · ' + sqrtTxt(n + 1);
        else if (op === 'a') fx = n === 0 ? '→ 0 (null!)' : '→ |' + (n - 1) + '⟩ · ' + sqrtTxt(n);
        else if (op === 'N') fx = n === 0 ? '→ 0 (null!)' : 'stay · ' + n;
        else fx = (n === 0 ? '→ |1⟩' : '→ |' + (n - 1) + '⟩ & |' + (n + 1) + '⟩');
      } else if (occ.length) fx = 'acts on each part';
      b.querySelector('.lc-card-fx').textContent = fx;
      b.disabled = G.status !== 'play' || !(left > 0);
      b.setAttribute('aria-label', 'Play ' + CARD_INFO[op].sym + ' (' + CARD_INFO[op].sub + '), ' + (left === Infinity ? 'unlimited' : left + ' left') + (fx ? ', ' + fx : ''));
    }
    els.undo.disabled = !G.history.length || G.status === 'won';
  }

  /* ---------------- playing ---------------- */
  function play(op) {
    if (G.status !== 'play' || !(G.deck[op] > 0)) return;
    var r = apply(G.s, op);
    if (r.over) { setMsg('That would climb above rung ' + MAXN + ', the top of this picture. (The real ladder never ends.)', true); return; }
    var before = G.s;
    G.history.push({ s: G.s, op: op });
    G.played.push(op);
    if (G.deck[op] !== Infinity) G.deck[op]--;
    G.s = r.s;
    startAnim(before, op);
    var L = LEVELS[G.li];
    var occB = occupied(before);
    var step = '';
    if (occB.length === 1) {
      var n = occB[0];
      var opTex = { ad: 'a^\\dagger', a: 'a', N: 'N', x: 'X' }[op];
      step = '\\(' + opTex + '\\,|' + n + '\\rangle = ' + ((op === 'a' || op === 'N') && n === 0 ? '0' :
        stateTex(apply(mkState([[n, 1, 1]]), op).s)) + '\\)';
    }
    if (stateZero(G.s)) {
      G.status = 'null';
      setMsg(op === 'N' ?
        'Null ket! \\(N|0\\rangle = 0\\cdot|0\\rangle = 0\\). On rung 0 the number card multiplies by 0, so the state is gone (this is not the state \\(|0\\rangle\\), it is nothing at all). Press Undo or Reset.' :
        'Null ket! \\(a|0\\rangle = 0\\). There is no rung below \\(|0\\rangle\\): the state is gone (this is not the state \\(|0\\rangle\\), it is nothing at all). Press Undo or Reset.', true);
      bump();
    } else if (G.targetS && stateEq(G.s, G.targetS)) {
      G.status = 'won';
      setMsg((step ? step + '. ' : '') + 'Target reached!', false);
      var tok = G.token;
      setTimeout(function () { if (tok === G.token && G.status === 'won') win(); }, 650);
    } else if (G.targetS && remaining() === 0) {
      G.status = 'out';
      if (L.kind === 'commute') {
        G.mistakes++;
        setMsg('That gave \\(' + stateTex(G.s) + '\\), not the target. Order matters! Undo and try the cards the other way round.', true);
      } else setMsg('Out of cards and not on target. Press Undo or Reset.', true);
    } else {
      setMsg(step ? step : 'Each part of the superposition moved.', false);
    }
    render();
    // keep keyboard play alive when the focused card runs out and gets disabled
    var ae = document.activeElement;
    if (!ae || ae === document.body || ae.disabled) root.focus({ preventScroll: true });
  }
  function remaining() { var t = 0; for (var k in G.deck) t += G.deck[k]; return t; }
  function undo() {
    if (!G.history.length || G.status === 'won') return;
    var h = G.history.pop();
    G.played.pop();
    if (G.deck[h.op] !== Infinity) G.deck[h.op]++;
    G.s = h.s;
    G.status = 'play';
    anim = null;
    setMsg('Undone.', false);
    render();
  }
  function setMsg(s, bad) { els.msg.className = 'widget-note' + (bad ? ' bad' : ''); html(els.msg, s); }
  function bump() { root.classList.remove('lc-shake'); void root.offsetWidth; root.classList.add('lc-shake'); }

  function starsFor(used, par) { if (par == null) return 1; return used <= par ? 3 : used <= par + 2 ? 2 : 1; }

  function win() {
    var L = LEVELS[G.li];
    if (L.kind === 'commute') {
      G.commuteResults.push({ ops: G.played.slice(), s: G.s, mistakes: G.mistakes });
      G.stage++;
      setupStage();
      setMsg(G.stage === 1 ? 'Stage 1 done: \\(a\\,a^\\dagger|2\\rangle = 3\\,|2\\rangle\\) (you played \\(a^\\dagger\\) first). On to stage 2.' :
        'Stage 2 done: \\(a^\\dagger a\\,|2\\rangle = 2\\,|2\\rangle\\).', false);
      return;
    }
    var used = G.played.length, stars = starsFor(used, G.par);
    finishLevel(stars, 'You used ' + used + ' card' + (used === 1 ? '' : 's') + '. The best possible is ' + G.par + '.' +
      (stars < 3 ? ' Play again with fewer cards for 3 stars.' : ''), L.lesson);
  }
  function finishLevel(stars, scoreTxt, lesson) {
    var i = G.li;
    if (stars > (best[i] || 0)) { best[i] = stars; saveBest(); }
    buildLevelButtons();
    var tot = 0, done = 0; for (var k = 0; k < NPLAY; k++) { tot += best[k] || 0; if (best[k]) done++; }
    var last = done === NPLAY;
    els.ovTitle.textContent = last ? 'All levels cleared!' : 'Level complete';
    els.ovStars.textContent = starStr(stars);
    els.ovStars.setAttribute('aria-label', stars + ' of 3 stars');
    els.ovScore.textContent = scoreTxt + (last ? ' Total: ' + tot + ' of ' + (NPLAY * 3) + ' stars.' : '');
    html(els.ovWhy, lesson);
    els.ovNext.textContent = G.li + 1 < LEVELS.length ? (LEVELS[G.li + 1].kind === 'free' ? 'Free play' : 'Next level') : 'Back to level 1';
    els.overlay.hidden = false;
    els.ovNext.focus({ preventScroll: true });
  }
  function hideOverlay() { els.overlay.hidden = true; }

  /* ---------------- commutator question ---------------- */
  var CQ_OPTS = [
    { tex: '0', ok: false, why: 'Then the order would not matter. But you just saw \\(3|2\\rangle\\) and \\(2|2\\rangle\\).' },
    { tex: '|2\\rangle', ok: true },
    { tex: '2\\,|2\\rangle', ok: false, why: 'Subtract the numbers in front: \\(3 - 2\\).' },
    { tex: '5\\,|2\\rangle', ok: false, why: 'That is the sum. The commutator is a difference: \\(a a^\\dagger - a^\\dagger a\\).' }
  ];
  function showCommuteQuestion() {
    els.playPanel.hidden = true;
    els.cq.hidden = false;
    G.status = 'question';
    html(els.cqRecap, 'You found \\(a\\,a^\\dagger|2\\rangle = 3\\,|2\\rangle\\) and \\(a^\\dagger a\\,|2\\rangle = 2\\,|2\\rangle\\). So what is \\(\\big(a\\,a^\\dagger - a^\\dagger a\\big)|2\\rangle\\)?');
    els.cqOpts.innerHTML = '';
    els.cqFb.textContent = ''; els.cqFb.className = 'widget-note';
    els.cqTable.hidden = true;
    CQ_OPTS.forEach(function (o, k) {
      var b = document.createElement('button');
      b.type = 'button'; b.className = 'btn';
      tex(b, o.tex);
      b.addEventListener('click', function () {
        if (G.status !== 'question') return;
        if (o.ok) {
          G.status = 'won';
          b.classList.add('primary');
          els.cqFb.className = 'widget-note';
          html(els.cqFb, 'Yes! The difference is \\(1\\cdot|2\\rangle\\). Check it on every rung in the table.');
          els.cqTable.hidden = false;
          render();
          var tok = G.token;
          setTimeout(function () {
            if (tok !== G.token) return;
            var stars = Math.max(1, 3 - G.mistakes);
            finishLevel(stars, G.mistakes ? 'Mistakes on the way: ' + G.mistakes + '. Each one costs a star.' : 'No mistakes: full marks.', LEVELS[G.li].lesson);
          }, 900);
        } else {
          G.mistakes++;
          b.disabled = true;
          els.cqFb.className = 'widget-note bad';
          html(els.cqFb, 'Not quite. ' + o.why);
          bump();
        }
      });
      els.cqOpts.appendChild(b);
    });
    render();
  }
  function buildCommuteTable() {
    var rows = '';
    for (var n = 0; n <= 5; n++) rows += '<tr><td>\\(' + n + '\\)</td><td>\\(' + (n + 1) + '\\)</td><td>\\(' + n + '\\)</td><td><strong>\\(1\\)</strong></td></tr>';
    els.cqTable.innerHTML = '<table class="lc-tally"><thead><tr><th>\\(n\\)</th><th>\\(a a^\\dagger|n\\rangle\\) gives</th><th>\\(a^\\dagger a|n\\rangle\\) gives</th><th>difference</th></tr></thead><tbody>' + rows + '</tbody></table>' +
      '<p class="widget-note">Same answer on every rung, so as operators \\([a, a^\\dagger] = 1\\) (the identity).</p>';
    if (QW.renderMath) QW.renderMath(els.cqTable);
  }

  /* ---------------- zero-or-not bonus ---------------- */
  function rnd(k) { return Math.floor(Math.random() * k); }
  function makeQuestion() {
    var types = ['x', 'x', 'x', 'x2', 'a', 'ad', 'p', 'N', 'ket'];
    var t = types[rnd(types.length)];
    var wantZero = Math.random() < 0.5;
    var n = rnd(5), m, q = {};
    if (t === 'x' || t === 'p') {
      if (wantZero) { do { m = rnd(6); } while (Math.abs(m - n) === 1); }
      else m = n === 0 ? 1 : (Math.random() < 0.5 ? n - 1 : n + 1);
      var op = t === 'x' ? 'x' : 'p';
      q.tex = '\\langle ' + m + '|\\,' + op + '\\,|' + n + '\\rangle';
      q.zero = Math.abs(m - n) !== 1;
      q.why = '\\(' + op + ' \\propto ' + (op === 'x' ? 'a + a^\\dagger\\)' : 'a - a^\\dagger\\)') + ' moves exactly one rung, so from \\(|' + n + '\\rangle\\) it reaches only ' + (n ? '\\(|' + (n - 1) + '\\rangle\\) and ' : '') + '\\(|' + (n + 1) + '\\rangle\\). ' +
        (q.zero ? 'Rung ' + m + ' is not one of them: zero.' : 'Rung ' + m + ' is one of them: not zero (' +
          (op === 'x' ? '\\(\\tfrac{x_0}{\\sqrt2}\\cdot ' + sqrtTex(Math.max(m, n)) + '\\)' : 'size \\(\\tfrac{\\hbar}{\\sqrt2\\,x_0}\\cdot ' + sqrtTex(Math.max(m, n)) + '\\)') + ', with \\(x_0 = \\sqrt{\\hbar/m\\omega}\\)).');
    } else if (t === 'x2') {
      if (wantZero) { do { m = rnd(6); } while (m === n || Math.abs(m - n) === 2); }
      else { var opts = [n, n + 2]; if (n >= 2) opts.push(n - 2); m = opts[rnd(opts.length)]; }
      q.tex = '\\langle ' + m + '|\\,x^2\\,|' + n + '\\rangle';
      q.zero = !(m === n || Math.abs(m - n) === 2);
      q.why = '\\(x^2 \\propto (a + a^\\dagger)^2\\) moves two steps: up-up, down-down, or up-down / down-up (back to the start). It reaches rungs \\(n\\) and \\(n\\pm2\\) only. ' +
        (q.zero ? 'Here the rungs differ by ' + Math.abs(m - n) + ': zero.' : (m === n ? 'Here the bra and ket are the same rung: not zero, it is \\(x_0^2\\,(' + n + '+\\tfrac12)\\), where \\(x_0\\) is the oscillator length.' : 'Here the rungs differ by 2: not zero.'));
    } else if (t === 'a') {
      if (wantZero) { do { m = rnd(6); } while (m === n - 1); } else { if (n === 0) n = 1 + rnd(4); m = n - 1; }
      q.tex = '\\langle ' + m + '|\\,a\\,|' + n + '\\rangle';
      q.zero = m !== n - 1;
      q.why = '\\(a|' + n + '\\rangle = ' + (n === 0 ? '0' : (n === 1 ? '' : sqrtTex(n) + '\\,') + '|' + (n - 1) + '\\rangle') + '\\). ' +
        (q.zero ? (n === 0 ? 'Nothing is left: zero.' : 'That is orthogonal to \\(|' + m + '\\rangle\\): zero.') : 'Overlap with \\(|' + m + '\\rangle\\) is \\(' + sqrtTex(n) + '\\): not zero.');
    } else if (t === 'ad') {
      if (wantZero) { do { m = rnd(6); } while (m === n + 1); } else m = n + 1;
      q.tex = '\\langle ' + m + '|\\,a^\\dagger\\,|' + n + '\\rangle';
      q.zero = m !== n + 1;
      q.why = '\\(a^\\dagger|' + n + '\\rangle = ' + (n + 1 === 1 ? '' : sqrtTex(n + 1) + '\\,') + '|' + (n + 1) + '\\rangle\\). ' +
        (q.zero ? 'That is orthogonal to \\(|' + m + '\\rangle\\): zero.' : 'Overlap \\(' + sqrtTex(n + 1) + '\\): not zero.');
    } else if (t === 'N') {
      if (wantZero) { n = 0; m = 0; if (Math.random() < 0.5) { n = 1 + rnd(4); do { m = rnd(6); } while (m === n); } }
      else { n = 1 + rnd(4); m = n; }
      q.tex = '\\langle ' + m + '|\\,N\\,|' + n + '\\rangle';
      q.zero = !(m === n && n > 0);
      q.why = '\\(N|' + n + '\\rangle = ' + n + '\\,|' + n + '\\rangle\\). ' +
        (q.zero ? (n === 0 ? 'On rung 0 the factor is 0: zero.' : 'Different rungs are orthogonal: zero.') : 'Not zero: it equals ' + n + '.');
    } else {
      var kets = [
        { tex: 'a\\,|0\\rangle', zero: true, why: 'There is no rung below 0: \\(a|0\\rangle = 0\\), the null ket.' },
        { tex: 'a^\\dagger a\\,|0\\rangle', zero: true, why: '\\(a\\) acts first and gives 0. Nothing is left for \\(a^\\dagger\\) to act on.' },
        { tex: 'a\\,a^\\dagger|0\\rangle', zero: false, why: '\\(a^\\dagger\\) acts first: \\(|1\\rangle\\), then \\(a|1\\rangle = |0\\rangle\\). Not zero: it is \\(|0\\rangle\\).' },
        { tex: 'a^3\\,|2\\rangle', zero: true, why: 'Three steps down from rung 2 would go below the floor: \\(a^3|2\\rangle = 0\\).' },
        { tex: 'a^2\\,|2\\rangle', zero: false, why: '\\(a^2|2\\rangle = \\sqrt2\\sqrt1\\,|0\\rangle = \\sqrt2\\,|0\\rangle\\). Not zero.' },
        { tex: 'N\\,|0\\rangle', zero: true, why: '\\(N|0\\rangle = 0\\cdot|0\\rangle = 0\\).' }
      ];
      var cand = kets.filter(function (k) { return k.zero === wantZero; });
      var k = cand[rnd(cand.length)];
      q.tex = k.tex; q.zero = k.zero; q.why = k.why;
    }
    return q;
  }
  function startZero() {
    G.zero = { i: 0, total: 10, score: 0, right: 0, streak: 0, q: null, answered: false, last: '' };
    G.status = 'zero';
    nextZero();
  }
  function nextZero() {
    var Z = G.zero;
    if (Z.i >= Z.total) { endZero(); return; }
    var q, guard = 0;
    do { q = makeQuestion(); guard++; } while (q.tex === Z.last && guard < 20);
    Z.q = q; Z.last = q.tex; Z.answered = false;
    tex(els.zq, q.tex);
    els.zfb.textContent = ''; els.zfb.className = 'widget-note';
    els.zno.disabled = false; els.zyes.disabled = false; els.znext.hidden = true;
    els.zno.classList.remove('primary'); els.zyes.classList.remove('primary');
    updateZeroStats();
  }
  function answerZero(saysZero) {
    var Z = G.zero;
    if (!Z || Z.answered || G.status !== 'zero') return;
    Z.answered = true;
    var ok = saysZero === Z.q.zero;
    if (ok) { Z.right++; Z.streak++; Z.score += 10 + 5 * (Z.streak - 1); } else { Z.streak = 0; bump(); }
    (Z.q.zero ? els.zno : els.zyes).classList.add('primary');
    els.zno.disabled = true; els.zyes.disabled = true;
    els.zfb.className = 'widget-note' + (ok ? '' : ' bad');
    html(els.zfb, (ok ? '✓ Right. ' : '✗ It is ' + (Z.q.zero ? 'zero' : 'not zero') + '. ') + Z.q.why);
    Z.i++;
    els.znext.hidden = false;
    els.znext.textContent = Z.i >= Z.total ? 'See result' : 'Next (Enter)';
    els.znext.focus({ preventScroll: true });
    updateZeroStats();
  }
  function updateZeroStats() {
    var Z = G.zero;
    els.zcount.textContent = Math.min(Z.i + (Z.answered ? 0 : 1), Z.total) + ' / ' + Z.total;
    els.zscore.textContent = Z.score;
    els.zstreak.textContent = Z.streak;
  }
  function endZero() {
    var Z = G.zero, stars = Z.right >= 10 ? 3 : Z.right >= 8 ? 2 : Z.right >= 6 ? 1 : 0;
    G.status = 'won';
    if (!stars) {
      els.zfb.className = 'widget-note bad';
      html(els.zfb, 'You got ' + Z.right + ' of 10. You need at least 6 for a star. Read the hint and try again!');
      els.znext.textContent = 'Try again'; els.znext.hidden = false;
      els.znext.onclick = null;
      G.status = 'zero-retry';
      return;
    }
    finishLevel(stars, Z.right + ' of 10 right, ' + Z.score + ' points.', LEVELS[G.li].lesson);
  }

  /* ---------------- rendering: readouts ---------------- */
  function render() {
    updateCards();
    var L = LEVELS[G.li];
    if (L.kind === 'zero') return;
    if (L.kind === 'commute' && G.stage >= L.stages.length) { buildCommuteTable(); drawWave(); return; }
    // ket
    tex(els.state, stateTex(G.s));
    els.dec.textContent = '≈ ' + stateDec(G.s);
    // operator string (last card played is leftmost)
    var opTex = { ad: 'a^\\dagger', a: 'a', N: 'N', x: 'X' };
    var startTex = stateTex(G.startS);
    if (occupied(G.startS).length > 1) startTex = '\\big(' + startTex + '\\big)';
    var str = G.played.slice().reverse().map(function (o) { return opTex[o]; }).join('\\,');
    tex(els.ops, (str ? str + '\\,' : '') + startTex);
    // energy
    var occ = occupied(G.s);
    if (!occ.length) {
      html(els.energy, 'No state, so no energy: the null ket \\(0\\) is the zero vector, not a rung.');
    } else if (occ.length === 1) {
      var n = occ[0];
      html(els.energy, 'A single rung: \\(E_{' + n + '} = \\left(' + n + ' + \\tfrac12\\right)\\hbar\\omega = ' + (n + 0.5) + '\\,\\hbar\\omega\\).');
    } else {
      var tot = 0, ev = 0;
      occ.forEach(function (k) { var v = surdVal(G.s[k]); tot += v * v; ev += v * v * (k + 0.5); });
      html(els.energy, 'A superposition, not one rung. Measuring the energy gives \\(E_n\\) with probability \\(|c_n|^2/\\sum_k|c_k|^2\\). Average: \\(\\langle H\\rangle = ' + QW.fmt(ev / tot, 3) + '\\,\\hbar\\omega\\).');
    }
    // probability bars
    var tot2 = 0; occ.forEach(function (k) { var v = surdVal(G.s[k]); tot2 += v * v; });
    els.probs.innerHTML = '';
    if (occ.length > 1) {
      occ.forEach(function (k) {
        var v = surdVal(G.s[k]), p = v * v / tot2;
        var row = document.createElement('div');
        row.className = 'state-row';
        row.innerHTML = '<span>|' + k + '⟩</span><div class="state-track"><div class="state-fill" style="width:' + (100 * p).toFixed(1) + '%"></div></div><output>' + (100 * p).toFixed(1) + '%</output>';
        els.probs.appendChild(row);
      });
    }
    // target / used / stars
    els.targetStat.hidden = !G.targetS;
    els.usedStat.hidden = !G.targetS;
    els.starsStat.hidden = !G.targetS || L.kind === 'commute';
    if (G.targetS) {
      tex(els.target, stateTex(G.targetS));
      els.used.textContent = G.played.length + (G.par != null ? ' (best ' + G.par + ')' : '');
      els.starsNow.textContent = starStr(G.status === 'null' ? 0 : starsFor(Math.max(G.played.length, G.par || 0), G.par));
    }
    drawLadder();
    drawWave();
  }

  /* ---------------- wave function plot ---------------- */
  function psiN(nmax, xi) {      // normalised ψ_0..ψ_nmax at ξ = x/x0
    var out = [Math.pow(Math.PI, -0.25) * Math.exp(-xi * xi / 2)];
    if (nmax >= 1) out.push(Math.SQRT2 * xi * out[0]);
    for (var n = 1; n < nmax; n++) out.push(Math.sqrt(2 / (n + 1)) * xi * out[n] - Math.sqrt(n / (n + 1)) * out[n - 1]);
    return out;
  }
  var wavePlot = null;
  function drawWave() {
    var occ = occupied(G.s || emptyState());
    var c = [], tot = 0, nmax = 0;
    occ.forEach(function (k) { var v = surdVal(G.s[k]); c[k] = v; tot += v * v; nmax = Math.max(nmax, k); });
    var norm = tot > 0 ? 1 / Math.sqrt(tot) : 0;
    function psi(xi) { if (!occ.length) return 0; var p = psiN(nmax, xi), s = 0; occ.forEach(function (k) { s += c[k] * p[k]; }); return s * norm; }
    var series = occ.length ? [
      { f: function (x) { var v = psi(x); return v * v; }, color: 'accent', fill: true, width: 2, label: '|ψ(x)|²', samples: 300 },
      { f: psi, color: 'accent2', width: 1.8, dash: [5, 4], label: 'ψ(x)', samples: 300 }
    ] : [];
    var vlines = [];
    if (occ.length === 1) {
      var tp = Math.sqrt(2 * occ[0] + 1);
      vlines = [{ x: -tp, color: 'muted', dash: [3, 4] }, { x: tp, color: 'muted', dash: [3, 4], label: 'turning point' }];
    }
    var ymax = 0;
    if (occ.length) for (var j = 0; j <= 240; j++) { var pv = Math.abs(psi(-6 + j * 0.05)); if (pv > ymax) ymax = pv; }
    var ytop = Math.max(0.85, 1.1 * ymax);
    var opts = { x: [-6, 6], y: [-Math.max(0.8, 1.1 * ymax), ytop], xLabel: 'x / x₀', yLabel: '', xTicks: 6, yTicks: 4, grid: true, series: series, vlines: vlines, legend: occ.length > 0 };
    if (!wavePlot) wavePlot = QW.plot(els.wave, opts); else wavePlot.set(opts);
  }

  /* ---------------- ladder canvas + climber animation ---------------- */
  var anim = null;
  var reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  function startAnim(before, op) {
    var segs = [];
    occupied(before).forEach(function (n) {
      var w = Math.abs(surdVal(before[n]));
      if (op === 'ad') segs.push({ from: n, to: n + 1, w: w });
      else if (op === 'a') segs.push({ from: n, to: n - 1, w: w, die: n === 0 });
      else if (op === 'N') segs.push({ from: n, to: n, w: w, die: n === 0 });
      else { if (n >= 1) segs.push({ from: n, to: n - 1, w: w }); segs.push({ from: n, to: n + 1, w: w }); }
    });
    if (reduced) { anim = null; return; }
    anim = { t0: performance.now(), dur: 480, segs: segs };
    requestAnimationFrame(tick);
  }
  function tick(now) {
    if (!anim) return;
    var t = (now - anim.t0) / anim.dur;
    if (t >= 1) { anim = null; drawLadder(); return; }
    drawLadder(t);
    requestAnimationFrame(tick);
  }
  function ease(t) { return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2; }

  function drawClimber(ctx, x, yFeet, h, col, alpha) {
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = col; ctx.fillStyle = col;
    ctx.lineWidth = Math.max(1.6, h / 9); ctx.lineCap = 'round';
    var head = h * 0.17, hipY = yFeet - h * 0.42, neckY = yFeet - h + head * 2.1;
    ctx.beginPath(); ctx.arc(x, yFeet - h + head, head, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath();
    ctx.moveTo(x, neckY); ctx.lineTo(x, hipY);                       // body
    ctx.moveTo(x, hipY); ctx.lineTo(x - h * 0.2, yFeet);              // legs
    ctx.moveTo(x, hipY); ctx.lineTo(x + h * 0.2, yFeet);
    ctx.moveTo(x - h * 0.28, neckY - h * 0.12); ctx.lineTo(x, neckY + h * 0.08); ctx.lineTo(x + h * 0.28, neckY - h * 0.12); // arms up
    ctx.stroke();
    ctx.restore();
  }

  function drawLadder(t) {
    var cv = els.ladder, W = cv.clientWidth, H = cv.clientHeight;
    if (!W || !H) return;
    var dpr = window.devicePixelRatio || 1;
    if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(H * dpr)) { cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); }
    var ctx = cv.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    var cInk = QW.color('ink'), cMuted = QW.color('muted'), cLine = QW.color('line'), cAcc = QW.color('accent'),
      cAcc2 = QW.color('accent2'), cDia = QW.color('diagram');
    var s = G.s || emptyState();
    var occ = occupied(s), tocc = G.targetS ? occupied(G.targetS) : [], socc = occupied(G.startS || emptyState());
    var topN = 6;
    occ.concat(tocc, socc).forEach(function (n) { topN = Math.max(topN, n + 1); });
    if (anim) anim.segs.forEach(function (sg) { topN = Math.max(topN, sg.from + 1, sg.to + 1); });
    topN = Math.min(topN, MAXN);
    var Etop = topN + 1;
    var padT = 12, padB = 26, labL = 40, labR = 62;
    var x0 = labL, x1 = W - labR, cx = (x0 + x1) / 2, half = (x1 - x0) / 2;
    var xiMax = Math.sqrt(2 * Etop);
    function Y(E) { return padT + (1 - E / Etop) * (H - padT - padB); }
    function X(xi) { return cx + xi / xiMax * half; }
    var gap = Y(0) - Y(1);
    var narrow = W < 380;
    // floor
    ctx.strokeStyle = cMuted; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(x0, Y(0)); ctx.lineTo(x1, Y(0)); ctx.stroke();
    ctx.fillStyle = cMuted; ctx.font = '11px ' + getComputedStyle(document.body).fontFamily;
    ctx.textAlign = 'left'; ctx.textBaseline = 'top';
    ctx.fillText(narrow ? 'E = 0' : 'E = 0 (no rung here)', x0, Y(0) + 4);
    // parabola V = ξ²/2
    ctx.strokeStyle = cDia; ctx.lineWidth = 2; ctx.beginPath();
    for (var i = 0; i <= 120; i++) { var xi = -xiMax + 2 * xiMax * i / 120, E = xi * xi / 2; var px = X(xi), py = Y(Math.min(E, Etop)); if (i) ctx.lineTo(px, py); else ctx.moveTo(px, py); }
    ctx.stroke();
    // rungs
    ctx.textBaseline = 'middle';
    for (var n = 0; n <= topN; n++) {
      var En = n + 0.5, tp = Math.sqrt(2 * En), y = Y(En), isT = tocc.indexOf(n) >= 0;
      ctx.strokeStyle = isT ? cAcc2 : cInk; ctx.globalAlpha = isT ? 1 : 0.45; ctx.lineWidth = isT ? 2.6 : 1.6;
      ctx.setLineDash(isT ? [6, 4] : []);
      ctx.beginPath(); ctx.moveTo(X(-tp), y); ctx.lineTo(X(tp), y); ctx.stroke();
      ctx.setLineDash([]); ctx.globalAlpha = 1;
      ctx.fillStyle = isT ? cAcc2 : cMuted;
      ctx.font = (isT ? 'bold ' : '') + '12px ' + getComputedStyle(document.body).fontFamily;
      ctx.textAlign = 'right'; ctx.fillText('|' + n + '⟩', x0 - 6, y);
      ctx.textAlign = 'left';
      if (!narrow || n % 2 === 0 || isT) ctx.fillText((n === 0 ? '' : n) + '½ ħω', x1 + 6, y);
      if (isT) {         // goal flag
        var fx = X(tp) - 2;
        ctx.strokeStyle = cAcc2; ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.moveTo(fx, y); ctx.lineTo(fx, y - Math.min(16, gap * 0.7)); ctx.stroke();
        ctx.fillStyle = cAcc2; ctx.beginPath(); var fh = Math.min(16, gap * 0.7);
        ctx.moveTo(fx, y - fh); ctx.lineTo(fx - 9, y - fh + 3.5); ctx.lineTo(fx, y - fh + 7); ctx.fill();
        var tl = surdTex(G.targetS[n], true);
        ctx.font = 'bold 11px ' + getComputedStyle(document.body).fontFamily; ctx.textAlign = 'right';
        ctx.textAlign = 'left';
        ctx.fillText('goal ' + tl, X(-tp) + 6, y - 9);
      }
    }
    // spacing brace between rung 0 and 1
    if (!narrow) {
      var bx = X(Math.sqrt(3)) + 14;
      ctx.strokeStyle = cMuted; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(bx, Y(0.5)); ctx.lineTo(bx + 4, Y(0.5)); ctx.lineTo(bx + 4, Y(1.5)); ctx.lineTo(bx, Y(1.5)); ctx.stroke();
      ctx.fillStyle = cMuted; ctx.font = '11px ' + getComputedStyle(document.body).fontFamily; ctx.textAlign = 'left';
      ctx.fillText('ħω', bx + 7, Y(1));
    }
    // climbers
    var h = Math.max(12, Math.min(30, gap * 0.85));
    var wmax = 0;
    occ.forEach(function (k) { wmax = Math.max(wmax, Math.abs(surdVal(s[k]))); });
    if (anim && t != null) {
      var e = ease(t), wm = 0;
      anim.segs.forEach(function (sg) { wm = Math.max(wm, sg.w); });
      anim.segs.forEach(function (sg) {
        var Ef = sg.from + 0.5, Et = sg.die ? -0.6 : sg.to + 0.5;
        var E = Ef + (Et - Ef) * e;
        var hop = sg.from === sg.to ? 0 : Math.sin(Math.PI * e) * gap * 0.55;
        var dx = sg.to < sg.from && !sg.die ? -1 : 1;
        var xoff = (sg.from !== sg.to && anim.segs.length > 1 ? dx * e * 0 : 0);
        var alpha = (sg.die ? 1 - e : 1) * (0.35 + 0.65 * (wm ? sg.w / wm : 1));
        var scale = sg.from === sg.to && !sg.die ? 1 + 0.25 * Math.sin(Math.PI * e) : 1;
        drawClimber(ctx, cx + xoff, Y(E) - hop, h * scale, sg.die ? cAcc2 : cAcc, alpha);
      });
    } else {
      occ.forEach(function (k) {
        var v = Math.abs(surdVal(s[k]));
        var alpha = 0.35 + 0.65 * (wmax ? v / wmax : 1);
        drawClimber(ctx, cx, Y(k + 0.5) - 1, h, cAcc, alpha);
        ctx.globalAlpha = 1;
        ctx.fillStyle = cAcc; ctx.font = 'bold 12px ' + getComputedStyle(document.body).fontFamily; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
        ctx.fillText(isOne(s[k]) ? '1' : surdTex(s[k], true), cx + h * 0.45, Y(k + 0.5) - h * 0.6);
      });
      if (!occ.length) {
        ctx.fillStyle = cAcc2; ctx.font = 'bold 26px ' + getComputedStyle(document.body).fontFamily;
        ctx.textAlign = 'center'; ctx.textBaseline = 'bottom';
        ctx.fillText('0', cx, H - 4);
        ctx.font = '12px ' + getComputedStyle(document.body).fontFamily; ctx.textBaseline = 'top';
        ctx.fillText('null ket', cx, Y(0) + 4 > H - 30 ? H - 46 : Y(0) + 4);
      }
    }
  }
  if (window.ResizeObserver) new ResizeObserver(function () { drawLadder(); }).observe(els.ladder);
  if (window.MutationObserver) new MutationObserver(function () { drawLadder(); }).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  if (window.matchMedia) { var mq = window.matchMedia('(prefers-color-scheme: dark)'); if (mq.addEventListener) mq.addEventListener('change', function () { drawLadder(); }); }

  /* ---------------- events ---------------- */
  els.undo.addEventListener('click', undo);
  els.reset.addEventListener('click', function () {
    var L = LEVELS[G.li];
    if (L.kind === 'commute') { G.stage = 0; G.mistakes = 0; G.commuteResults = []; setupStage(); }
    else if (L.kind === 'zero') startZero();
    else restart();
  });
  els.zno.addEventListener('click', function () { answerZero(true); });
  els.zyes.addEventListener('click', function () { answerZero(false); });
  els.znext.addEventListener('click', function () {
    if (G.status === 'zero-retry') { startZero(); return; }
    nextZero();
  });
  els.ovNext.addEventListener('click', function () { hideOverlay(); loadLevel((G.li + 1) % LEVELS.length); root.focus({ preventScroll: true }); });
  els.ovRetry.addEventListener('click', function () { hideOverlay(); loadLevel(G.li); root.focus({ preventScroll: true }); });
  FREE_STARTS.forEach(function (fs, k) {
    var b = document.createElement('button');
    b.type = 'button'; b.textContent = fs.label;
    b.setAttribute('aria-pressed', k === freeStartIdx ? 'true' : 'false');
    b.addEventListener('click', function () {
      freeStartIdx = k;
      Array.prototype.forEach.call(els.freeStart.children, function (c, j) { c.setAttribute('aria-pressed', j === k ? 'true' : 'false'); });
      G.startS = mkState(fs.spec);
      restart();
    });
    els.freeStart.appendChild(b);
  });

  root.addEventListener('keydown', function (e) {
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    var tag = (e.target.tagName || '').toLowerCase();
    if (tag === 'input' || tag === 'select' || tag === 'textarea') return;
    if (!els.overlay.hidden) return;
    var k = e.key;
    if (LEVELS[G.li].kind === 'zero') {
      if (k === 'ArrowLeft' || k === 'z' || k === 'Z') { e.preventDefault(); answerZero(true); }
      else if (k === 'ArrowRight') { e.preventDefault(); answerZero(false); }
      else if (k === 'Enter' && !els.znext.hidden && e.target !== els.znext) { e.preventDefault(); els.znext.click(); }
      return;
    }
    var map = { ArrowUp: 'ad', ArrowDown: 'a', n: 'N', N: 'N', x: 'x', X: 'x' };
    if (map[k]) {
      if (!(map[k] in G.deckMax)) return;
      e.preventDefault(); play(map[k]);
    } else if (k === 'u' || k === 'U' || k === 'Backspace') { e.preventDefault(); undo(); }
    else if (k === 'r' || k === 'R') { e.preventDefault(); els.reset.click(); }
  });

  // tiny hook for automated tests (read-only state summary)
  root.lcDebug = function () {
    return { level: G.li, stage: G.stage, status: G.status, ket: stateTex(G.s || emptyState()), played: G.played.slice(),
      par: G.par, pars: LEVELS.map(function (L) { return L.par != null ? L.par : (L.stages ? L.stages.map(function (s) { return s.par; }) : null); }) };
  };

  loadLevel(0);
})();
