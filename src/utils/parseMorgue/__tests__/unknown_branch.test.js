import { expect, test } from 'bun:test';

import { Morgue } from 'src/utils/Morgue';

import { parse_morgue_text } from '../parse_morgue_text';
import { parse_stash_text } from '../parse_stash_text';

const morgue = new Morgue('https://crawl.akrasiac.org/rawdata/magusnn/morgue-magusnn-20261224-120000.txt');

const STASH = `magusnn

Level 2 of the Dungeon
(1, 2, D:2)
  the +3 broad axe "Known" {vorpal}

Level 1 of the Coral Foundry
[Shop] Zix's Antique Armour Shoppe
  the +2 cloak of Unknown {rF+} (500 gold)
(3, 4, Foundry:1)
  an amulet

Level 3 of the Dungeon
(5, 6, D:3)
  the +1 ring of After {rC+}
`;

const HEADER = [
  ' Dungeon Crawl Stone Soup version 0.35.0 (webtiles) character file.',
  'Game seed: 1234',
  '500 magusnn the Skirmisher (level 5, 0/40 HPs)',
  '             Began as a Minotaur Fighter on Dec 24, 2026.',
  'magusnn the Skirmisher (Minotaur Fighter)          Turns: 400, Time: 00:01:00',
  'Notes',
  'Turn   | Place    | Note',
  '-------+----------+-----',
];

const NOTES = [
  '     1 | D:1      | magusnn the Minotaur Fighter began the quest for the Orb.',
  '   100 | D:2      | Found the +3 broad axe "Known" {vorpal}',
  '   200 | Foundry:1 | Found the +4 dagger "Unknown" {venom}',
  '   210 | Foundry:1 | Identified the ring of Elsewhere {rC+} (You found it on level 2 of the Dungeon)',
  '   300 | D:3      | Identified the ring of Unknown {rF+} (You found it on level 1 of the Coral Foundry)',
  '   310 | D:3      | Found a gate leading to a sunken reef.',
  '   400 | D:3      | Found the +1 ring of After {rC+}',
];

function parse(note_list, stash_text = '') {
  const morgue_text = [...HEADER, ...note_list, ''].join('\n');
  return parse_morgue_text({ morgue, morgue_text, stash: parse_stash_text(stash_text) });
}

const items = ({ events }) => events.filter((e) => e.type === 'item').map((e) => [e.data.item, e.location]);

test('keeps items from known branches', async () => {
  expect(items(await parse(NOTES, STASH))).toEqual([
    ['+3 broad axe "Known" {vorpal}', 'Dungeon:2'],
    ['ring of Elsewhere {rC+}', 'Dungeon:2'],
    ['+1 ring of After {rC+}', 'Dungeon:3'],
  ]);
});

test('reports each unknown branch name once', async () => {
  const { eventErrors } = await parse(NOTES, STASH);

  expect(eventErrors).toEqual([
    {
      error: { message: 'unknown branch [Foundry]' },
      unknown_branch: 'Foundry',
      morgueNote: expect.objectContaining({ turn: '200', loc: 'Foundry:1', note: expect.stringContaining('dagger') }),
    },
    {
      error: { message: 'unknown branch [Coral Foundry]' },
      unknown_branch: 'Coral Foundry',
      morgueNote: expect.objectContaining({ turn: '300', loc: 'Coral Foundry:1' }),
    },
  ]);
});

test('seeing the entrance of an unknown branch is not an error', async () => {
  const { events, eventErrors } = await parse(NOTES.filter((note) => !note.includes('Foundry')));

  expect(eventErrors).toEqual([]);
  expect(events.find((e) => e.type === 'portal').data).toEqual({ unknown_branch: 'sunken reef' });
});

test('stash keeps levels after an unknown branch', () => {
  const stash = parse_stash_text(STASH);

  expect(Object.keys(stash.branch)).toEqual(['Dungeon']);
  expect(stash.branch.Dungeon['3']).toHaveLength(1);
  expect(stash.unknown_branch_list).toEqual([
    { unknown_branch: 'Coral Foundry', line: 'Level 1 of the Coral Foundry' },
  ]);
});

test('stash still rejects lines which are not a heading', () => {
  expect(() => parse_stash_text('magusnn\n\nLevel 2 of the Dungeon\nnot a heading')).toThrow('unrecognized line');
  expect(() => parse_stash_text('magusnn\n\n\u0000\u0001 1%{|')).toThrow('unrecognized line');
});
