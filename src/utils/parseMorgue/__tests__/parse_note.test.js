import { expect, test } from 'bun:test';

import { parse_note } from '../parse_note';

function parse_item_list(note) {
  const item_list = [];

  function addEvent(type, _morgueNote, data) {
    if (type === 'item') {
      item_list.push(data.item);
    }
  }

  parse_note({ morgueNote: { note, loc: 'D:4' }, addEvent, events: [], stash: {} });

  return item_list;
}

test.each([
  // 0.34 and earlier
  '+0 pair of boots of the All-seeing Welkin {Cun, Bglg}',
  '+11 quick blade "Profound Seer" {vamp, rElec rCorr Dex+2 Stlth-, Elem, Fort}',
  // 0.35
  '+1 pair of boots "Lashed With Me" {rF+ Dex+2, Fight, Fire, Forge}',
  '+7 dagger of the Cursed Cosmos {elec, rN+, Melee, Fight, Evo}',
  '+0 kite shield "Fetters of Ashenzari" {Fire, Arm, Fight}',
])('ignores ashenzari cursed item %s', (item) => {
  expect(parse_item_list(`Identified the ${item}`)).toEqual([]);
});

test.each([
  // artefact properties sharing an abbreviation with a 0.35 curse
  'staff of Instant Death {rC+ Int-2 Dex+3 Summ Ice}',
  'cold staff "Belev" {rC+ rN+ Stlth+ Fire Ice}',
  'alchemy staff "Bexawku" {rPois rC++ Alch}',
  '+7 dagger of Example {flame, Ice}',
  '+2 pair of boots {Earth}',
  // no inscription
  '+2 helmet',
])('keeps item %s', (item) => {
  expect(parse_item_list(`Identified the ${item}`)).toEqual([item]);
});
