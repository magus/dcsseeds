import { expect, test } from 'bun:test';

import { SerialQueue } from '../SerialQueue';

const sleep_ms = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

test('runs one at a time in the order they were added', async () => {
  const queue = new SerialQueue();
  const log = [];

  async function task(name, ms) {
    log.push(`start ${name}`);
    await sleep_ms(ms);
    log.push(`end ${name}`);
    return name;
  }

  const result = await Promise.all([queue.run(() => task('a', 10)), queue.run(() => task('b', 1))]);

  expect(result).toEqual(['a', 'b']);
  expect(log).toEqual(['start a', 'end a', 'start b', 'end b']);
});

test('an error is only for its caller, the queue keeps going', async () => {
  const queue = new SerialQueue();

  const failed = queue.run(async () => {
    throw new Error('failed');
  });

  const next = queue.run(async () => 'next');

  await expect(failed).rejects.toThrow('failed');
  expect(await next).toBe('next');
});
