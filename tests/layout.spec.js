// Phone-screen layout checks: nothing spills sideways, key buttons are reachable.
const { test, expect } = require('@playwright/test');
const { SECTIONS, openApp, openSection, startGame, answer, playThrough } = require('./helpers');

async function expectNoHorizontalScroll(page) {
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow, 'page is wider than the screen').toBeLessThanOrEqual(1);
}

async function expectInViewport(page, selector) {
  const box = await page.locator(selector).boundingBox();
  const vp = page.viewportSize();
  expect(box, `${selector} not rendered`).not.toBeNull();
  expect(box.x).toBeGreaterThanOrEqual(0);
  expect(box.x + box.width).toBeLessThanOrEqual(vp.width + 1);
  expect(box.y + box.height, `${selector} is below the fold`).toBeLessThanOrEqual(vp.height + 1);
}

test.beforeEach(async ({ page }) => {
  await openApp(page);
});

test('intro fits the screen width', async ({ page }) => {
  await expectNoHorizontalScroll(page);
  await page.screenshot({ path: test.info().outputPath('intro.png'), fullPage: true });
});

test('on an iPad, all three sections are visible without scrolling', async ({ page }) => {
  await page.setViewportSize({ width: 1024, height: 1366 });
  await expectNoHorizontalScroll(page);
  for (const s of SECTIONS) await expectInViewport(page, `[data-section="${s.id}"]`);
  await openSection(page);
  await expectNoHorizontalScroll(page);
  await expectInViewport(page, '.difficulty-btn >> nth=3');
});

for (const { id, name, questions } of SECTIONS) {
  const longest = (key) => questions.reduce((a, q, i) => (q[key].length > questions[a][key].length ? i : a), 0);

  test(`${name}: section page fits the screen width and shows every time limit without scrolling`, async ({ page }) => {
    await openSection(page, id);
    await expectNoHorizontalScroll(page);
    await expectInViewport(page, '.difficulty-btn >> nth=3');
    await page.screenshot({ path: test.info().outputPath(`${id}-section.png`) });
  });

  test(`${name}: answer buttons are visible without scrolling, even on the longest question`, async ({ page }) => {
    const i = longest('text');
    await startGame(page, 17, id);
    await playThrough(page, i, { questions });
    await expect(page.locator('.scenario-text')).toHaveText(questions[i].text);
    await expectNoHorizontalScroll(page);
    await expectInViewport(page, '#answer-safe');
    await expectInViewport(page, '#answer-scam');
    await page.screenshot({ path: test.info().outputPath(`${id}-longest-question.png`) });
  });

  test(`${name}: feedback Continue button is reachable, even with the longest tip`, async ({ page }) => {
    const i = longest('tip');
    await startGame(page, 17, id);
    await playThrough(page, i, { questions });
    await answer(page, !questions[i].isScam);
    await expectInViewport(page, '#continue-btn');
    await page.screenshot({ path: test.info().outputPath(`${id}-longest-tip.png`) });
  });
}

test('result and review screens fit the screen width', async ({ page }) => {
  await startGame(page);
  await page.clock.runFor(301_000);
  await expectNoHorizontalScroll(page);
  await expectInViewport(page, '#again-btn');
  await page.screenshot({ path: test.info().outputPath('result.png') });
  await page.locator('#review-btn').click();
  await expectNoHorizontalScroll(page);
});
