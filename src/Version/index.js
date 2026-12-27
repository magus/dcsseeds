const keyMirror = require('../utils/keyMirror');
const uniq = require('lodash/uniq');
const semver = require('src/utils/semver');

const Version = keyMirror({
  v24: true,
  v25: true,
  v26: true,
  v27: true,
  v28: true,
  v29: true,
  v30: true,
  v31: true,
  v32: true,
  v33: true,
  v34: true,
  v35: true,
});

const ActiveList = [
  // force line break
  Version.v27,
  Version.v28,
  Version.v29,
  Version.v30,
  Version.v31,
  Version.v32,
  Version.v33,
  Version.v34,
  Version.v35,
];

// Lookup version specific species and background metadata in crawl/crawl repo
// https://github.com/crawl/crawl/tree/0.29.0/crawl-ref/source/dat/species
// https://github.com/crawl/crawl/tree/0.29.0/crawl-ref/source/job-data.h
// _banned_combination (BannedCombos)
// https://github.com/crawl/crawl/blob/0.28.0/crawl-ref/source/ng-restr.cc
//
// Consider using parser to programmatically get jobs, species, recommended etc.
const Metadata = {
  [Version.v24]: require('./0.24'),
  [Version.v25]: require('./0.25'),
  [Version.v26]: require('./0.26'),
  [Version.v27]: require('./0.27'),
  [Version.v28]: require('./0.28'),
  [Version.v29]: require('./0.29'),
  [Version.v30]: require('./0.30'),
  [Version.v31]: require('./0.31'),
  [Version.v32]: require('./0.32'),
  [Version.v33]: require('./0.33'),
  [Version.v34]: require('./0.34'),
  [Version.v35]: require('./0.35'),
};

function get_version_key(version) {
  // allow literal version key
  // e.g. Version.Enum.v29
  if (Version[version]) {
    return version;
  }

  switch (true) {
    case version.startsWith('0.35'):
      return Version.v35;
    case version.startsWith('0.34'):
      return Version.v34;
    case version.startsWith('0.33'):
      return Version.v33;
    case version.startsWith('0.32'):
      return Version.v32;
    case version.startsWith('0.31'):
      return Version.v31;
    case version.startsWith('0.30'):
      return Version.v30;
    case version.startsWith('0.29'):
      return Version.v29;
    case version.startsWith('0.28'):
      return Version.v28;
    case version.startsWith('0.27'):
      return Version.v27;
    case version.startsWith('0.26'):
      return Version.v26;
    case version.startsWith('0.25'):
      return Version.v25;
    case version.startsWith('0.24'):
      return Version.v24;

    default:
      throw new Error(`Unrecognized version [${version}]`);
  }
}

const SpeciesBackgrounds = {
  Species: {},
  Backgrounds: {},
};

const Recommended = {
  Species: {},
  Backgrounds: {},
};

const BannedCombos = {
  Species: {},
  Backgrounds: {},
};

for (const version of Object.keys(Version)) {
  const version_meta = Metadata[version];

  const SpeciesList = Object.values(version_meta.Species);
  const BackgroundList = Object.values(version_meta.Jobs);

  SpeciesBackgrounds.Species[version] = SpeciesList;
  SpeciesBackgrounds.Backgrounds[version] = BackgroundList;

  const RecommendedBackgrounds = {};
  for (const species of SpeciesList) {
    RecommendedBackgrounds[species.id] = species.recommended_jobs;
  }

  const RecommendedSpecies = {};
  for (const background of BackgroundList) {
    RecommendedSpecies[background.id] = background.recommended_species;
  }

  Recommended.Species[version] = buildConvertedLookup(RecommendedSpecies);
  Recommended.Backgrounds[version] = buildConvertedLookup(RecommendedBackgrounds);

  BannedCombos.Backgrounds[version] = buildConvertedLookup(version_meta.BannedCombos);
  // reverse into Background to Species lookup (BannedCombos.Species)
  BannedCombos.Species[version] = {};
  for (const species of Object.keys(BannedCombos.Backgrounds[version])) {
    for (const background of Object.keys(BannedCombos.Backgrounds[version][species])) {
      if (!BannedCombos.Species[version][background]) {
        BannedCombos.Species[version][background] = {};
      }

      BannedCombos.Species[version][background][species] = true;
    }
  }
}

function get_metadata(version) {
  return Metadata[get_version_key(version)];
}

function get_name(version) {
  return get_metadata(version).Name;
}

// build regex of all unique species and background names
//
// Examples
// Kobold Hedge Wizard
// Minotaur Fighter
// Gnoll Wanderer
//
const SpeciesBackgroundRegex = (function build_SpeciesBackgroundRegex() {
  let species_list = [];
  let job_list = [];
  for (const [, version_meta] of Object.entries(Metadata)) {
    species_list.push(...Object.values(version_meta.Species).map((s) => s.name));
    job_list.push(...Object.values(version_meta.Jobs).map((j) => j.name));
  }

  species_list = uniq(species_list);
  job_list = uniq(job_list);

  const re_species = species_list.join('|');
  const re_background = job_list.join('|');
  const regex = new RegExp(`(?<species>${re_species}) (?<background>${re_background})`, 'i');

  return regex;
})();

module.exports = {
  ...Version,
  compare: semver.compare,
  ActiveList,
  get_metadata,
  get_name,
  get_version_key,
  Enum: Version,
  Recommended,
  SpeciesBackgroundRegex,
  getSpecies: ({ version, background }) => getType('Species', version, background),
  getBackgrounds: ({ version, species }) => getType('Backgrounds', version, species),
};

function getType(type, version, other) {
  const speciesBackgrounds = SpeciesBackgrounds[type];
  if (!speciesBackgrounds) throw new Error(`SpeciesBackgrounds missing type [${type}]`);

  const speciesBackgroundsVersion = speciesBackgrounds[version];
  if (!speciesBackgroundsVersion) throw new Error(`SpeciesBackgrounds missing type [${type}] for version [${version}]`);

  // sort by name, ids can have a different order
  // e.g. SP_BASE_DRACONIAN is Draconian
  const values = [...speciesBackgroundsVersion].sort((a, b) => a.name.localeCompare(b.name));

  return values.map((data) => {
    const value = data.id;
    const name = data.name;
    const abbr = data.abbr;

    let banned;

    if (other) {
      // do banned combos exist for the other selection?
      // e.g. when `type` is 'Background', `other` should be the species, e.g. 'Dg'
      // e.g. when `type` is 'Species', `other` should be the background, e.g. 'CK'
      const bannedCombosVersion = BannedCombos[type][version];
      if (!bannedCombosVersion) throw new Error(`BannedCombos missing type [${type}] for version [${version}]`);

      const bannedCombos = BannedCombos[type][version][other];
      if (bannedCombos) {
        banned = bannedCombos[value];
      }
    }

    return { value, name, abbr, banned };
  });
}

// Generate lookup from [value]: ['a', 'b']
// e.g. [value]: {a: true, b: true, };
// Basically converts array into dictionary for consistent lookup behavior
function buildConvertedLookup(baseLookup) {
  const convertedLookup = {};

  Object.keys(baseLookup).forEach((key) => {
    if (!convertedLookup[key]) convertedLookup[key] = {};
    const values = baseLookup[key];
    values.forEach((value) => {
      convertedLookup[key][value] = true;
    });
  });

  return convertedLookup;
}
