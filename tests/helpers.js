const fs = require('fs');
const path = require('path');

const WWW = path.join(__dirname, '..', 'www');
const APP_URL = '/';

// Load the real question bank, so tests always match what players see.
function loadSections() {
  const src = fs.readFileSync(path.join(WWW, 'questions.js'), 'utf8');
  const window = {};
  new Function('window', src)(window);
  return window.SCAM_OR_SAFE_SECTIONS;
}

const SECTIONS = loadSections();
// Most game tests play the first section (Students); the rules are the same in all three.
const QUESTIONS = SECTIONS[0].questions;

// Opens the app with a fake clock so timers only move when a test says so.
async function openApp(page, { shuffle = false } = {}) {
  // With Math.random() stuck just below 1 the game's shuffle keeps the file order, so tests know what comes next.
  if (!shuffle) await page.addInitScript(() => { Math.random = () => 0.999999; });
  const t0 = new Date('2026-01-01T00:00:00Z');
  await page.clock.install({ time: t0 });
  await page.goto(APP_URL);
  // Skip pop-in/confetti animations so clicks don't wait on them (slow in WebKit on Windows).
  await page.addStyleTag({ content: '*, *::before, *::after { animation: none !important; transition: none !important; }' });
  // An installed clock still ticks in real time; pause it so nothing moves until runFor().
  await page.clock.pauseAt(new Date(t0.getTime() + 60_000));
}

async function openSection(page, id = SECTIONS[0].id) {
  await page.locator(`.section-card[data-section="${id}"]`).click();
  await page.locator('.section-screen').waitFor();
}

async function startGame(page, minutes = 5, sectionId = SECTIONS[0].id) {
  await openSection(page, sectionId);
  await page.getByRole('button', { name: `${minutes} minutes` }).click();
  await page.locator('.screen.playing').waitFor();
}

async function answer(page, isScam) {
  await page.locator(isScam ? '#answer-scam' : '#answer-safe').click();
}

// Answers questions 0..count-1 (correctly, unless wrongAt includes the index) and continues past each.
// Clicks run inside the page: simulated taps cost ~0.5s each in WebKit on Windows, too slow for 100 questions.
async function playThrough(page, count, { wrongAt = [], questions = QUESTIONS } = {}) {
  const answers = questions.slice(0, count).map((q, i) => (wrongAt.includes(i) ? !q.isScam : q.isScam));
  await page.evaluate((answers) => {
    for (const isScam of answers) {
      document.getElementById(isScam ? 'answer-scam' : 'answer-safe').click();
      document.getElementById('continue-btn').click();
    }
  }, answers);
}

async function currentQuestionIndex(page) {
  const text = await page.locator('.q-count').innerText();
  return parseInt(text.match(/Q(\d+)/)[1], 10) - 1;
}

module.exports = { APP_URL, SECTIONS, QUESTIONS, openApp, openSection, startGame, answer, playThrough, currentQuestionIndex };
