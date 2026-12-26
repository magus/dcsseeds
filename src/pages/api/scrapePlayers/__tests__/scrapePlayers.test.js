import { afterEach, beforeEach, expect, spyOn, test } from 'bun:test';
import { GraphQLClient } from 'graphql-request';

import scrapePlayers from '../scrapePlayers';

const get_player_list = () =>
  ['ann', 'bob', 'cat'].map((name) => ({ id: name, name, server: 'akrasiac', morgues: {} }));

let active;
let max_active;
let saved;
let spies;
let on_save;

beforeEach(() => {
  active = 0;
  max_active = 0;
  saved = [];
  on_save = async () => {};

  spies = [
    spyOn(console, 'error').mockImplementation(() => {}),
    spyOn(console, 'info').mockImplementation(() => {}),

    spyOn(GraphQLClient.prototype, 'request').mockImplementation(async (query, variables) => {
      const name = query.definitions[0].name.value;

      if (name === 'ListScrapePlayers') return { dcsseeds_scrapePlayers: get_player_list() };

      if (name !== 'AddItem') return {};

      active += 1;
      max_active = Math.max(max_active, active);
      await new Promise((resolve) => setTimeout(resolve, 5));
      active -= 1;

      await on_save(variables);
      saved.push(variables.playerId);
      return { items: { returning: variables.items.map(() => ({ seed: '1234', version: '0.35.0' })) } };
    }),

    spyOn(global, 'fetch').mockImplementation(async (url) => {
      if (url.endsWith('.lst')) return new Response('', { status: 404 });

      const [, name] = url.match(/rawdata\/(\w+)/);

      // list of morgues for this player
      if (!url.endsWith('.txt')) {
        return new Response(`<a href="morgue-${name}-20261224-120000.txt">morgue-${name}-20261224-120000.txt</a>`);
      }

      return new Response(
        [
          ' Dungeon Crawl Stone Soup version 0.35.0 (webtiles) character file.',
          'Game seed: 1234',
          `500 ${name} the Skirmisher (level 5, 0/40 HPs)`,
          '             Began as a Minotaur Fighter on Dec 24, 2026.',
          `${name} the Skirmisher (Minotaur Fighter)          Turns: 400, Time: 00:01:00`,
          'Notes',
          'Turn   | Place    | Note',
          '-------+----------+-----',
          `     0 | D:1      | ${name} the Minotaur Fighter began the quest for the Orb.`,
          '   100 | D:2      | Found the +3 broad axe "Known" {vorpal}',
          '',
        ].join('\n'),
      );
    }),
  ];
});

afterEach(() => {
  for (const spy of spies) spy.mockRestore();
});

async function run() {
  let body;
  const res = { setHeader() {}, end: (value) => (body = value) };
  await scrapePlayers({ query: {} }, res);
  const { data } = JSON.parse(String(body));
  return data.result_list.map((result) => result.list.map((morgue) => morgue.status));
}

test('saves one morgue at a time', async () => {
  const status_list = await run();

  expect(status_list).toEqual([['done (items)'], ['done (items)'], ['done (items)']]);
  expect(saved.sort()).toEqual(['ann', 'bob', 'cat']);
  expect(max_active).toBe(1);
});

test('one failed save does not stop the others', async () => {
  on_save = async ({ playerId }) => {
    if (playerId === 'ann') throw new Error('failed');
  };

  const status_list = await run();

  expect(status_list).toEqual([['error'], ['done (items)'], ['done (items)']]);
  expect(saved.sort()).toEqual(['bob', 'cat']);
});
