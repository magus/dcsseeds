import { expect, test } from 'bun:test';

import Version from 'src/Version';
import { numGreaterThan } from 'src/server/seed';
import { Fit, get_fit } from './get_fit';
import { get_background_icon, get_character_layers, get_floor, get_species_icon } from './tiles';
import { generate_seed } from './useRoll';

const version_list = Object.keys(Version.Enum);

test.each(version_list)('%s can draw every species and background', (version) => {
  for (const { value: species } of Version.getSpecies({ version })) {
    expect(get_species_icon(species)).toBeNumber();

    for (const { value: background } of Version.getBackgrounds({ version, species })) {
      expect(get_background_icon(background)).toBeNumber();
      expect(Object.values(Fit)).toContain(get_fit({ version, species, background }));

      const layers = get_character_layers({ species, background });
      expect(layers.some(({ slot }) => slot === 'base')).toBe(true);
      expect(layers.every(({ tile }) => Number.isInteger(tile))).toBe(true);
    }
  }
});

test('get_fit', () => {
  const version = Version.v35;
  // both recommend each other
  expect(get_fit({ version, species: 'SP_MINOTAUR', background: 'JOB_FIGHTER' })).toBe(Fit.Best);
  // only recommended for the species
  expect(get_fit({ version, species: 'SP_MINOTAUR', background: 'JOB_MONK' })).toBe(Fit.Good);
  expect(get_fit({ version, species: 'SP_MINOTAUR', background: 'JOB_CONJURER' })).toBe(Fit.Unusual);
  expect(get_fit({ version, species: 'SP_BASE_DRACONIAN', background: 'JOB_CONJURER' })).toBe(Fit.Best);
});

test('get_character_layers only shows what the species can wear', () => {
  const get_slots = (species, background) => get_character_layers({ species, background }).map(({ slot }) => slot);

  expect(get_slots('SP_HUMAN', 'JOB_WARPER')).toEqual([
    'cloak',
    'base',
    'boots',
    'body',
    'hair',
    'head',
    'hand1',
    'hand2',
  ]);
  // helmets hide hair, but a minotaur has horns instead of a helmet
  expect(get_slots('SP_HUMAN', 'JOB_GLADIATOR')).not.toContain('hair');
  expect(get_slots('SP_MINOTAUR', 'JOB_GLADIATOR')).not.toContain('helm');
  expect(get_slots('SP_NAGA', 'JOB_FIGHTER')).not.toContain('boots');
  expect(get_slots('SP_OCTOPODE', 'JOB_CONJURER')).toEqual(['base', 'head', 'hand1', 'hand2']);
  expect(get_slots('SP_FELID', 'JOB_CONJURER')).toEqual(['base']);
});

test('get_floor is the same for the same seed', () => {
  const get_tiles = (seed) => {
    const floor = get_floor(seed);
    return [floor.name, floor.next_tile(), floor.next_tile(), floor.next_tile()];
  };

  expect(get_tiles('11157878106576851684')).toEqual(get_tiles('11157878106576851684'));

  // every floor shows up
  const names = new Set(Array.from({ length: 1000 }, (_, i) => get_floor(String(i * 7919)).name));
  expect(names.size).toBe(21);
});

test('generate_seed is a 64 bit integer', () => {
  const seed_list = Array.from({ length: 1000 }, generate_seed);

  for (const seed of seed_list) {
    expect(seed).toMatch(/^\d{1,20}$/);
    expect(numGreaterThan(seed, '18446744073709551615')).toBe(false);
  }

  // uses the whole range, most of them are 20 digits
  expect(new Set(seed_list).size).toBe(1000);
  expect(seed_list.some((seed) => seed.length === 20)).toBe(true);
});
