// Real random order: every game mixes the section's questions, and the review matches what was played.
const { test, expect } = require('@playwright/test');
const { SECTIONS, openApp, startGame } = require('./helpers');

// Plays all 100 questions, always answering Safe, and returns the questions in the order shown.
const playAll = (page) => page.evaluate(() => {
  const seen = [];
  for (let i = 0; i < 100; i++) {
    seen.push(document.querySelector('.scenario-text').textContent);
    document.getElementById('answer-safe').click();
    document.getElementById('continue-btn').click();
  }
  return seen;
});

test('each game has a new order, uses all 100 questions once, and scores and reviews them correctly', async ({ page }) => {
  await openApp(page, { shuffle: true });
  const { id, questions } = SECTIONS[1];
  const byText = new Map(questions.map(q => [q.text, q]));
  const safeCount = questions.filter(q => !q.isScam).length;

  await startGame(page, 17, id);
  const first = await playAll(page);
  expect([...first].sort()).toEqual(questions.map(q => q.text).sort());
  await expect(page.locator('.result-score')).toHaveText(`${safeCount}/100`);

  await page.locator('#review-btn').click();
  const rows = await page.locator('.review-item').evaluateAll(els => els.map(el => ({
    text: el.querySelector('.review-q').textContent.replace(/^\d+\. /, ''),
    correct: el.classList.contains('review-correct'),
    tip: el.querySelector('.review-tip').textContent
  })));
  expect(rows).toEqual(first.map(text => ({ text, correct: !byText.get(text).isScam, tip: byText.get(text).tip })));

  await page.locator('#review-back-btn').click();
  await page.locator('#again-btn').click();
  await startGame(page, 17, id);
  const second = await playAll(page);
  expect(second).not.toEqual(first);
});
