/* ==========================================================
   Quantum Wiki — shared script
   Builds the sidebar, the "On this page" list and the search,
   handles dark mode, and renders the maths with KaTeX.

   To add a new page: add it to NAV below (and a few lines to
   SEARCH), then give the page <body data-page="its-id">.
   ========================================================== */
(function () {
  'use strict';

  /* ---------- Site map ---------- */
  var NAV = [
    { group: 'Start', items: [
      { id: 'home', t: 'Home', u: 'index.html' },
      { id: 'glossary', t: 'Glossary (word list)', u: 'glossary.html' }
    ]},
    { group: 'Topics', items: [
      { id: 'projectors', t: '1. Projectors', u: 'projectors.html' },
      { id: 'qubit-projectors', t: '2. Qubit projectors and the Bloch sphere', u: 'qubit-projectors.html' }
    ]},
    { group: 'Minigames', items: [
      { id: 'minigames', t: 'All minigames', u: 'minigames.html' },
      { id: 'bloch-game', t: 'Bloch Sphere Explorer', u: 'bloch-sphere-game.html' },
      { id: 'bb84-game', t: 'BB84 Secret Key Game', u: 'bb84-game.html' }
    ]}
  ];

  /* ---------- Search index ---------- */
  var SEARCH = [
    { t: 'Home', p: 'Start', u: 'index.html', k: 'start overview map notation symbols ket bra' },
    { t: 'Notation used on this site', p: 'Home', u: 'index.html#notation', k: 'symbols ket bra dagger trace identity' },
    { t: 'Glossary', p: 'Start', u: 'glossary.html', k: 'words terms definitions dictionary meaning' },
    { t: 'Glossary: maths words', p: 'Glossary', u: 'glossary.html#maths', k: 'basis conjugate transpose dagger eigenvalue hermitian identity orthonormal rank subspace trace unit vector' },
    { t: 'Glossary: quantum states', p: 'Glossary', u: 'glossary.html#states', k: 'bra ket bloch sphere vector density matrix mixed pure normalised pauli phase qubit superposition' },
    { t: 'Glossary: measurement', p: 'Glossary', u: 'glossary.html#measuring', k: 'born rule degeneracy projective measurement projector state update' },
    { t: 'Glossary: secret keys', p: 'Glossary', u: 'glossary.html#crypto', k: 'bb84 binary entropy error correction key privacy amplification qber sifting' },
    { t: 'What is a projector?', p: 'Projectors', u: 'projectors.html#what', k: 'projector projection hermitian eigenvalue keep remove subspace' },
    { t: 'Rank: how much does it keep?', p: 'Projectors', u: 'projectors.html#rank', k: 'rank trace dimension line plane space' },
    { t: 'Example with four basis states', p: 'Projectors', u: 'projectors.html#example', k: 'four 4 basis diagonal matrix rank 1 2 3 4 identity' },
    { t: 'Projectors in a measurement', p: 'Projectors', u: 'projectors.html#measurement', k: 'born rule probability measurement state after update luders' },
    { t: 'Try it: four-level projector', p: 'Projectors', u: 'projectors.html#try', k: 'simulator interactive sliders probability' },
    { t: 'What the rank tells you', p: 'Projectors', u: 'projectors.html#meaning', k: 'information degeneracy outcome coarse' },
    { t: 'Qubit projectors: the goal', p: 'Qubit projectors', u: 'qubit-projectors.html#goal', k: 'rank one projector qubit bloch vector unit' },
    { t: 'Pauli matrices', p: 'Qubit projectors', u: 'qubit-projectors.html#tools', k: 'pauli sigma x y z identity basis matrices trace' },
    { t: 'Step 1: Pauli basis', p: 'Qubit projectors', u: 'qubit-projectors.html#step1', k: 'expand linear combination hermitian basis' },
    { t: 'Step 2: Rank-one condition (trace = 1)', p: 'Qubit projectors', u: 'qubit-projectors.html#step2', k: 'trace alpha one half rank' },
    { t: 'Step 3: Projector condition (unit length)', p: 'Qubit projectors', u: 'qubit-projectors.html#step3', k: 'square idempotent length unit pauli identity' },
    { t: 'Step 4: Bloch sphere picture', p: 'Qubit projectors', u: 'qubit-projectors.html#step4', k: 'bloch sphere examples ket 0 1 plus minus pure state density matrix' },
    { t: 'Projector builder', p: 'Qubit projectors', u: 'qubit-projectors.html#builder', k: 'interactive matrix eigenvalues mixed state' },
    { t: 'All minigames', p: 'Minigames', u: 'minigames.html', k: 'games play interactive' },
    { t: 'Bloch Sphere Explorer', p: 'Minigames', u: 'bloch-sphere-game.html', k: 'bloch sphere theta phi qubit state angle 3d game' },
    { t: 'BB84 Secret Key Game', p: 'Minigames', u: 'bb84-game.html', k: 'bb84 qkd key distribution alice bob eve eavesdropper qber cryptography photon' },
    { t: 'Why Eve gets caught', p: 'BB84', u: 'bb84-game.html#eve', k: 'intercept resend error 25 percent' },
    { t: 'Key-rate formula', p: 'BB84', u: 'bb84-game.html#rate', k: 'binary entropy h2 rate 11 percent' }
  ];

  var page = document.body.getAttribute('data-page') || '';
  var main = document.getElementById('main');

  /* ---------- Dark mode ---------- */
  var root = document.documentElement;
  var themeBtn = document.getElementById('theme');
  var darkQuery = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;
  function currentTheme() {
    return root.getAttribute('data-theme') || (darkQuery && darkQuery.matches ? 'dark' : 'light');
  }
  function paintThemeButton() {
    if (!themeBtn) return;
    var dark = currentTheme() === 'dark';
    var icon = document.getElementById('theme-icon');
    var text = document.getElementById('theme-text');
    if (icon) icon.textContent = dark ? '☀' : '◐';
    if (text) text.textContent = dark ? 'Light mode' : 'Dark mode';
    themeBtn.setAttribute('aria-label', dark ? 'Switch to light mode' : 'Switch to dark mode');
  }
  if (themeBtn) {
    themeBtn.addEventListener('click', function () {
      var next = currentTheme() === 'dark' ? 'light' : 'dark';
      root.setAttribute('data-theme', next);
      try { localStorage.setItem('quantum-wiki-theme', next); } catch (e) {}
      paintThemeButton();
    });
  }
  paintThemeButton();

  /* ---------- Headings of this page (for contents lists) ---------- */
  var headings = main ? Array.prototype.slice.call(main.querySelectorAll('h2[id]')) : [];
  function headingText(h) {
    if (h.getAttribute('data-toc')) return h.getAttribute('data-toc');
    var clone = h.cloneNode(true);
    var num = clone.querySelector('.step-num');
    if (num) num.remove();
    return clone.textContent.trim();
  }

  /* ---------- Sidebar ---------- */
  var sidebar = document.getElementById('sidebar');
  if (sidebar) {
    var box = document.createElement('div');
    box.className = 'search-box';
    box.innerHTML = '<label class="side-heading" for="search">Search</label>' +
      '<input type="search" id="search" placeholder="Search the wiki…" autocomplete="off" aria-controls="search-results">' +
      '<div id="search-results" class="search-results" aria-live="polite"></div>';
    sidebar.appendChild(box);

    NAV.forEach(function (group) {
      var head = document.createElement('div');
      head.className = 'side-heading';
      head.textContent = group.group;
      sidebar.appendChild(head);
      group.items.forEach(function (item) {
        var a = document.createElement('a');
        a.className = 'nav-link';
        a.href = item.u;
        a.textContent = item.t;
        if (item.id === page) {
          a.classList.add('active');
          a.setAttribute('aria-current', 'page');
        }
        sidebar.appendChild(a);
        if (item.id === page && headings.length > 1) {
          var subs = document.createElement('div');
          subs.className = 'subs';
          headings.forEach(function (h) {
            var s = document.createElement('a');
            s.className = 'nav-sub';
            s.href = '#' + h.id;
            s.textContent = headingText(h);
            subs.appendChild(s);
          });
          sidebar.appendChild(subs);
        }
      });
    });

    var note = document.createElement('p');
    note.className = 'sidebar-note';
    note.textContent = 'A small, growing wiki on quantum mechanics and quantum information, written in plain words.';
    sidebar.appendChild(note);
  }

  /* ---------- Mobile menu ---------- */
  var menu = document.getElementById('menu');
  function closeMenu() {
    if (!sidebar || !menu) return;
    sidebar.classList.remove('open');
    menu.setAttribute('aria-expanded', 'false');
  }
  if (menu && sidebar) {
    menu.addEventListener('click', function () {
      var open = sidebar.classList.toggle('open');
      menu.setAttribute('aria-expanded', String(open));
    });
    sidebar.addEventListener('click', function (e) {
      if (e.target.closest('a')) closeMenu();
    });
  }

  /* ---------- "On this page" ---------- */
  var toc = document.getElementById('toc');
  if (toc) {
    if (headings.length > 1) {
      var title = document.createElement('div');
      title.className = 'toc-title';
      title.textContent = 'On this page';
      toc.appendChild(title);
      headings.forEach(function (h) {
        var a = document.createElement('a');
        a.href = '#' + h.id;
        a.textContent = headingText(h);
        toc.appendChild(a);
      });
    } else {
      toc.style.visibility = 'hidden';
    }
  }
  function markActiveSection() {
    if (!headings.length) return;
    var active = headings[0].id;
    headings.forEach(function (h) { if (h.getBoundingClientRect().top < 140) active = h.id; });
    document.querySelectorAll('.toc a, .nav-sub').forEach(function (a) {
      a.classList.toggle('active', a.getAttribute('href') === '#' + active);
    });
  }
  window.addEventListener('scroll', markActiveSection, { passive: true });
  markActiveSection();

  /* ---------- Search ---------- */
  var search = document.getElementById('search');
  var results = document.getElementById('search-results');
  if (search && results) {
    var runSearch = function () {
      var q = search.value.trim().toLowerCase();
      results.replaceChildren();
      if (!q) { results.classList.remove('open'); return; }
      var words = q.split(/\s+/);
      var hits = SEARCH.filter(function (s) {
        var hay = (s.t + ' ' + s.p + ' ' + s.k).toLowerCase();
        return words.every(function (w) { return hay.indexOf(w) !== -1; });
      }).slice(0, 8);
      if (hits.length) {
        hits.forEach(function (s, i) {
          var a = document.createElement('a');
          a.href = s.u;
          a.textContent = s.t;
          var small = document.createElement('small');
          small.textContent = s.p;
          a.appendChild(small);
          if (i === 0) a.classList.add('hl');
          a.addEventListener('click', function () { results.classList.remove('open'); search.value = ''; closeMenu(); });
          results.appendChild(a);
        });
      } else {
        var p = document.createElement('p');
        p.textContent = 'Nothing found. Try another word.';
        results.appendChild(p);
      }
      results.classList.add('open');
    };
    search.addEventListener('input', runSearch);
    search.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') { results.classList.remove('open'); search.blur(); }
      if (e.key === 'Enter') {
        var first = results.querySelector('a');
        if (first) { e.preventDefault(); first.click(); }
      }
    });
    document.addEventListener('click', function (e) {
      if (!e.target.closest('.search-box')) results.classList.remove('open');
    });
  }

  /* ---------- Maths ---------- */
  window.QW = window.QW || {};
  window.QW.renderMath = function (el) {
    if (window.renderMathInElement) {
      window.renderMathInElement(el || document.body, {
        delimiters: [
          { left: '\\[', right: '\\]', display: true },
          { left: '\\(', right: '\\)', display: false }
        ],
        throwOnError: false
      });
    }
  };
  window.QW.renderMath(main || document.body);
})();
