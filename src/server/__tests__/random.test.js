import { expect, test } from 'bun:test';

import * as client_random from 'src/utils/random';
import * as server_random from '../random';

const ROLLS = 100_000;

test.each([
  ['server', server_random],
  ['client', client_random],
])('%s random is fair', (_name, { randomInt, randomElement }) => {
  const expect_fair = (options, roll) => {
    const count = new Map(options.map((option) => [option, 0]));
    for (let i = 0; i < ROLLS; i++) {
      const option = roll();
      expect(count.has(option)).toBe(true);
      count.set(option, count.get(option) + 1);
    }

    // 15% is more than 9 standard deviations, it will not fail by chance
    const fair = ROLLS / options.length;
    for (const [, times] of count) {
      expect(Math.abs(times - fair) / fair).toBeLessThan(0.15);
    }
  };

  // seed digits, 9 is as likely as the others
  expect_fair([0, 1, 2, 3, 4, 5, 6, 7, 8, 9], () => randomInt());
  expect_fair([5, 6, 7], () => randomInt(7, 5));

  // the last element is as likely as the others
  const list = Array.from({ length: 27 }, (_, i) => `option-${i}`);
  expect_fair(list, () => randomElement(list));
  expect(randomElement(['only'])).toBe('only');
});
