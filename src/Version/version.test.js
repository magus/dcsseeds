import { expect, test } from 'bun:test';

const Version = require('src/Version');

test('exists', () => {
  expect(Version).toBeDefined();
});

test('get_version_key', () => {
  expect(Version.get_version_key('0.35.0')).toBe(Version.v35);
  expect(Version.get_version_key('0.35.0-25-gf3b751b8a6')).toBe(Version.v35);
});

test('compare', () => {
  expect(Version.compare('0.33.1', '0.29.1')).toBe(1);
  expect(Version.compare('0.29.1', '0.33.1')).toBe(-1);
  expect(Version.compare('0.33.1', '0.33.1')).toBe(0);
});
