// Generated from `pnpm tsx scripts/AshenzariCurses`

// prettier-ignore
export const List = [
  {"id":"CURSE_MELEE","name":"Melee Combat","abbr":"Melee","version":"0.27","last_version":"0.35"},
  {"id":"CURSE_RANGED","name":"Ranged Combat","abbr":"Range","version":"0.27","last_version":"0.35"},
  {"id":"CURSE_ELEMENTS","name":"Elements","abbr":"Elem","version":"0.27","last_version":"0.34"},
  {"id":"CURSE_ALCHEMY","name":"Alchemy","abbr":"Alch","version":"0.27","last_version":"0.35"},
  {"id":"CURSE_COMPANIONS","name":"Companions","abbr":"Comp","version":"0.27","last_version":"0.34"},
  {"id":"CURSE_BEGUILING","name":"Beguiling","abbr":"Bglg","version":"0.27","last_version":"0.34"},
  {"id":"CURSE_SELF","name":"Introspection","abbr":"Self","version":"0.27","last_version":"0.34"},
  {"id":"CURSE_FORTITUDE","name":"Fortitude","abbr":"Fort","version":"0.27","last_version":"0.34"},
  {"id":"CURSE_CUNNING","name":"Cunning","abbr":"Cun","version":"0.27","last_version":"0.34"},
  {"id":"CURSE_EVOCATIONS","name":"Evocations","abbr":"Evo","version":"0.27","last_version":"0.35"},
  {"id":"CURSE_SORCERY","name":"Sorcery","abbr":"Sorc","version":"0.31","last_version":"0.34"},
  {"id":"CURSE_DEVICES","name":"Devices","abbr":"Dev","version":"0.31","last_version":"0.34"},
  {"id":"CURSE_FIRE_MAGIC","name":"Fire Magic","abbr":"Fire","version":"0.35","last_version":"0.35"},
  {"id":"CURSE_ICE_MAGIC","name":"Ice Magic","abbr":"Ice","version":"0.35","last_version":"0.35"},
  {"id":"CURSE_AIR_MAGIC","name":"Air Magic","abbr":"Air","version":"0.35","last_version":"0.35"},
  {"id":"CURSE_EARTH_MAGIC","name":"Earth Magic","abbr":"Earth","version":"0.35","last_version":"0.35"},
  {"id":"CURSE_CONJURATIONS","name":"Conjurations","abbr":"Conj","version":"0.35","last_version":"0.35"},
  {"id":"CURSE_SUMMONINGS","name":"Summonings","abbr":"Summ","version":"0.35","last_version":"0.35"},
  {"id":"CURSE_NECROMANCY","name":"Necromancy","abbr":"Necro","version":"0.35","last_version":"0.35"},
  {"id":"CURSE_FORGECRAFT","name":"Forgecraft","abbr":"Forge","version":"0.35","last_version":"0.35"},
  {"id":"CURSE_HEXES","name":"Hexes","abbr":"Hex","version":"0.35","last_version":"0.35"},
  {"id":"CURSE_TRANSLOCATIONS","name":"Translocations","abbr":"Tloc","version":"0.35","last_version":"0.35"},
  {"id":"CURSE_SPELLCASTING","name":"Spellcasting","abbr":"Splcast","version":"0.35","last_version":"0.35"},
  {"id":"CURSE_ARMOUR","name":"Armour","abbr":"Arm","version":"0.35","last_version":"0.35"},
  {"id":"CURSE_SHIELDS","name":"Shields","abbr":"Shld","version":"0.35","last_version":"0.35"},
  {"id":"CURSE_DODGING","name":"Dodging","abbr":"Dodg","version":"0.35","last_version":"0.35"},
  {"id":"CURSE_STEALTH","name":"Stealth","abbr":"Stlth","version":"0.35","last_version":"0.35"},
  {"id":"CURSE_FIGHTING","name":"Fighting","abbr":"Fight","version":"0.35","last_version":"0.35"},
  {"id":"CURSE_SHAPESHIFTING","name":"Shapeshifting","abbr":"Shape","version":"0.35","last_version":"0.35"},
] as const;

type Curse = (typeof List)[number];
type Abbr = Curse['abbr'];

// @ts-expect-error for loop assignment
export const ByAbbr: Record<Abbr, Curse> = {};
for (const curse of List) {
  ByAbbr[curse.abbr] = curse;
}
