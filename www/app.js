(() => {
  'use strict';

  const CONFIG = { timerSeconds: 420, hardcoreMode: false, showTips: true };

  const TIME_OPTIONS = [
    { minutes: 5, seconds: 300 },
    { minutes: 9, seconds: 540 },
    { minutes: 13, seconds: 780 },
    { minutes: 17, seconds: 1020 }
  ];

  const FEEDBACK_SECONDS = 15;

  // Students, Professionals and Gamers, 100 questions each (see questions.js).
  const SECTIONS = window.SCAM_OR_SAFE_SECTIONS;

  const CONFETTI = [
    { top: '14%', left: '18%', size: 14, dark: false, dur: 1.1, delay: .05 },
    { top: '10%', left: '38%', size: 10, dark: true, dur: 1.3, delay: .2 },
    { top: '16%', left: '58%', size: 12, dark: false, dur: 1.0, delay: .1 },
    { top: '8%', left: '76%', size: 9, dark: true, dur: 1.4, delay: .3 },
    { top: '18%', left: '88%', size: 13, dark: false, dur: 1.15, delay: .15 },
    { top: '6%', left: '8%', size: 11, dark: true, dur: 1.25, delay: .25 }
  ];

  const app = document.getElementById('app');

  const state = {
    screen: 'intro', // intro -> section -> playing -> result -> review
    section: null,
    questions: [], // this game's questions: the section's, in a new random order
    qIndex: 0,
    score: 0,
    timerSeconds: CONFIG.timerSeconds,
    timeLeft: CONFIG.timerSeconds,
    feedback: null,
    locked: false,
    results: []
  };

  const questions = () => state.questions;

  // Returns a shuffled copy (Fisher-Yates), so short games don't always show the same questions.
  function shuffled(list) {
    const a = list.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  let timerId = null;
  let feedbackTimerId = null;

  // Store rating prompt. Asked at most once per app launch, only after a run where the player
  // answered at least 5 questions and got 70% or more right. Nothing is saved on the device
  // (see the privacy policy); Apple and Google decide whether the dialog actually appears and
  // cap how often a player sees it. Does nothing in a normal web browser.
  const REVIEW_MIN_ANSWERED = 5;
  const REVIEW_MIN_ACCURACY = 0.7;
  const REVIEW_DELAY_MS = 1500;
  let reviewAskedThisLaunch = false;

  function maybeAskForReview() {
    if (reviewAskedThisLaunch) return;
    const answered = state.results.length;
    const correct = state.results.filter((r) => r.correct).length;
    if (answered < REVIEW_MIN_ANSWERED || correct / answered < REVIEW_MIN_ACCURACY) return;
    const cap = window.Capacitor;
    if (!cap || typeof cap.nativePromise !== 'function') return;
    if (typeof cap.getPlatform === 'function' && cap.getPlatform() === 'web') return;
    reviewAskedThisLaunch = true;
    // Short pause so the player sees their score before the system dialog covers it.
    setTimeout(() => {
      try {
        Promise.resolve(cap.nativePromise('InAppReview', 'requestReview', {})).catch(() => {});
      } catch (e) { /* plugin missing: never block the game */ }
    }, REVIEW_DELAY_MS);
  }

  function quitToIntro() {
    clearInterval(timerId);
    clearTimeout(feedbackTimerId);
    state.screen = 'intro';
    render();
  }

  // Android Back button/gesture: MainActivity calls this and closes the app only if it returns
  // false. Returning true means the game handled Back itself (asked, or stepped back a screen).
  window.scamOrSafeBack = function () {
    if (state.screen === 'playing') {
      if (window.confirm('Leave this game? Your score so far will be lost.')) quitToIntro();
      return true;
    }
    if (state.screen === 'review') {
      state.screen = 'result';
      render();
      return true;
    }
    if (state.screen === 'result' || state.screen === 'section') {
      state.screen = 'intro';
      render();
      return true;
    }
    return false;
  };

  function openSection(id) {
    state.section = SECTIONS.find((s) => s.id === id);
    state.screen = 'section';
    render();
  }

  function start(seconds) {
    clearInterval(timerId);
    clearTimeout(feedbackTimerId);
    Object.assign(state, {
      screen: 'playing', questions: shuffled(state.section.questions), qIndex: 0, score: 0,
      timerSeconds: seconds, timeLeft: seconds, feedback: null, locked: false, results: [],
      reviewChecked: false
    });
    timerId = setInterval(() => {
      if (state.locked) return;
      if (state.timeLeft <= 1) {
        clearInterval(timerId);
        state.timeLeft = 0;
        state.screen = 'result';
      } else {
        state.timeLeft -= 1;
      }
      render();
    }, 1000);
    render();
  }

  function answer(guessScam) {
    if (state.locked || state.screen !== 'playing') return;
    const q = questions()[state.qIndex];
    const correct = q.isScam === guessScam;
    state.locked = true;
    state.feedback = correct ? 'correct' : 'wrong';
    if (correct) state.score += 1;
    state.results.push({ guessScam, correct });
    render();
    clearTimeout(feedbackTimerId);
    feedbackTimerId = setTimeout(continueNext, FEEDBACK_SECONDS * 1000);
  }

  function continueNext() {
    if (!state.locked) return;
    clearTimeout(feedbackTimerId);
    if (state.feedback === 'wrong' && CONFIG.hardcoreMode) {
      clearInterval(timerId);
      state.screen = 'result';
      render();
      return;
    }
    const nextIndex = state.qIndex + 1;
    if (nextIndex >= questions().length) {
      clearInterval(timerId);
      state.screen = 'result';
    } else {
      state.qIndex = nextIndex;
      state.feedback = null;
      state.locked = false;
    }
    render();
  }

  function svgIcon(name) {
    switch (name) {
      case 'shield':
        return '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" style="flex:none;margin-top:2px"><path d="M12 2l8 4v6c0 5-3.5 8-8 10-4.5-2-8-5-8-10V6l8-4z" stroke="var(--color-accent)" stroke-width="1.8" stroke-linejoin="round"></path></svg>';
      case 'bars':
        return '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" style="flex:none;margin-top:2px"><rect x="4" y="10" width="16" height="11" stroke="var(--color-accent)" stroke-width="1.8"></rect><path d="M8 10V7a4 4 0 018 0v3" stroke="var(--color-accent)" stroke-width="1.8"></path></svg>';
      case 'clock':
        return '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" style="flex:none;margin-top:2px"><circle cx="12" cy="12" r="9" stroke="var(--color-accent)" stroke-width="1.8"></circle><path d="M12 7v5l4 2" stroke="var(--color-accent)" stroke-width="1.8" stroke-linecap="round"></path></svg>';
      case 'arrow':
        return '<svg width="16" height="16" viewBox="0 0 24 24" fill="none"><path d="M5 12h14M13 6l6 6-6 6" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"></path></svg>';
      case 'happy':
        return '<svg width="46" height="46" viewBox="0 0 24 24" fill="none" class="pop-icon"><circle cx="12" cy="12" r="9" stroke="var(--color-bg)" stroke-width="1.8"></circle><circle cx="8.5" cy="10" r="1.1" fill="var(--color-bg)"></circle><circle cx="15.5" cy="10" r="1.1" fill="var(--color-bg)"></circle><path d="M8 14.5c1 1.5 2.5 2.3 4 2.3s3-.8 4-2.3" stroke="var(--color-bg)" stroke-width="1.6" stroke-linecap="round"></path></svg>';
      case 'sad':
        return '<svg width="46" height="46" viewBox="0 0 24 24" fill="none" class="pop-icon"><circle cx="12" cy="12" r="9" stroke="var(--color-bg)" stroke-width="1.8"></circle><circle cx="8.5" cy="10" r="1.1" fill="var(--color-bg)"></circle><circle cx="15.5" cy="10" r="1.1" fill="var(--color-bg)"></circle><path d="M8 16.3c1-1.5 2.5-2.3 4-2.3s3 .8 4 2.3" stroke="var(--color-bg)" stroke-width="1.6" stroke-linecap="round"></path></svg>';
      default:
        return '';
    }
  }

  function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }

  function renderIntro() {
    const total = SECTIONS.reduce((n, s) => n + s.questions.length, 0);
    return `
      <div class="screen intro">
        <div class="intro-body">
          <div class="eyebrow">Cybersecurity training game</div>
          <h1>Scam or Safe?</h1>
          <p class="lede">${total} real-life moments in ${SECTIONS.length} sections. Read each one and decide fast: is it safe, or a scam?</p>
          <div class="section-label">Choose your section</div>
          <div class="section-cards">
            ${SECTIONS.map(s => `
              <button class="section-card" data-section="${s.id}">
                <img class="section-img" src="${s.image}" alt="" width="640" height="300">
                <span class="section-card-text">
                  <span class="section-name">${escapeHtml(s.name)}</span>
                  <span class="section-blurb">${escapeHtml(s.blurb)}</span>
                  <span class="section-count">${s.questions.length} questions</span>
                </span>
              </button>`).join('')}
          </div>
        </div>
      </div>`;
  }

  function renderSection() {
    const s = state.section;
    return `
      <div class="screen intro section-screen">
        <button class="btn btn-secondary section-back" id="section-back-btn">All sections</button>
        <img class="section-img section-hero" src="${s.image}" alt="" width="640" height="300">
        <h1 class="section-name">${escapeHtml(s.name)}</h1>
        <p class="lede">${s.questions.length} questions. ${escapeHtml(s.blurb)}</p>
        <div class="difficulty-section">
          <div class="difficulty-label">Choose your time limit</div>
          <div class="difficulty-options">
            ${TIME_OPTIONS.map(t => `
              <button class="btn btn-secondary btn-block difficulty-btn" data-seconds="${t.seconds}">
                <span class="difficulty-name">${t.minutes} minutes</span>
              </button>`).join('')}
          </div>
        </div>
        <div class="rules">
          <div class="rule">${svgIcon('shield')}<div class="rule-text"><strong>Get it right</strong> — a happy-face celebration, then move on when you're ready.</div></div>
          <div class="rule">${svgIcon('bars')}<div class="rule-text"><strong>Get it wrong</strong> — a sad face and a quick tip on what to watch for.</div></div>
          <div class="rule">${svgIcon('clock')}<div class="rule-text"><strong>Take your time with tips</strong> — the clock stops while you read them.</div></div>
        </div>
      </div>`;
  }

  function renderPlaying() {
    const q = questions()[state.qIndex];
    const mm = Math.floor(state.timeLeft / 60);
    const ss = String(state.timeLeft % 60).padStart(2, '0');
    const timeColor = state.timeLeft <= 30 ? 'var(--color-accent)' : 'var(--color-text)';

    const cells = questions().map((_, i) => {
      let cls = 'progress-cell';
      if (i < state.results.length) cls += state.results[i].correct ? ' correct' : ' wrong';
      return `<div class="${cls}"></div>`;
    }).join('');

    let overlay = '';
    if (state.feedback === 'wrong') {
      overlay = `
        <div class="overlay overlay-wrong">
          <div class="overlay-content">
            ${svgIcon('sad')}
            <div class="overlay-title">NOT QUITE</div>
            ${CONFIG.showTips ? `<div class="overlay-tip">${escapeHtml(q.tip)}</div>` : ''}
            <button class="btn btn-block overlay-continue-btn" id="continue-btn">Continue ${svgIcon('arrow')}</button>
            <div class="overlay-auto-hint">Continues automatically in ${FEEDBACK_SECONDS}s</div>
          </div>
        </div>`;
    } else if (state.feedback === 'correct') {
      const confetti = CONFETTI.map(c =>
        `<div class="confetti" style="top:${c.top};left:${c.left};width:${c.size}px;height:${c.size}px;background:${c.dark ? 'var(--color-neutral-900)' : 'var(--color-bg)'};animation-duration:${c.dur}s;animation-delay:${c.delay}s"></div>`
      ).join('');
      overlay = `
        <div class="overlay overlay-correct">
          ${confetti}
          <div class="overlay-content">
            ${svgIcon('happy')}
            <div class="overlay-title">CORRECT</div>
            ${CONFIG.showTips ? `<div class="overlay-tip">${escapeHtml(q.tip)}</div>` : ''}
            <button class="btn btn-block overlay-continue-btn" id="continue-btn">Continue ${svgIcon('arrow')}</button>
            <div class="overlay-auto-hint">Continues automatically in ${FEEDBACK_SECONDS}s</div>
          </div>
        </div>`;
    }

    return `
      <div class="screen playing">
        <div class="play-header">
          <div class="q-count">Q${state.qIndex + 1} / ${questions().length}</div>
          <div class="timer" style="color:${timeColor}">${mm}:${ss}</div>
        </div>
        <div class="progress" style="grid-template-columns:repeat(${questions().length},1fr)">${cells}</div>

        <div class="card elev-sm scenario-card">
          <div class="card-kicker">${escapeHtml(state.section.name)}</div>
          <p class="scenario-text">${escapeHtml(q.text)}</p>
        </div>

        <div class="answers">
          <button class="btn btn-secondary btn-block" id="answer-safe" ${state.locked ? 'disabled' : ''}>
            Safe ${svgIcon('arrow')}
          </button>
          <button class="btn btn-secondary btn-block" id="answer-scam" ${state.locked ? 'disabled' : ''}>
            It's a scam ${svgIcon('arrow')}
          </button>
        </div>

        ${overlay}
      </div>`;
  }

  function renderResult() {
    const finalScore = state.score;
    let tierLabel = 'Watch out';
    let resultCopy = "Scammers count on quick, distracted taps. Slow down next time and you'll spot them.";
    const total = questions().length;
    if (finalScore >= Math.round(total * 0.9)) { tierLabel = 'Cyber sentinel'; resultCopy = 'Sharp eyes. You caught almost every trick in the book.'; }
    else if (finalScore >= Math.round(total * 0.7)) { tierLabel = 'Sharp eye'; resultCopy = 'Solid instincts — a few tricks still slipped past.'; }
    else if (finalScore >= Math.round(total * 0.4)) { tierLabel = 'Getting there'; resultCopy = 'Good start. Review the tips and run it again.'; }

    const resultKicker = state.timeLeft === 0 ? "Time's up" : 'Run complete';

    return `
      <div class="screen result">
        <img class="section-img result-img" src="${state.section.image}" alt="" width="640" height="300">
        <div class="result-section">${escapeHtml(state.section.name)}</div>
        <div class="result-kicker">${resultKicker}</div>
        <div class="result-score">${finalScore}<span class="of">/${total}</span></div>
        <div class="tag tag-accent result-tier">${tierLabel}</div>
        <p class="result-copy">${resultCopy}</p>
        <hr class="hr" style="margin:10px 0">
        <button class="btn btn-primary btn-block" style="min-height:54px;font-size:15px;justify-content:center" id="again-btn">Play again</button>
        <button class="btn btn-secondary btn-block" style="justify-content:center;margin-top:10px" id="review-btn">Review answers</button>
      </div>`;
  }

  function renderReview() {
    const rows = questions().map((q, i) => {
      const r = state.results[i];
      if (!r) {
        return `
          <div class="review-item review-unreached">
            <div class="review-q">${i + 1}. ${escapeHtml(q.text)}</div>
            <div class="review-meta">Not reached — ran out of time</div>
          </div>`;
      }
      const userLabel = r.guessScam ? "It's a scam" : 'Safe';
      const correctLabel = q.isScam ? "It's a scam" : 'Safe';
      return `
        <div class="review-item ${r.correct ? 'review-correct' : 'review-wrong'}">
          <div class="review-q">${i + 1}. ${escapeHtml(q.text)}</div>
          <div class="review-meta">
            <span class="review-badge">${r.correct ? 'Correct' : 'Missed'}</span>
            You answered <strong>${userLabel}</strong> — correct answer was <strong>${correctLabel}</strong>
          </div>
          <div class="review-tip">${escapeHtml(q.tip)}</div>
        </div>`;
    }).join('');

    return `
      <div class="screen review">
        <div class="review-header">
          <div class="review-title">Review: ${escapeHtml(state.section.name)}</div>
          <button class="btn btn-secondary" id="review-back-btn">Back</button>
        </div>
        <div class="review-list">${rows}</div>
      </div>`;
  }

  function render() {
    let html;
    if (state.screen === 'intro') html = renderIntro();
    else if (state.screen === 'section') html = renderSection();
    else if (state.screen === 'playing') html = renderPlaying();
    else if (state.screen === 'review') html = renderReview();
    else html = renderResult();

    app.innerHTML = html;

    // First time this run's results appear (not when coming back from Review).
    if (state.screen === 'result' && state.reviewChecked === false) {
      state.reviewChecked = true;
      maybeAskForReview();
    }

    document.querySelectorAll('.section-card').forEach((btn) => {
      btn.addEventListener('click', () => openSection(btn.dataset.section));
    });

    const sectionBackBtn = document.getElementById('section-back-btn');
    if (sectionBackBtn) sectionBackBtn.addEventListener('click', quitToIntro);

    document.querySelectorAll('.difficulty-btn').forEach((btn) => {
      btn.addEventListener('click', () => start(parseInt(btn.dataset.seconds, 10)));
    });

    const safeBtn = document.getElementById('answer-safe');
    if (safeBtn) safeBtn.addEventListener('click', () => answer(false));

    const scamBtn = document.getElementById('answer-scam');
    if (scamBtn) scamBtn.addEventListener('click', () => answer(true));

    const continueBtn = document.getElementById('continue-btn');
    if (continueBtn) continueBtn.addEventListener('click', continueNext);

    const againBtn = document.getElementById('again-btn');
    if (againBtn) againBtn.addEventListener('click', () => { state.screen = 'intro'; render(); });

    const reviewBtn = document.getElementById('review-btn');
    if (reviewBtn) reviewBtn.addEventListener('click', () => { state.screen = 'review'; render(); });

    const reviewBackBtn = document.getElementById('review-back-btn');
    if (reviewBackBtn) reviewBackBtn.addEventListener('click', () => { state.screen = 'result'; render(); });
  }

  render();
})();
