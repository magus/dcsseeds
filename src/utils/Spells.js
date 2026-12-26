import Version from 'src/Version';

// Built from `SpellList` of each active version in `src/Version`
//
//   get('SPELL_SIMULACRUM')          newest, Sculpt Simulacrum
//   get('SPELL_SIMULACRUM', '0.27')  as it was in 0.27, Simulacrum

// `ById` and `Metadata` have the newest record for each spell
//
// ```json
// {
//   "id": "SPELL_SIMULACRUM",
//   "name": "Sculpt Simulacrum",
//   "level": 6,
//   "schools": ["ice", "alchemy"],
//   "image_url": "https://raw.githubusercontent.com/crawl/crawl/0.35.0/crawl-ref/source/rltiles/gui/spells/necromancy/simulacrum.png",
//   "versions": ["0.27", "0.28", "0.29", "0.30", "0.31", "0.32", "0.33", "0.34", "0.35"],
//   "aliases": ["Simulacrum"],
//   "i": 127
// }
// ```
//
//   versions  every version with this spell, it can be removed and return later
//   aliases   older names, only when renamed
//   i         index in `List` and `Metadata`

// { [id]: spell }
export const ById = {};
// spell names, sorted
export const List = [];
// spells, same order as `List`
export const Metadata = [];
// { [name]: i }, includes aliases
export const NameIndex = {};

const ByVersion = {};

// `version` is optional, e.g. 0.27, 0.27.1 or Version.v27
// undefined when the spell does not exist, or is not in that version
export function get(id, version) {
  if (!version) {
    return ById[id];
  }

  return ByVersion[Version.get_version_key(version)]?.[id];
}

// ordered from oldest to newest so the newest values win
// key by id since a spell can be renamed
for (const version of Version.ActiveList) {
  const { Name, SpellList } = Version.get_metadata(version);
  ByVersion[version] = {};

  for (const spell of SpellList) {
    ByVersion[version][spell.id] = spell;

    const previous = ById[spell.id];
    const versions = previous ? [...previous.versions, Name] : [Name];
    ById[spell.id] = { ...spell, versions };

    const old_names = previous ? [...(previous.aliases || []), previous.name] : [];
    const aliases = new Set(old_names.filter((name) => name !== spell.name));
    if (aliases.size) {
      ById[spell.id].aliases = Array.from(aliases);
    }
  }
}

const sort_name = (spell) => spell.name.toLowerCase();

for (const spell of Object.values(ById).sort((a, b) => sort_name(a).localeCompare(sort_name(b)))) {
  spell.i = List.length;
  List.push(spell.name);
  Metadata.push(spell);

  for (const name of [spell.name, ...(spell.aliases || [])]) {
    NameIndex[name] = spell.i;
  }
}
