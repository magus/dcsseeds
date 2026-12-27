import * as React from 'react';
import sample from 'lodash/sample';

import Version from 'src/Version';
import { sleep } from 'src/utils/sleep';

import { getInitialProps } from './getInitialProps';
import { load_sheet } from './tiles';

// Seconds between each character that flashes by, slows down before it lands
const SPIN_DELAYS = [0.04, 0.04, 0.05, 0.05, 0.06, 0.07, 0.09, 0.11, 0.13];

// Seconds to wait for the tiles before the first roll starts without them
const MAX_TILE_WAIT = 3;

// Rolls a new character, `preview` is a random species and background while it is rolling
// The seed changes as soon as it starts, the species and background when it lands
// Also plays when the page loads, everyone should see it at least once
export function useRoll({ character, locks, onChange }) {
  const [preview, set_preview] = React.useState(() => get_first_preview(character));
  const [error, set_error] = React.useState(false);

  const busy = React.useRef(false);
  const mounted = React.useRef(true);

  React.useEffect(() => {
    mounted.current = true;
    roll_first();
    return () => {
      mounted.current = false;
    };
    // only when the page loads
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // lands on the character the page loaded with
  async function roll_first() {
    busy.current = true;
    // there is nothing to see before the tiles are loaded
    await Promise.race([load_sheet(), sleep(MAX_TILE_WAIT)]);
    await spin({ version: character.version });
    busy.current = false;
    if (mounted.current) set_preview(null);
  }

  async function roll() {
    if (busy.current) return;
    busy.current = true;
    set_error(false);

    const { version, seed } = character;
    onChange({ seed: generate_seed() });

    const locked = { version };
    if (locks.species) locked.species = character.species;
    if (locks.background) locked.background = character.background;

    let result;
    const request = fetch_character(locked).then((_) => (result = _));

    // keep going until the request is done
    await spin(locked, () => !!result);
    await request;
    busy.current = false;
    if (!mounted.current) return;

    if (result.character) {
      const { species, background } = result.character;
      onChange({ species, background });
    } else {
      // keep everything the same when it fails
      onChange({ seed });
      set_error(true);
    }

    set_preview(null);
  }

  async function spin({ version, species, background }, is_ready = () => true) {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    const species_list = Version.getSpecies({ version });
    const background_list = Version.getBackgrounds({ version });

    for (let i = 0; mounted.current && (i < SPIN_DELAYS.length || !is_ready()); i++) {
      set_preview({
        species: species || sample(species_list).value,
        background: background || sample(background_list).value,
      });
      await sleep(SPIN_DELAYS[Math.min(i, SPIN_DELAYS.length - 1)]);
    }
  }

  return { roll, preview, error };
}

// Shown until the page is ready to roll, so it does not give away the character it lands on
// Uses the seed because it must be the same on the server and in the browser
function get_first_preview({ version, seed }) {
  const number = Number(seed.slice(-6));
  const pick = (list) => list[number % list.length].value;

  const species = pick(Version.getSpecies({ version }));
  const background = pick(Version.getBackgrounds({ version, species }).filter((_) => !_.banned));
  return { species, background };
}

// DCSS seeds are 64 bit integers, same range as `generateSeed` in `src/server/seed.js`
// Generated in the browser so there is no request to wait for
export function generate_seed() {
  // eslint-disable-next-line no-undef
  const [seed] = crypto.getRandomValues(new BigUint64Array(1));
  return seed.toString();
}

async function fetch_character(locked) {
  try {
    const character = await getInitialProps(locked);
    if (!character?.species || !character.background) throw new Error('missing species or background');
    return { character };
  } catch (err) {
    console.error('[useRoll]', err);
    return { character: null };
  }
}
