import { afterEach, beforeEach, expect, spyOn, test } from 'bun:test';
import { GraphQLClient } from 'graphql-request';

import * as Unrands from 'src/utils/Unrands';

import cache_unrand_query from '../cache_unrand_query.page';

const WINDOW_SIZE = 5;
const ALL_KEYS = Unrands.Metadata.map((unrand) => unrand.id);

// fake cache table, `unrand_key` to `updated_at`
let cache;
let clock;
let spies;

beforeEach(() => {
  cache = new Map();
  clock = 0;

  spies = [
    spyOn(console, 'info').mockImplementation(() => {}),

    spyOn(GraphQLClient.prototype, 'request').mockImplementation(async (query, variables) => {
      const [{ name, selectionSet }] = query.definitions;

      switch (name.value) {
        case 'AllUnrandCacheKeys':
          return { keys: Array.from(cache.keys(), (unrand_key) => ({ unrand_key })) };

        case 'CacheUnrandOldest': {
          const { window_size, unrand_key_list } = variables;
          const entry_list = Array.from(cache, ([unrand_key, updated_at]) => ({ unrand_key, updated_at }));
          const known_list = entry_list.filter((entry) => unrand_key_list.includes(entry.unrand_key));
          known_list.sort((a, b) => a.updated_at - b.updated_at);
          return { dcsseeds_scrapePlayers_unrand_cache: known_list.slice(0, window_size) };
        }

        case 'UnrandQueryRange':
          return Object.fromEntries(selectionSet.selections.map((field) => [field.alias.value, []]));

        case 'CacheUnrandResultList':
          clock += 1;
          for (const { unrand_key } of variables.cache_list) cache.set(unrand_key, clock);
          return {};

        default:
          throw new Error(`unexpected query [${name.value}]`);
      }
    }),
  ];
});

afterEach(() => {
  for (const spy of spies) spy.mockRestore();
});

async function run() {
  let body;
  const res = { setHeader() {}, end: (value) => (body = value) };
  await cache_unrand_query({ query: { window_size: String(WINDOW_SIZE) } }, res);
  const { data, error } = JSON.parse(String(body));
  expect(error).toBe(false);
  return data.report.update_list;
}

test('refreshes every unrand once before repeating any', async () => {
  // later unrands are older, picking neighbors of the oldest would repeat the same ones on every run
  ALL_KEYS.forEach((key, i) => cache.set(key, -i));

  const updated = [];
  while (updated.length < ALL_KEYS.length) {
    updated.push(...(await run()));
  }

  expect(new Set(updated.slice(0, ALL_KEYS.length)).size).toBe(ALL_KEYS.length);
  expect(clock).toBe(Math.ceil(ALL_KEYS.length / WINDOW_SIZE));
});

test('missing unrands are added first', async () => {
  const missing = ALL_KEYS.slice(3, 5);
  for (const key of ALL_KEYS) if (!missing.includes(key)) cache.set(key, 0);

  expect(await run()).toEqual(missing);
});

test('ignores cached unrands we do not know', async () => {
  ALL_KEYS.forEach((key, i) => cache.set(key, i));
  cache.set('UNRAND_FROM_THE_FUTURE', -1);

  expect(await run()).toEqual(ALL_KEYS.slice(0, WINDOW_SIZE));
});
