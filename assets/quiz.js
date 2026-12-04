/* ==========================================================
   Quantum Wiki — quizzes
   Turns plain HTML into click-to-answer quizzes.

   Multiple choice (data-answer is the letter of the right option):

   <div class="quiz" data-title="Check yourself">
     <div class="quiz-q" data-answer="B">
       <p>Question text, maths allowed: \( \langle\psi|\psi\rangle \)</p>
       <ol>
         <li>Option A</li>
         <li>Option B</li>
         <li>Option C</li>
       </ol>
       <div class="why">Why B is right (shown after answering).</div>
     </div>
     ...more .quiz-q blocks...
   </div>

   Number answer (data-type="number"; data-tol = allowed error):

     <div class="quiz-q" data-type="number" data-answer="0.75" data-tol="0.01">
       <p>Question text</p>
       <div class="why">Worked answer.</div>
     </div>

   Works with KaTeX: the maths is typeset first, and this script
   moves the typeset nodes into buttons without re-reading text.
   ========================================================== */
(function () {
  'use strict';
  var LETTERS = 'ABCDEFGH';

  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }

  function setupQuiz(quiz) {
    if (quiz.getAttribute('data-ready')) return;
    quiz.setAttribute('data-ready', '1');
    var qs = Array.prototype.slice.call(quiz.querySelectorAll('.quiz-q'));
    if (!qs.length) return;

    var head = el('div', 'quiz-head');
    var title = el('div', 'quiz-title', quiz.getAttribute('data-title') || 'Quick quiz');
    var score = el('div', 'quiz-score');
    score.setAttribute('aria-live', 'polite');
    head.appendChild(title);
    head.appendChild(score);
    quiz.insertBefore(head, quiz.firstChild);

    var state = { answered: 0, right: 0, total: qs.length };
    function paintScore() {
      score.textContent = state.answered
        ? state.right + ' / ' + state.answered + ' right' + (state.answered === state.total ? ' · done' : '')
        : state.total + (state.total === 1 ? ' question' : ' questions');
    }

    qs.forEach(function (q, qi) {
      var num = el('span', 'quiz-num', String(qi + 1));
      var stem = q.querySelector('p');
      if (stem) stem.insertBefore(num, stem.firstChild);
      var why = q.querySelector('.why');
      if (why) why.hidden = true;
      var feedback = el('div', 'quiz-feedback');
      feedback.setAttribute('aria-live', 'polite');
      if (why) q.insertBefore(feedback, why); else q.appendChild(feedback);

      function finish(correct, rightText) {
        state.answered += 1;
        if (correct) state.right += 1;
        q.classList.add(correct ? 'is-right' : 'is-wrong');
        feedback.textContent = correct ? '✓ Correct.' : '✗ Not quite.' + (rightText ? ' The answer is ' + rightText + '.' : '');
        feedback.className = 'quiz-feedback ' + (correct ? 'ok' : 'no');
        if (why) why.hidden = false;
        paintScore();
        if (state.answered === state.total) retry.hidden = false;
      }

      if (q.getAttribute('data-type') === 'number') {
        var answer = parseFloat(q.getAttribute('data-answer'));
        var tol = parseFloat(q.getAttribute('data-tol') || '0.01');
        var row = el('form', 'quiz-num-row');
        var input = el('input');
        input.type = 'text';
        input.inputMode = 'decimal';
        input.setAttribute('aria-label', 'Your answer');
        input.placeholder = 'Your answer';
        var go = el('button', 'quiz-check', 'Check');
        go.type = 'submit';
        row.appendChild(input);
        row.appendChild(go);
        q.insertBefore(row, feedback);
        row.addEventListener('submit', function (e) {
          e.preventDefault();
          if (q.classList.contains('is-right') || q.classList.contains('is-wrong')) return;
          var raw = input.value.trim().replace(',', '.');
          var v = parseFrac(raw);
          if (raw === '' || isNaN(v)) { feedback.textContent = 'Type a number (for example 0.25 or 1/4).'; feedback.className = 'quiz-feedback'; return; }
          input.disabled = true; go.disabled = true;
          finish(Math.abs(v - answer) <= tol, String(q.getAttribute('data-answer-text') || answer));
        });
        return;
      }

      var list = q.querySelector('ol, ul');
      if (!list) return;
      var opts = Array.prototype.slice.call(list.children);
      var right = (q.getAttribute('data-answer') || 'A').trim().toUpperCase();
      var rightIdx = LETTERS.indexOf(right);
      var box = el('div', 'quiz-options');
      box.setAttribute('role', 'group');
      opts.forEach(function (li, i) {
        var b = el('button', 'quiz-opt');
        b.type = 'button';
        var letter = el('span', 'quiz-letter', LETTERS[i]);
        var body = el('span', 'quiz-text');
        while (li.firstChild) body.appendChild(li.firstChild);
        b.appendChild(letter);
        b.appendChild(body);
        b.addEventListener('click', function () {
          if (q.classList.contains('is-right') || q.classList.contains('is-wrong')) return;
          var buttons = box.querySelectorAll('.quiz-opt');
          buttons.forEach(function (x, j) {
            x.disabled = true;
            if (j === rightIdx) x.classList.add('right');
          });
          if (i !== rightIdx) b.classList.add('wrong');
          b.setAttribute('aria-pressed', 'true');
          finish(i === rightIdx, LETTERS[rightIdx]);
        });
        box.appendChild(b);
      });
      list.parentNode.replaceChild(box, list);
    });

    var retry = el('button', 'quiz-retry', 'Try again');
    retry.type = 'button';
    retry.hidden = true;
    retry.addEventListener('click', function () {
      state.answered = 0; state.right = 0;
      qs.forEach(function (q) {
        q.classList.remove('is-right', 'is-wrong');
        var why = q.querySelector('.why');
        if (why) why.hidden = true;
        var fb = q.querySelector('.quiz-feedback');
        if (fb) { fb.textContent = ''; fb.className = 'quiz-feedback'; }
        q.querySelectorAll('.quiz-opt').forEach(function (b) {
          b.disabled = false; b.classList.remove('right', 'wrong'); b.removeAttribute('aria-pressed');
        });
        var input = q.querySelector('.quiz-num-row input');
        if (input) { input.disabled = false; input.value = ''; }
        var go = q.querySelector('.quiz-num-row button');
        if (go) go.disabled = false;
      });
      retry.hidden = true;
      paintScore();
      quiz.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
    quiz.appendChild(retry);
    paintScore();
  }

  function parseFrac(s) {
    var m = /^(-?\d+(?:\.\d+)?)\s*\/\s*(-?\d+(?:\.\d+)?)$/.exec(s);
    if (m) return parseFloat(m[1]) / parseFloat(m[2]);
    if (!/^-?(\d+\.?\d*|\.\d+)(e-?\d+)?$/i.test(s)) return NaN;
    return parseFloat(s);
  }

  function init() {
    document.querySelectorAll('.quiz').forEach(setupQuiz);
  }
  window.QW = window.QW || {};
  window.QW.setupQuiz = setupQuiz;
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
