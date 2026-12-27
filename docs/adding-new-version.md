# Adding a new version

Adding a new version, e.g. `0.35.0` can be done by following the steps below.

1.  [Follow the instructions to setup a new submodule in `crawl-dir`](../crawl-dir/README.md)

1.  Create python virtual environment for interacting with dcsseeds crawl source

    ```bash
    python3 -m venv ~/.pyenv/dcsseeds
    source ~/.pyenv/dcsseeds/bin/activate
    pip install pyyaml
    ```

1.  Update [`src/Version/index.js`](../src/Version/index.js) with the new version.

1.  Create a new version file under `src/Version`, e.g. [`src/Version/0.35.js`](../src/Version/0.35.js)

    ```js
    exports.Name = '0.35';
    ```

1.  Run the scripts below to generate the contents of the [`src/Version/0.35.js`](../src/Version/0.35.js).

    - Species and Background variables

      Copy output under [`scripts/__output__/SpeciesJobData/0.35`](../scripts/__output__/SpeciesJobData/0.35) into [`src/Version/0.35.js`](../src/Version/0.35.js).

      ```bash
      pnpm tsx scripts/SpeciesJobData
      ```

    - Banned combos

      This is a little manual for now, check the logic, check the `_banned_combination` function
      in [`crawl-dir/0.35/crawl-ref/source/ng-restr.cc`](../crawl-dir/0.35/crawl-ref/source/ng-restr.cc)
      and cross reference with the species data
      in [`crawl-dir/0.35/crawl-ref/source/species-data.h`](../crawl-dir/0.35/crawl-ref/source/species-data.h).

      Pay careful attention to job names changing, race mutation changes, new races, etc.

          ```js
          // prettier-ignore
          exports.BannedCombos = {
            [Species.SP_FELID.id]: [Jobs.JOB_GLADIATOR.id, Jobs.JOB_BRIGAND.id, Jobs.JOB_HUNTER.id],
            [Species.SP_DEMIGOD.id]: [Jobs.JOB_BERSERKER.id, Jobs.JOB_CINDER_ACOLYTE.id, Jobs.JOB_CHAOS_KNIGHT.id, Jobs.JOB_MONK.id],
            [Species.SP_MUMMY.id]: [Jobs.JOB_SHAPESHIFTER.id, Jobs.JOB_STALKER.id],
            [Species.SP_POLTERGEIST.id]: [Jobs.JOB_SHAPESHIFTER.id, Jobs.JOB_STALKER.id],
            [Species.SP_REVENANT.id]: [Jobs.JOB_SHAPESHIFTER.id, Jobs.JOB_STALKER.id],
          };
          ```

    - Spell variables

      Content is copied to clipboard, paste directly into [`src/Version/0.35.js`](../src/Version/0.35.js).

      ```bash
      pnpm tsx scripts/get_spells 0.35.0
      ```

    - Unrand variables

      Content is copied to clipboard, paste directly into [`src/Version/0.35.js`](../src/Version/0.35.js).

      ```bash
      pnpm tsx scripts/get_unrands 0.35.0
      ```

    - Build the full list of unrands for supported versions.

      Content is copied to clipboard, paste directly into [`src/utils/Unrands.js`](../src/utils/Unrands.js).

      ```bash
      pnpm tsx scripts/Unrands
      ```

    - Ashenzari curses

      Copy output under [`scripts/__output__/AshenzariCurses.ts`](../scripts/__output__/AshenzariCurses.ts) into [`src/utils/AshenzariCurses.ts`](../src/utils/AshenzariCurses.ts).

      ```bash
      pnpm tsx scripts/AshenzariCurses
      ```

1.  Copy newly introduced unrand ids into `NEW_UNRAND_SET` in [`src/pages/search/components/ArtifactSearch.js`](../src/pages/search/components/ArtifactSearch.js):

    1. Open [`src/utils/Unrands.js`](../src/utils/Unrands.js).
    1. In `ById`, find the section comment for the new version (e.g. `// 0.35`).
    1. Copy each `id` from that section (e.g. `UNRAND_FIMBULWINTER`).
    1. Add those ids to `NEW_UNRAND_SET` in [`src/pages/search/components/ArtifactSearch.js`](../src/pages/search/components/ArtifactSearch.js).

1.  Add new branches to [`src/utils/Branch.js`](../src/utils/Branch.js) and new uniques to [`src/utils/Uniques.js`](../src/utils/Uniques.js).

    Compare [`branch-data.h`](../crawl-dir/0.35/crawl-ref/source/branch-data.h) and [`dat/mons`](../crawl-dir/0.35/crawl-ref/source/dat/mons) with the previous version.
    Branch names must match exactly, so add the short name, abbreviation and full name (e.g. `Gulch`, `a gutter gulch`).
    If the items in a new branch are not the same for every run of a seed (e.g. `Abyss`, `Trove`), also exclude it in [`addMorgue.js`](../src/pages/api/scrapePlayers/addMorgue.js).

    Items from a branch missing from `Branch.js` are not saved. The scraper logs `unknown branch [...]` to `dcsseeds_scrapePlayers_errors` and retries the morgue until the branch is added.

1.  Add tiles for new species and jobs to [`scripts/character_tiles.ts`](../scripts/character_tiles.ts) and set `LATEST` to the new version.

    - species are in `SP_RECOMMENDED_*` in [`rltiles/dc-gui.txt`](../crawl-dir/0.35/crawl-ref/source/rltiles/dc-gui.txt)
    - job outfits are in `tilep_job_default` in [`tilepick-p.cc`](../crawl-dir/0.35/crawl-ref/source/tilepick-p.cc)
    - if a tile was removed in the new version, prefix it with the last version that has it, e.g. `0.30:player/base/ogre_m`

    This writes the images for `/new`, it fails when a species, job or tile is missing. Requires ImageMagick.

    ```bash
    pnpm tsx scripts/character_tiles
    ```

1.  Visit http://localhost:3000/new to validate any new species and/or jobs for the new version.

1.  Visit http://localhost:3000/ and confirm the new unrands are shown in the search list.

1.  Visit http://localhost:3000/api/cache_unrand_query?window_size=5 to ensure `report.update_list` and `report.missing_keys` include the newest unrands.

    ```json
    {
      "data": {
        "times": [
          ["all unrand cache keys", 292.586291],
          ["missing_keys", 295.285584],
          ["calculate unrand results", 3294.135375],
          ["write results to cache", 285.715542]
        ],
        "cache_result": {
          "insert_dcsseeds_scrapePlayers_unrand_cache": {
            "affected_rows": 4
          }
        },
        "report": {
          "window_size": 5,
          "update_list": [
            "UNRAND_VAINGLORY",
            "UNRAND_FISTICLOAK",
            "UNRAND_JUSTICARS_REGALIA",
            "UNRAND_SKULL_OF_ZONGULDROK"
          ],
          "missing_keys": [
            "UNRAND_VAINGLORY",
            "UNRAND_FISTICLOAK",
            "UNRAND_JUSTICARS_REGALIA",
            "UNRAND_SKULL_OF_ZONGULDROK"
          ]
        }
      },
      "error": false
    }
    ```

1.  Visit http://localhost:3000/ and confirm the new unrands are shown in the search list (maybe with some seeds now after update above).

1.  Visit the url below and confirm the new unrands with matching `unrand_key` value have an initialized `result_list`.

    https://magic-graphql.iamnoah.com/console/data/default/schema/public/tables/dcsseeds_scrapePlayers_unrand_cache/browse
