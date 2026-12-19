// Checks the question bank itself. Runs once (no browser needed).
const fs = require('fs');
const path = require('path');
const { test, expect } = require('@playwright/test');
const { SECTIONS } = require('./helpers');

test('there are three sections: Students, Professionals and Gamers', () => {
  expect(SECTIONS.map(s => s.name)).toEqual(['Students', 'Professionals', 'Gamers']);
});

for (const section of SECTIONS) {
  test.describe(section.name, () => {
    const { questions } = section;

    test('has 100 well-formed questions', () => {
      expect(questions.length).toBe(100);
      for (const [i, q] of questions.entries()) {
        expect(typeof q.text, `Q${i + 1} text`).toBe('string');
        expect(q.text.trim().length, `Q${i + 1} text`).toBeGreaterThan(15);
        expect(typeof q.isScam, `Q${i + 1} isScam`).toBe('boolean');
        expect(typeof q.tip, `Q${i + 1} tip`).toBe('string');
        expect(q.tip.trim().length, `Q${i + 1} tip`).toBeGreaterThan(10);
      }
    });

    test('has a picture', () => {
      const svg = fs.readFileSync(path.join(__dirname, '..', 'www', section.image), 'utf8');
      expect(svg).toContain('<svg');
    });

    test('has about as many scams as safe answers, with no long runs of either', () => {
      const ratio = questions.filter(q => q.isScam).length / questions.length;
      expect(ratio).toBeGreaterThan(0.4);
      expect(ratio).toBeLessThan(0.6);
      let run = 0;
      questions.forEach((q, i) => {
        run = i > 0 && q.isScam === questions[i - 1].isScam ? run + 1 : 1;
        expect(run, `same answer too many times in a row at Q${i + 1}`).toBeLessThanOrEqual(3);
      });
    });
  });
}

test('no scenario appears twice, in the same section or in another one', () => {
  const seen = new Map();
  const dupes = [];
  for (const s of SECTIONS) {
    s.questions.forEach((q, i) => {
      const key = q.text.trim().toLowerCase();
      const where = `${s.name} Q${i + 1}`;
      if (seen.has(key)) dupes.push(`${seen.get(key)} and ${where}`);
      else seen.set(key, where);
    });
  }
  expect(dupes).toEqual([]);
});
