import { afterEach, beforeEach, expect, spyOn, test } from 'bun:test';
import { GraphQLClient } from 'graphql-request';

import { Stopwatch } from 'src/server/Stopwatch';
import { Morgue } from 'src/utils/Morgue';

import { addMorgue } from '../addMorgue';

const morgue = new Morgue('https://crawl.akrasiac.org/rawdata/magusnn/morgue-magusnn-20261224-120000.txt');

const KNOWN = '   100 | D:2      | Found the +3 broad axe "Known" {vorpal}';
const TROVE = '   150 | Trove    | Found the +5 trident "Random" {elec}';
const UNKNOWN = '   200 | Foundry:1 | Found the +4 dagger "Unknown" {venom}';
const UNKNOWN_GOD = '   300 | D:3      | Found a glowing altar of Nobody.';

let requests;
let spies;
let note_list;
let morgue_text;

beforeEach(() => {
  requests = [];
  morgue_text = undefined;

  spies = [
    spyOn(console, 'error').mockImplementation(() => {}),

    spyOn(GraphQLClient.prototype, 'request').mockImplementation(async (query, variables) => {
      const [{ name }] = query.definitions;
      requests.push({ mutation: name.value, variables });
      const returning = (variables.items || []).map(() => ({ seed: '1234', version: '0.35.0' }));
      return { items: { returning }, errors: { affected_rows: variables.errors?.length } };
    }),

    spyOn(global, 'fetch').mockImplementation(async (url) => {
      if (url.endsWith('.lst')) return new Response('', { status: 404 });
      if (morgue_text !== undefined) return new Response(morgue_text);

      return new Response(
        [
          ' Dungeon Crawl Stone Soup version 0.35.0 (webtiles) character file.',
          'Game seed: 1234',
          '500 magusnn the Skirmisher (level 5, 0/40 HPs)',
          '             Began as a Minotaur Fighter on Dec 24, 2026.',
          'magusnn the Skirmisher (Minotaur Fighter)          Turns: 400, Time: 00:01:00',
          'Notes',
          'Turn   | Place    | Note',
          '-------+----------+-----',
          '     0 | D:1      | magusnn the Minotaur Fighter began the quest for the Orb.',
          ...note_list,
          '',
        ].join('\n'),
      );
    }),
  ];
});

afterEach(() => {
  for (const spy of spies) spy.mockRestore();
});

function run(list, args) {
  note_list = list;
  return addMorgue({ player: { id: 'player-id', morgues: {} }, morgue, ...args });
}

const item_names = ({ variables }) => variables.items.map((item) => item.name);

test('marks morgue visited when every branch is known', async () => {
  const result = await run([KNOWN, TROVE]);

  expect(result.status).toBe('done (items)');
  expect(requests.map((r) => r.mutation)).toEqual(['AddItem']);
  expect(item_names(requests[0])).toEqual(['+3 broad axe "Known" {vorpal}']);
  expect(requests[0].variables.data).toEqual({ [morgue.timestamp]: true });
});

test('unknown branch saves the other items, logs the branch and does not mark morgue visited', async () => {
  const result = await run([KNOWN, TROVE, UNKNOWN]);

  expect(result.status).toBe('partial (unknown branch)');
  expect(requests.map((r) => r.mutation)).toEqual(['HoldMorgue']);
  expect(item_names(requests[0])).toEqual(['+3 broad axe "Known" {vorpal}']);
  expect(requests[0].variables.data).toBeUndefined();
  expect(requests[0].variables.errors).toEqual([
    {
      morgue: morgue.url,
      turn: '200',
      loc: 'Foundry:1',
      note: 'Found the +4 dagger "Unknown" {venom}',
      error: 'unknown branch [Foundry]',
    },
  ]);
});

test('unknown branch without other items is still held', async () => {
  const result = await run([UNKNOWN]);

  expect(result.status).toBe('partial (unknown branch)');
  expect(requests.map((r) => r.mutation)).toEqual(['HoldMorgue']);
  expect(requests[0].variables.items).toEqual([]);
});

test('any other parse error saves no items', async () => {
  const result = await run([KNOWN, UNKNOWN, UNKNOWN_GOD]);

  expect(result.status).toBe('error (parseMorgue eventErrors)');
  expect(requests.map((r) => r.mutation)).toEqual(['HoldMorgue']);
  expect(requests[0].variables.items).toEqual([]);
  expect(requests[0].variables.errors).toHaveLength(2);
});

test('logs an error when notes cannot be parsed at all', async () => {
  await run([KNOWN, '   200 |          | no place']);

  expect(requests[0].variables.items).toEqual([]);
  expect(requests[0].variables.errors).toEqual([
    { morgue: morgue.url, turn: undefined, loc: undefined, note: undefined, error: 'getAllMorgueNotes' },
  ]);
});

test('dry run does not write', async () => {
  const result = await run([KNOWN, UNKNOWN], { dry: true });

  expect(result.status).toBe('partial (unknown branch)');
  expect(result.extra.result.map((item) => item.name)).toEqual(['+3 broad axe "Known" {vorpal}']);
  expect(requests).toEqual([]);
});

test('out of time before saving does not write or log an error', async () => {
  async function save() {
    throw new Stopwatch.Error('timeout');
  }

  expect((await run([KNOWN], { save })).status).toBe('timeout');
  expect((await run([KNOWN, UNKNOWN], { save })).status).toBe('timeout');
  expect(requests).toEqual([]);
});

const HOUR_MS = 60 * 60 * 1000;

function run_text(text, age_ms) {
  morgue_text = text;
  const date = new Date(Date.now() - age_ms);
  return run([], { morgue: { ...morgue, date, timestamp: String(date.getTime()) } });
}

test('empty file older than a day is marked visited', async () => {
  const result = await run_text('', 25 * HOUR_MS);

  expect(result.status).toBe('skip (empty file)');
  expect(requests.map((r) => r.mutation)).toEqual(['AddMorgue']);
});

test('empty file from the last day is retried', async () => {
  const result = await run_text('', 23 * HOUR_MS);

  expect(result.status).toBe('error');
  expect(requests.map((r) => r.mutation)).toEqual(['AddParseError']);
});

test('old file with text we cannot parse is retried', async () => {
  const result = await run_text('<html>down for maintenance</html>', 25 * HOUR_MS);

  expect(result.status).toBe('error');
  expect(requests.map((r) => r.mutation)).toEqual(['AddParseError']);
});
