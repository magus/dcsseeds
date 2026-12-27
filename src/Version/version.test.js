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

// Crawl only lets you start as species and jobs with recommendations, so these must always match
// e.g. you start as a Draconian (SP_BASE_DRACONIAN), not as one of the colors like Red Draconian
test.each(Object.keys(Version.Enum))('%s recommendations match the species and jobs', (version) => {
  const { Species, Jobs } = Version.get_metadata(version);

  for (const species of Object.values(Species)) {
    expect(species.recommended_jobs).not.toBeEmpty();
    for (const job of species.recommended_jobs) expect(Jobs).toHaveProperty(job);
  }

  for (const job of Object.values(Jobs)) {
    expect(job.recommended_species).not.toBeEmpty();
    for (const species of job.recommended_species) expect(Species).toHaveProperty(species);
  }

  expect(Species.SP_BASE_DRACONIAN.name).toBe('Draconian');
});

test('SpeciesBackgroundRegex', () => {
  const parse = (text) => ({ ...text.match(Version.SpeciesBackgroundRegex).groups });

  expect(parse('Minotaur Fighter')).toEqual({ species: 'Minotaur', background: 'Fighter' });
  // every color is a Draconian
  expect(parse('Draconian Conjurer')).toEqual({ species: 'Draconian', background: 'Conjurer' });
  expect(parse('Red Draconian Conjurer')).toEqual({ species: 'Draconian', background: 'Conjurer' });
  expect(parse('Black Draconian Conjurer')).toEqual({ species: 'Draconian', background: 'Conjurer' });
});

test('getSpecies is sorted by name', () => {
  const name_list = Version.getSpecies({ version: Version.v35 }).map(({ name }) => name);
  expect(name_list.slice(0, 6)).toEqual(['Barachi', 'Coglin', 'Deep Elf', 'Demigod', 'Demonspawn', 'Djinni']);
  expect(name_list[6]).toBe('Draconian');
});
