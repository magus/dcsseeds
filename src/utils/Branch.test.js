import { expect, test } from 'bun:test';

import Branch from 'src/utils/Branch';

test.each([
  ['Gulch', Branch.Gulch],
  ['a gutter gulch', Branch.Gulch],
  ['Necropol', Branch.Necropolis],
  ['the Necropolis', Branch.Necropolis],
  ['D', Branch.Dungeon],
  ['Arena?', Branch.Arena],
  ['an ice cave', Branch.IceCave],
  // used to match the `d` alias for Dungeon
  ['decaying netherworld of Tartarus', Branch.Tartarus],
])('parseBranch %s', (input, branch) => {
  expect(Branch.parseBranch(input)).toEqual({ branch, unknown_branch: undefined });
});

test.each([
  ['Foundry', 'Foundry'],
  ['the Drowned City', 'Drowned City'],
  ['Lairs', 'Lairs'],
  ['constructor', 'constructor'],
])('parseBranch unknown %s', (input, unknown_branch) => {
  expect(Branch.parseBranch(input)).toEqual({ branch: undefined, unknown_branch });
});
