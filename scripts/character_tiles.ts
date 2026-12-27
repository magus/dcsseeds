#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import child_process from 'node:child_process';

import Version from 'src/Version';
import * as crawl_dir from 'scripts/crawl_dir';

// Builds the sprite sheet for /new from the crawl tiles in `crawl-dir`
//
//   pnpm tsx scripts/character_tiles
//
// requires ImageMagick (`brew install imagemagick`)
//
// Every cell is one 32x32 tile, a list of files is flattened back to front into a single cell.
// Paths are relative to `rltiles` in the latest version, prefix with a version for tiles
// removed since then, e.g. `0.30:player/base/ogre_m`

const TILE_SIZE = 32;
const COLUMN_COUNT = 16;
const LATEST = '0.35';

const OUTPUT_IMAGE = 'public/images/character-tiles.png';
const OUTPUT_DATA = 'src/pages/new/character_tiles.json';

// What each species can wear, from `tilep_calc_flags` in tilepick-p.cc
// e.g. a naga has no legs so boots and pants are hidden, and robes are cut above the tail
type Shape = 'humanoid' | 'horned' | 'tail' | 'octopode' | 'bare';

type SpeciesTiles = {
  shape?: Shape;
  base: string;
  hair?: string;
  beard?: string;
};

// See `SP_RECOMMENDED_*` in rltiles/dc-gui.txt
const SPECIES: Record<string, SpeciesTiles> = {
  SP_ARMATAUR: { shape: 'tail', base: '0.34:player/base/armataur', hair: 'short_black' },
  SP_BARACHI: { base: 'player/base/frog_m' },
  SP_BASE_DRACONIAN: { shape: 'horned', base: 'player/base/draconian' },
  // removed before crawl had these tiles, crawl itself draws them as a gale centaur
  SP_CENTAUR: { shape: 'tail', base: 'player/base/gale_centaur_m', hair: 'short_black' },
  SP_COGLIN: { base: 'player/base/coglin', hair: 'short_brown' },
  SP_DEEP_DWARF: { base: 'player/base/deep_dwarf_m', beard: 'garibaldi_white' },
  SP_DEEP_ELF: { base: 'player/base/deep_elf_f', hair: 'elf_white' },
  SP_DEMIGOD: { base: 'player/base/demigod_f', hair: 'short_black' },
  SP_DEMONSPAWN: { base: 'player/base/demonspawn_pink' },
  SP_DJINNI: { shape: 'tail', base: 'player/base/djinni_red_f', hair: 'part2_red' },
  SP_FELID: { shape: 'bare', base: 'player/felids/cat3' },
  SP_FORMICID: { base: 'player/base/formicid' },
  SP_GALE_CENTAUR: { shape: 'tail', base: 'player/base/gale_centaur_m', hair: 'fem_yellow' },
  SP_GARGOYLE: { base: 'player/base/gargoyle_m' },
  SP_GHOUL: { base: 'player/base/ghoul_m' },
  SP_GNOLL: { base: 'player/base/gnoll_m' },
  SP_HALFLING: { base: 'player/base/halfling_m', hair: 'short_brown' },
  SP_HILL_ORC: { base: 'player/base/orc_m' },
  SP_HUMAN: { base: 'player/base/human_f', hair: 'short_black' },
  SP_KOBOLD: { base: 'player/base/kobold_m' },
  SP_MERFOLK: { shape: 'tail', base: 'player/base/merfolk_water_f', hair: 'green' },
  SP_METEORAN: { base: 'player/base/meteoran_f' },
  SP_MINOTAUR: { shape: 'horned', base: 'player/base/minotaur_m' },
  SP_MOUNTAIN_DWARF: { base: 'player/base/dwarf_m', hair: 'mountain_man', beard: 'garibaldi_red' },
  SP_MUMMY: { base: 'player/base/mummy_m' },
  SP_NAGA: { shape: 'tail', base: 'player/base/naga_green_f', hair: 'part2_red' },
  SP_OCTOPODE: { shape: 'octopode', base: 'player/base/octopode1' },
  SP_OGRE: { base: '0.30:player/base/ogre_m' },
  SP_ONI: { base: 'player/base/oni_red_m', hair: 'short_black' },
  SP_PALENTONGA: { shape: 'tail', base: '0.29:player/base/palentonga_m' },
  SP_POLTERGEIST: { shape: 'bare', base: 'player/base/poltergeist' },
  SP_REVENANT: { base: 'player/base/revenant' },
  SP_SPRIGGAN: { base: 'player/base/spriggan_m', beard: 'medium_green' },
  SP_TENGU: { base: 'player/base/tengu_winged_f', hair: 'short_black' },
  SP_TROLL: { base: 'player/base/troll_f', hair: 'troll' },
  SP_VAMPIRE: { base: 'player/base/vampire_m', hair: 'arwen' },
  SP_VINE_STALKER: { base: 'player/base/vine_stalker_green_f' },
};

type JobTiles = {
  icon: string;
  outfit: {
    cloak?: string;
    legs?: string;
    boots?: string;
    body?: string;
    gloves?: string;
    head?: string;
    // full helmets hide hair and beard
    helm?: string;
    hand1?: string;
    hand2?: string;
  };
};

// See `tilep_job_default` in tilepick-p.cc for the default outfit of each job
// Jobs that only show their equipment in crawl use something close to their starting gear instead
const JOBS: Record<string, JobTiles> = {
  JOB_ABYSSAL_KNIGHT: {
    icon: '0.29:gui/backgrounds/AK',
    outfit: { legs: 'leg_armour03', body: 'shoulder_pad', helm: 'helm_plume', hand1: 'sword_black' },
  },
  JOB_AIR_ELEMENTALIST: {
    icon: 'gui/backgrounds/AE',
    outfit: { boots: 'short_brown', body: 'robe_cyan', hand1: 'gandalf', hand2: 'misc/book_cyan_dim' },
  },
  JOB_ALCHEMIST: {
    icon: 'gui/backgrounds/Al',
    outfit: { boots: 'short_brown', body: 'robe_green', hand1: 'gandalf', hand2: 'misc/book_green_dim' },
  },
  JOB_ARCANE_MARKSMAN: {
    icon: '0.29:gui/backgrounds/AM',
    outfit: { boots: 'short_brown', body: 'robe_blue_green', head: 'hat_archer', hand1: 'great_bow' },
  },
  JOB_ARTIFICER: {
    icon: 'gui/backgrounds/Ar',
    outfit: { legs: 'pants_black', body: 'leather_armour', hand1: 'sceptre' },
  },
  JOB_ASSASSIN: {
    // renamed to brigand
    icon: 'gui/backgrounds/Br',
    outfit: {
      cloak: 'black',
      legs: 'pants_black',
      boots: 'short_brown2',
      body: 'shirt_black3',
      gloves: 'glove_black',
      head: 'ninja_black',
      hand1: 'sword_thief',
    },
  },
  JOB_BERSERKER: {
    icon: 'gui/backgrounds/Be',
    outfit: { legs: 'belt_redbrown', body: 'animal_skin', hand1: 'war_axe' },
  },
  JOB_BRIGAND: {
    icon: 'gui/backgrounds/Br',
    outfit: {
      cloak: 'black',
      legs: 'pants_black',
      boots: 'short_brown2',
      body: 'shirt_black3',
      gloves: 'glove_black',
      head: 'ninja_black',
      hand1: 'sword_thief',
    },
  },
  JOB_CHAOS_KNIGHT: {
    icon: 'gui/backgrounds/CK',
    outfit: { legs: 'pants_short_darkbrown', body: 'mesh_black', head: 'clown1', hand1: 'flail' },
  },
  JOB_CINDER_ACOLYTE: {
    icon: 'gui/backgrounds/CA',
    outfit: { boots: 'short_brown', body: 'robe_red_gold', hand1: 'mace', hand2: 'misc/torch2' },
  },
  JOB_CONJURER: {
    icon: 'gui/backgrounds/Cj',
    outfit: {
      boots: 'short_brown',
      body: 'robe_purple',
      head: 'gandalf',
      hand1: 'staff_mage_two',
      hand2: 'misc/book_red_dim',
    },
  },
  JOB_DELVER: {
    icon: 'gui/backgrounds/De',
    outfit: {
      cloak: 'green',
      legs: 'pants_short_gray',
      boots: 'middle_brown2',
      body: 'leather_jacket',
      head: 'hood_green',
      hand1: 'pick_axe',
    },
  },
  JOB_EARTH_ELEMENTALIST: {
    icon: 'gui/backgrounds/EE',
    outfit: { boots: 'short_brown', body: 'robe_yellow', hand1: 'gandalf', hand2: 'misc/book_yellow_dim' },
  },
  JOB_ENCHANTER: {
    icon: 'gui/backgrounds/En',
    outfit: {
      boots: 'short_brown',
      body: 'robe_yellow',
      head: 'gandalf',
      hand1: 'staff_mage',
      hand2: 'misc/book_blue_dim',
    },
  },
  JOB_FIGHTER: {
    icon: 'gui/backgrounds/Fi',
    outfit: {
      boots: 'middle_gray',
      legs: 'leg_armour01',
      body: 'scalemail',
      hand1: 'long_sword_slant',
      hand2: 'kite_shield_kite1',
    },
  },
  JOB_FIRE_ELEMENTALIST: {
    icon: 'gui/backgrounds/FE',
    outfit: { boots: 'short_brown', body: 'robe_red', hand1: 'gandalf', hand2: 'misc/book_red_dim' },
  },
  JOB_FORGEWRIGHT: {
    icon: 'gui/backgrounds/Fw',
    outfit: { boots: 'short_brown', body: 'robe_green', hand1: 'hammer', hand2: 'misc/book_green_dim' },
  },
  JOB_GLADIATOR: {
    icon: 'gui/backgrounds/Gl',
    outfit: { legs: 'belt_gray', boots: 'middle_gray', body: 'belt1', helm: 'iron1', hand1: 'trident' },
  },
  JOB_HEDGE_WIZARD: {
    icon: 'gui/backgrounds/HW',
    outfit: {
      boots: 'short_brown',
      body: 'gandalf_g',
      head: 'gandalf',
      hand1: 'gandalf',
      hand2: 'misc/book_cyan_dim',
    },
  },
  JOB_HEXSLINGER: {
    icon: 'gui/backgrounds/HS',
    outfit: { cloak: 'red', boots: 'short_brown', body: 'robe_brown', head: 'hat_black', hand1: 'sling' },
  },
  JOB_HUNTER: {
    icon: 'gui/backgrounds/Hu',
    outfit: {
      legs: 'pants_darkgreen',
      boots: 'middle_brown3',
      body: 'legolas',
      head: 'feather_green',
      hand1: 'shortbow',
    },
  },
  JOB_ICE_ELEMENTALIST: {
    icon: 'gui/backgrounds/IE',
    outfit: { boots: 'short_brown', body: 'robe_blue', hand1: 'gandalf', hand2: 'misc/book_blue_dim' },
  },
  JOB_MONK: {
    icon: 'gui/backgrounds/Mo',
    outfit: { body: 'monk_black', hand1: 'quarterstaff' },
  },
  JOB_MYSTIC: {
    icon: 'gui/backgrounds/My',
    outfit: { boots: 'short_brown', body: 'robe_white_green', hand1: 'gandalf', hand2: 'misc/spark' },
  },
  JOB_NECROMANCER: {
    icon: 'gui/backgrounds/Ne',
    outfit: { boots: 'short_brown', body: 'robe_black', hand1: 'staff_skull', hand2: 'misc/book_black' },
  },
  JOB_REAVER: {
    icon: 'gui/backgrounds/Re',
    outfit: {
      legs: 'pants_black',
      boots: 'middle_brown3',
      body: 'leather_red',
      hand1: 'falchion',
      hand2: 'misc/book_magenta_dim',
    },
  },
  JOB_SHAPESHIFTER: {
    icon: 'gui/backgrounds/Sh',
    outfit: { boots: 'short_brown', body: 'robe_rainbow', hand1: 'staff_ruby', hand2: 'misc/book_magenta_dim' },
  },
  JOB_SKALD: {
    // removed before jobs had icons, charms was their magic school
    icon: '0.29:gui/skills/charms',
    outfit: {
      cloak: 'blue',
      boots: 'middle_gray',
      legs: 'belt_gray',
      body: 'shirt_white3',
      gloves: 'glove_gray',
      helm: 'iron1',
      hand1: 'spear',
    },
  },
  JOB_STALKER: {
    icon: 'gui/backgrounds/St',
    outfit: {
      cloak: 'green',
      legs: 'pants_short_gray',
      boots: 'middle_brown2',
      body: 'leather_jacket',
      gloves: 'glove_wrist_purple',
      head: 'hood_green',
      hand1: 'sword_thief',
      hand2: 'misc/book_green_dim',
    },
  },
  JOB_SUMMONER: {
    icon: 'gui/backgrounds/Su',
    outfit: {
      boots: 'short_brown',
      body: 'robe_brown',
      head: 'gandalf',
      hand1: 'staff_ring_blue',
      hand2: 'misc/book_yellow_dim',
    },
  },
  JOB_TRANSMUTER: {
    icon: 'gui/backgrounds/Tm',
    outfit: { boots: 'short_brown', body: 'robe_rainbow', hand1: 'staff_ruby', hand2: 'misc/book_magenta_dim' },
  },
  JOB_VENOM_MAGE: {
    icon: '0.31:gui/backgrounds/VM',
    outfit: { boots: 'short_brown', body: 'robe_green', hand1: 'gandalf', hand2: 'misc/book_green_dim' },
  },
  JOB_WANDERER: {
    icon: 'gui/backgrounds/Wn',
    outfit: { legs: 'pants_short_brown', boots: 'middle_brown3', body: 'shirt_hawaii' },
  },
  JOB_WARPER: {
    icon: 'gui/backgrounds/Wr',
    outfit: {
      cloak: 'red',
      boots: 'short_brown',
      body: 'robe_brown',
      head: 'gandalf',
      hand1: 'saruman',
      hand2: 'misc/book_white',
    },
  },
  JOB_WIZARD: {
    // renamed to hedge wizard
    icon: '0.28:gui/backgrounds/Wz',
    outfit: {
      boots: 'short_brown',
      body: 'gandalf_g',
      head: 'gandalf',
      hand1: 'gandalf',
      hand2: 'misc/book_cyan_dim',
    },
  },
};

// Only the darker floors, the character has to stand out on top of them
// The accent is an rgb color for the page, a brighter version of the colors in the floor
const FLOORS = {
  'acidic_floor': '122 240 110',
  'bog_green': '110 220 160',
  'cobble_blood': '240 128 118',
  'crypt': '214 205 170',
  'crystal_floor': '100 225 225',
  'floor_nerves': '255 150 90',
  'frozen': '150 190 255',
  'lair': '130 225 110',
  'marble_floor': '190 160 255',
  'metal_silver': '170 195 230',
  'mosaic': '225 205 95',
  'moss': '140 225 120',
  'necro_squares': '120 215 215',
  'orc': '245 160 85',
  'pebble_brown': '225 185 125',
  'snake-a': '120 225 140',
  'spider': '215 165 205',
  'sprouting_stone': '140 220 130',
  'swamp': '240 175 90',
  'volcanic_floor': '255 125 105',
  'zot_diamonds': '150 165 255',
};

const FLOOR_VARIANT_COUNT = 4;

function run() {
  const sheet = new Sheet();

  const species: Record<string, object> = {};
  for (const [id, tiles] of Object.entries(SPECIES)) {
    const shape = tiles.shape || 'humanoid';
    const hair = tiles.hair && `player/hair/${tiles.hair}`;
    const beard = tiles.beard && `player/beard/${tiles.beard}`;
    const body = shape === 'humanoid' || shape === 'tail' ? 'player/body/animal_skin' : null;

    species[id] = {
      shape,
      icon: sheet.add(tiles.base, body, hair, beard),
      base: sheet.add(tiles.base),
      hair: hair && sheet.add(hair),
      beard: beard && sheet.add(beard),
    };
  }

  const jobs: Record<string, object> = {};
  for (const [id, tiles] of Object.entries(JOBS)) {
    const outfit: Record<string, number> = {};
    for (const [slot, name] of Object.entries(tiles.outfit)) {
      const slot_dir = slot === 'helm' ? 'head' : slot;
      outfit[slot] = sheet.add(`player/${slot_dir}/${name}`);
    }

    jobs[id] = { icon: sheet.add(tiles.icon), outfit };
  }

  const floors = [];
  for (const [name, accent] of Object.entries(FLOORS)) {
    floors.push({ name, accent, tiles: list_floor_variants(name).map((file) => sheet.add(file)) });
  }

  validate_versions();

  sheet.write(OUTPUT_IMAGE);

  const data = { size: TILE_SIZE, columns: COLUMN_COUNT, rows: sheet.row_count(), species, jobs, floors };
  fs.writeFileSync(OUTPUT_DATA, `${JSON.stringify(data, null, 2)}\n`);
  child_process.execFileSync('pnpm', ['exec', 'prettier', '--write', OUTPUT_DATA]);

  console.info(`📋 Generated [${OUTPUT_IMAGE}] and [${OUTPUT_DATA}] with ${sheet.cell_list.length} tiles`);
}

// fail here instead of on the page when a new version adds a species or job
function validate_versions() {
  const missing = new Set<string>();

  for (const version of Object.keys(Version.Enum)) {
    const metadata = Version.get_metadata(version);

    for (const id of Object.keys(metadata.Species)) {
      if (!SPECIES[id]) missing.add(id);
    }
    for (const id of Object.keys(metadata.Jobs)) {
      if (!JOBS[id]) missing.add(id);
    }
  }

  if (missing.size) {
    throw new Error(`Missing tiles for [${Array.from(missing).join(', ')}]`);
  }
}

function list_floor_variants(name: string) {
  const floor_dir = path.join(rltiles_dir(LATEST), 'dngn/floor');
  const variant_regex = new RegExp(`^${name}_?\\d+\\.png$`);

  const variant_list = fs
    .readdirSync(floor_dir)
    .filter((file) => variant_regex.test(file))
    .sort()
    .slice(0, FLOOR_VARIANT_COUNT)
    .map((file) => `dngn/floor/${path.basename(file, '.png')}`);

  if (variant_list.length !== FLOOR_VARIANT_COUNT) {
    throw new Error(`Expected ${FLOOR_VARIANT_COUNT} variants of floor [${name}], found ${variant_list.length}`);
  }

  return variant_list;
}

function rltiles_dir(version: string) {
  return crawl_dir.dir(version, 'crawl-ref/source/rltiles');
}

function tile_path(file: string) {
  // e.g. `0.30:player/base/ogre_m`
  const [name, version = LATEST] = file.split(':').reverse();
  const filepath = path.join(rltiles_dir(version), `${name}.png`);

  if (!fs.existsSync(filepath)) {
    throw new Error(`Missing tile [${file}] at [${filepath}]`);
  }

  return filepath;
}

class Sheet {
  cell_list: Array<Array<string>> = [];
  index_by_key = new Map<string, number>();

  // returns the index of the cell in the sheet, reading left to right and top to bottom
  add(...file_list: Array<string | null | undefined>) {
    const cell = file_list.filter((file): file is string => !!file).map(tile_path);
    const key = cell.join('+');

    if (!this.index_by_key.has(key)) {
      this.index_by_key.set(key, this.cell_list.length);
      this.cell_list.push(cell);
    }

    return this.index_by_key.get(key) as number;
  }

  row_count() {
    return Math.ceil(this.cell_list.length / COLUMN_COUNT);
  }

  write(filepath: string) {
    const width = COLUMN_COUNT * TILE_SIZE;
    const height = this.row_count() * TILE_SIZE;
    const args = ['-size', `${width}x${height}`, 'xc:none'];

    this.cell_list.forEach((cell, i) => {
      const x = (i % COLUMN_COUNT) * TILE_SIZE;
      const y = Math.floor(i / COLUMN_COUNT) * TILE_SIZE;

      for (const file of cell) {
        args.push(file, '-geometry', `+${x}+${y}`, '-composite');
      }
    });

    args.push('-strip', '-define', 'png:compression-level=9', `PNG32:${filepath}`);
    child_process.execFileSync('magick', args);
  }
}

run();
