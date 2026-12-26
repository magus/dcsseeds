import { expect, test } from 'bun:test';

import { VERSION_LIST, version_gate } from '../constants';
import { SERVER_CONFIG } from '../ServerConfig';

test('scrapes every active version', () => {
  const url_list = SERVER_CONFIG.webzook.morgue_list_url_list('Coo1', VERSION_LIST);
  expect(url_list).toContain('https://webzook.net/soup/morgue/0.27/Coo1/');
  expect(url_list).toContain('https://webzook.net/soup/morgue/0.35/Coo1/');
});

test('allows 0.35', () => {
  expect(version_gate('0.35.0')).toBe(false);
});
