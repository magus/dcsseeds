import { expect, test } from 'bun:test';

import * as Spells from 'src/utils/Spells';
import Version from 'src/Version';

test('get returns the newest spell by default', () => {
  expect(Spells.get('SPELL_SIMULACRUM')).toMatchObject({
    name: 'Sculpt Simulacrum',
    aliases: ['Simulacrum'],
    level: 6,
    schools: ['ice', 'alchemy'],
  });
});

test('get returns the spell as it was in a version', () => {
  expect(Spells.get('SPELL_SIMULACRUM', '0.27').name).toBe('Simulacrum');
  expect(Spells.get('SPELL_SIMULACRUM', '0.27.1').name).toBe('Simulacrum');
  expect(Spells.get('SPELL_SIMULACRUM', Version.v35).name).toBe('Sculpt Simulacrum');
});

test('get is undefined when the spell is not in a version', () => {
  expect(Spells.get('SPELL_ICE_THORNS', '0.34')).toBe(undefined);
  expect(Spells.get('SPELL_ICE_THORNS', '0.35').name).toBe('Ice Thorns');
  expect(Spells.get('SPELL_UNKNOWN')).toBe(undefined);
});

test('versions keeps gaps for spells which were removed and returned', () => {
  expect(Spells.get('SPELL_POISONOUS_VAPOURS').versions).toEqual([
    '0.27',
    '0.28',
    '0.29',
    '0.30',
    '0.33',
    '0.34',
    '0.35',
  ]);
});

test('every name finds the spell which had it', () => {
  for (const version of Version.ActiveList) {
    for (const { id, name } of Version.get_metadata(version).SpellList) {
      expect(Spells.Metadata[Spells.NameIndex[name]].id).toBe(id);
    }
  }
});
