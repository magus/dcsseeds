import { gql } from '@apollo/client';
import { uniqWith, isEqual } from 'lodash';
import { serverQuery } from 'src/graphql/serverQuery';
import { Stopwatch } from 'src/server/Stopwatch';
import { EmptyMorgueError, parseMorgue } from 'src/utils/parseMorgue';
import { error_json } from 'src/utils/error_json';

import * as constants from './constants';

// an empty file may still be written by the server, after this long it stays empty
const EMPTY_FILE_MAX_AGE_MS = 24 * 60 * 60 * 1000;

// `save` wraps every call that writes items, so the caller can decide when it runs
const save_now = (fn) => fn();

export async function addMorgue(args) {
  const { player, morgue, save = save_now } = args;

  const playerId = player.id;

  function response(status, extra) {
    // locally mark morgue as visited
    if (player.morgues) {
      player.morgues[morgue.timestamp] = true;
    }

    return { status, morgue: morgue.filename, extra };
  }

  async function skip(reason) {
    // used for errors and empty runs (no items)
    // create a morgue entry in scrapePlayers for this player morgue, so we do not search it again
    if (!args.dry) {
      await GQL_ADD_MORGUE.run({
        playerId,
        data: { [morgue.timestamp]: true },
        morgue_url: morgue.url,
      });
    }

    return response(`skip (${reason})`);
  }

  // log errors but do not mark morgue as visited so it is parsed again on a later run
  // items are safe to insert again on every run, see `on_conflict` in `GQL_HOLD_MORGUE`
  async function hold({ status, errors, items }) {
    let result;

    if (!args.dry) {
      result = await save(() => GQL_HOLD_MORGUE.run({ playerId, morgue_url: morgue.url, errors, items }));
    }

    return response(status, { errors, result: result || items });
  }

  try {
    // parse morgue
    const data = await parseMorgue(morgue.url);
    // console.debug('addMorge', { data });

    const { version, fullVersion, value: seed } = data;

    // skip if bcrawl
    if (data.is_bcrawl) {
      return skip(`bcrawl runs not allowed`);
    }

    // skip if bloatcrawl
    if (data.isBloatcrawl) {
      return skip(`bloatcrawl runs not allowed`);
    }

    // skip if sprint
    if (data.isSprint) {
      return skip(`sprint runs not allowed`);
    }

    // skip if trunk
    if (data.isTrunk) {
      return skip(`trunk seeds not allowed [${fullVersion}]`);
    }

    // skip if below minimum allowed version
    if (constants.version_gate(version)) {
      return skip(`below minimum allowed version [${fullVersion}]`);
    }

    // collect all errors for scrapePlayers_errors table
    const errors = get_error_list({ morgue_url: morgue.url, eventErrors: data.eventErrors });

    // unknown branches are already excluded from events so the remaining items are safe to add
    // any other error means we cannot trust the events
    const only_unknown_branch = data.eventErrors.every((eventError) => eventError.unknown_branch !== undefined);

    if (errors.length && !only_unknown_branch) {
      return await hold({ status: 'error (parseMorgue eventErrors)', errors, items: [] });
    }

    // collect items to send in a single mutation call
    const items = [];

    // { name, location, branch, level, gold }
    function create_insert_item(item) {
      // creates and associate branch if needed
      const branch = {
        data: { name: item.branch },
        on_conflict: { constraint: 'dcsseeds_scrapePlayers_branch_pkey', update_columns: 'name' },
      };

      const branch_level = {
        data: { name: item.branch },
        on_conflict: { constraint: 'dcsseeds_scrapePlayers_branch_level_pkey', update_columns: 'name' },
      };

      // optionally include level
      if (item.level) {
        branch_level.data.level = parseInt(item.level, 10);
      }

      // creates and associate seed+version if needed
      const seedVersion = {
        data: { seed, version },
        on_conflict: { constraint: 'dcsseeds_scrapePlayers_seedVersion_pkey', update_columns: 'seed' },
      };

      const insert_item = {
        name: item.name,
        branch,
        branch_level,
        location: item.location,
        morgue: morgue.url,
        playerId,
        timestamp: morgue.date,
        seedVersion,
        fullVersion,
      };

      if (item.gold) {
        insert_item.gold = parseInt(item.gold, 10);
      }

      return insert_item;
    }

    for (const event of data.events) {
      // only allow parseMorgue 'item' `type` (first string arg to createItem)
      if (event.type !== 'item') continue;

      // do not record seed items for areas with non-deterministic drops
      // e.g. Abyss, Pandemonium, Trove, Ziggurat, etc.
      if ({ Abyss: 1, Pandemonium: 1, Trove: 1, Ziggurat: 1 }[event.branch]) continue;

      items.push(
        create_insert_item({
          name: event.data.item,
          location: event.location,
          branch: event.branch,
          level: event.level,
          gold: event.data.gold,
        }),
      );
    }

    if (errors.length) {
      return await hold({ status: 'partial (unknown branch)', errors, items });
    }

    if (items.length) {
      if (!args.dry) {
        const result = await save(() =>
          GQL_ADD_ITEM.run({
            items,
            playerId,
            // remote (server) mark morgue as visited
            data: { [morgue.timestamp]: true },
            morgue_url: morgue.url,
          }),
        );

        return response('done (items)', result);
      }

      return response('done (dry run skip items)', items);
    }

    return skip('empty');
  } catch (error) {
    // ran out of time before it could save, nothing is wrong with this morgue
    // do not log it as an error, it is parsed again on a later run
    if (error instanceof Stopwatch.Error) {
      return response('timeout');
    }

    // nothing to save and never will be, do not parse it again
    // only for empty files, text we cannot parse is retried because we might support it later
    if (error instanceof EmptyMorgueError && Date.now() - morgue.date > EMPTY_FILE_MAX_AGE_MS) {
      return skip('empty file');
    }

    // write error into db
    if (!args.dry) {
      const errors = [{ morgue: morgue.url, error: error.message }];
      GQL_ADD_PARSE_ERROR.run({ errors });
    }

    // bubble error
    return response('error', { morgue, error: error_json(error) });
  }
}

function get_error_list({ morgue_url, eventErrors }) {
  const error_list = eventErrors.map(({ error, morgueNote }) => {
    // errors outside of a specific note do not have a `morgueNote`
    const { turn, loc, note } = morgueNote || {};
    return { morgue: morgue_url, turn, loc, note, error: error.message };
  });

  // the same row twice in a single insert is rejected, even with `on_conflict`
  return uniqWith(error_list, isEqual);
}

const GQL_ADD_ITEM = serverQuery(
  gql`
    mutation AddItem(
      $playerId: uuid!
      $data: jsonb!
      $items: [dcsseeds_scrapePlayers_item_insert_input!]!
      $morgue_url: String!
    ) {
      update_dcsseeds_scrapePlayers(
        _append: { morgues: $data }
        where: { id: { _eq: $playerId } }
        _set: { lastRun: "now()" }
      ) {
        affected_rows
      }

      delete_dcsseeds_scrapePlayers_errors(where: { morgue: { _eq: $morgue_url } }) {
        affected_rows
      }

      items: insert_dcsseeds_scrapePlayers_item(
        objects: $items
        on_conflict: {
          constraint: dcsseeds_scrapePlayers_item_name_branchName_level_seed_morgue_f
          update_columns: name
        }
      ) {
        returning {
          seed
          version
        }
      }
    }
  `,
  (data) => {
    const item_count = data.items.returning.length;
    const [first_item] = data.items.returning;
    const { seed, version } = first_item;
    return { item_count, seed, version };
  },
);

const GQL_ADD_MORGUE = serverQuery(gql`
  mutation AddMorgue($playerId: uuid!, $data: jsonb!, $morgue_url: String!) {
    update_dcsseeds_scrapePlayers(
      _append: { morgues: $data }
      where: { id: { _eq: $playerId } }
      _set: { lastRun: "now()" }
    ) {
      affected_rows
    }

    delete_dcsseeds_scrapePlayers_errors(where: { morgue: { _eq: $morgue_url } }) {
      affected_rows
    }
  }
`);

// same as `GQL_ADD_ITEM` except morgue is not marked as visited
// `lastRun` is still updated, otherwise this player would stay at the front of the queue
// previous errors are deleted first, otherwise errors fixed since the last run would stay forever
const GQL_HOLD_MORGUE = serverQuery(
  gql`
    mutation HoldMorgue(
      $playerId: uuid!
      $items: [dcsseeds_scrapePlayers_item_insert_input!]!
      $errors: [dcsseeds_scrapePlayers_errors_insert_input!]!
      $morgue_url: String!
    ) {
      update_dcsseeds_scrapePlayers(where: { id: { _eq: $playerId } }, _set: { lastRun: "now()" }) {
        affected_rows
      }

      delete_dcsseeds_scrapePlayers_errors(where: { morgue: { _eq: $morgue_url } }) {
        affected_rows
      }

      errors: insert_dcsseeds_scrapePlayers_errors(
        objects: $errors
        on_conflict: { constraint: dcsseeds_scrapePlayers_errors_error_morgue_turn_loc_note_key, update_columns: error }
      ) {
        affected_rows
      }

      items: insert_dcsseeds_scrapePlayers_item(
        objects: $items
        on_conflict: {
          constraint: dcsseeds_scrapePlayers_item_name_branchName_level_seed_morgue_f
          update_columns: name
        }
      ) {
        returning {
          name
        }
      }
    }
  `,
  (data) => {
    return { item_count: data.items.returning.length, error_count: data.errors.affected_rows };
  },
);

const GQL_ADD_PARSE_ERROR = serverQuery(gql`
  mutation AddParseError($errors: [dcsseeds_scrapePlayers_errors_insert_input!]!) {
    insert_dcsseeds_scrapePlayers_errors(
      objects: $errors
      on_conflict: { constraint: dcsseeds_scrapePlayers_errors_error_morgue_turn_loc_note_key, update_columns: error }
    ) {
      affected_rows
    }
  }
`);

// Hasura: Clean up scheduled triggers data
// https://hasura.io/docs/latest/graphql/core/scheduled-triggers/clean-up.html
// Go to https://dcsseeds.herokuapp.com/console/data/sql
// -- delete all cron events older than 1 day
// DELETE FROM hdb_catalog.hdb_cron_events
// WHERE
//     status IN ('delivered', 'error', 'dead')
//     AND created_at < now() - interval '1 day';
