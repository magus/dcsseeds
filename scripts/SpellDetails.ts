#!/usr/bin/env node
// Generates `scripts/__output__/SpellDetails/<version>`, one record per spell in the version's `SpellList`
//
// Not committed, these fields are too large or inconsistent across versions for `SpellList`
//
// Only reads from `crawl-dir`, it never resets or modifies the submodules
//
//   pnpm tsx scripts/SpellDetails         all active versions
//   pnpm tsx scripts/SpellDetails 0.35    single version

import fs from 'fs';
import path from 'path';

import Version from 'src/Version';
import { CPPCompiler } from 'scripts/cpp-parse/CPPCompiler';

import * as crawl_dir from './crawl_dir';
import { get_tile_map } from './get_tile_map';

type DiceDamage = {
  type: 'dice';
  // number of dice
  dice: number;
  // `split`  value is the maximum total, shared between all dice (calcdice_calculator)
  // `die`    value is the size of each die (dicedef_calculator)
  value: 'split' | 'die';
  // value = base + floor((power * mult[0]) / mult[1])
  base: number;
  mult: [number, number];
  // number of separate hits, e.g. Foxfire, or the expression which calculates it
  count?: number | string;
};

type CodeDamage = {
  type: 'code';
  // no table has these numbers, this is the expression in spl-cast.cc which calculates them
  source: string;
  count?: number | string;
};

type Damage = DiceDamage | CodeDamage;

type Zap = {
  id: string;
  name: string;
  damage: null | DiceDamage;
  // accuracy = base + floor((power * mult[0]) / mult[1])
  // for enchantments this modifies power instead
  accuracy: null | 'automatic' | { base: number; mult: [number, number] };
  colour: string;
  is_enchantment: boolean;
  flavour: string;
  can_beam: boolean;
  is_explosion: boolean;
  // since 0.34
  tile_beam: null | string;
  tile_explode: null | string;
};

type SpellDetails = {
  id: string;
  name: string;
  version: string;
  level: number;
  schools: Array<string>;
  flags: Array<string>;
  power_cap: number;
  // range at zero power and at `power_cap`
  range: { min: number; max: number };
  noise: number;
  description: null | string;
  // a few older descriptions are lua which depends on the player, the source is kept as is
  description_lua?: string;
  damage: null | Damage;
  // beam data for spells which fire one, e.g. element, colour and tiles
  zap: null | Zap;
  image_url: string;
};

const OUTPUT_DIR = path.join(__dirname, '__output__', 'SpellDetails');

(async function run() {
  const [, , only_version] = process.argv;
  const version_list = only_version ? [Version.get_version_key(only_version)] : Version.ActiveList;

  fs.mkdirSync(OUTPUT_DIR, { recursive: true });

  for (const version_enum of version_list) {
    const metadata = Version.get_metadata(version_enum);
    const spell_list = await get_spell_details(metadata);

    // one record per line keeps diffs between versions readable
    const lines = spell_list.map((spell) => `  ${JSON.stringify(spell)}`);
    const filepath = path.join(OUTPUT_DIR, metadata.Name);
    fs.writeFileSync(filepath, `[\n${lines.join(',\n')}\n]\n`);

    const count = (fn: (_spell: SpellDetails) => unknown) => spell_list.filter(fn).length;
    console.info(metadata.Name, {
      spells: spell_list.length,
      dice: count((s) => s.damage?.type === 'dice'),
      code: count((s) => s.damage?.type === 'code'),
      no_damage: count((s) => !s.damage),
      lua: count((s) => s.description_lua),
      no_description: spell_list.filter((s) => !s.description && !s.description_lua).map((s) => s.name),
    });
  }
})().catch((error) => {
  console.error(error);
  process.exit(1);
});

async function get_spell_details(metadata: any): Promise<Array<SpellDetails>> {
  const version = metadata.Name;
  const tag = get_tag(metadata);

  const source_dir = crawl_dir.dir(version, 'crawl-ref/source');
  const read = (file: string) => fs.readFileSync(path.join(source_dir, file), 'utf8');

  const row_map = get_spell_rows(read('spl-data.h'), (name) => find_constant(source_dir, name));
  const descriptions = parse_descriptions(read('dat/descript/spells.txt'));
  const zaps = parse_zaps(read('zap-data.h'), read('beam.cc'));
  const spell_zaps = parse_spell_zaps(read('spl-zap.cc'));
  const code_damage = parse_code_damage(read('spl-cast.cc'));
  const tile_map = await get_tile_map({ version, file_list: ['dc-spells.txt'] });

  return metadata.SpellList.map(({ name }: { name: string }) => {
    const row = row_map.get(name);
    if (!row) throw new Error(`[${version}] missing spell data for [${name}]`);

    const tile_path = tile_map.get(row.tile);
    if (!tile_path) throw new Error(`[${version}] missing tile for [${name}]`);

    const zap_id = spell_zaps.get(row.id);
    const zap = zap_id ? zaps.get(zap_id)?.() : null;
    if (zap_id && !zap) throw new Error(`[${version}] missing zap [${zap_id}] for [${name}]`);

    // same order as the game, spell specific code first then zap damage
    const code = code_damage.code.get(row.id);
    let damage: null | Damage = code ? { type: 'code', source: code } : zap?.damage || null;
    const count = code_damage.count.get(row.id);
    if (damage && count) damage = { ...damage, count };

    const text = descriptions.get(`${name} spell`.toLowerCase()) || null;
    const is_lua = text?.includes('{{');

    const { tile, ...stats } = row;
    return {
      id: stats.id,
      name,
      version,
      level: stats.level,
      schools: stats.schools,
      flags: stats.flags,
      power_cap: stats.power_cap,
      range: stats.range,
      noise: stats.noise,
      description: is_lua ? null : text,
      ...(is_lua ? { description_lua: text } : {}),
      damage,
      zap: zap || null,
      image_url: crawl_dir.github(tag, tile_path[0]),
    };
  });
}

// release tag from generated unrands, e.g. 0.35 → 0.35.0
function get_tag(metadata: any): string {
  const match = metadata.UnrandList[0].image_url.match(/\/crawl\/crawl\/([^/]+)\//);
  if (!match) throw new Error(`[${metadata.Name}] unable to find release tag`);
  return match[1];
}

// value of a named constant from the headers
// e.g. `#define LOS_RADIUS 8` or `const int POLAR_VORTEX_RADIUS = 5;`
function find_constant(source_dir: string, name: string): number {
  const regex = new RegExp(`(?:#define ${name}\\s+|\\bint ${name}\\s*=\\s*)(\\d+)\\b`);

  for (const file of fs.readdirSync(source_dir)) {
    if (!file.endsWith('.h')) continue;
    const match = fs.readFileSync(path.join(source_dir, file), 'utf8').match(regex);
    if (match) return Number(match[1]);
  }

  throw new Error(`missing constant [${name}]`);
}

function get_spell_rows(spl_data_h: string, find: (_name: string) => number) {
  const row_map = new Map<string, any>();
  const constants: Record<string, number> = {};

  function number(value: any) {
    if (Number.isInteger(Number(value))) return Number(value);
    return (constants[value] ??= find(value));
  }

  const strip = (value: string) => value.replace(/^\w+::/, '');

  CPPCompiler(spl_data_h).traverse({
    Assignment: {
      enter(node: any) {
        if (node.name.value !== 'spelldata[]') return;

        for (const { fields } of node.value.fields) {
          const values = fields.map((field: any) => field.params.map((p: any) => p.value));
          const [[id], [name], schools, flags, [level], [power_cap], [min], [max], [noise]] = values;
          // before 0.30 there is an additional `effect_noise` field ahead of tile
          const [tile] = values[values.length - 1];

          if (row_map.has(name)) throw new Error(`duplicate spell name [${name}]`);

          row_map.set(name, {
            id,
            schools: schools.filter((v: any) => v !== '|').map(strip),
            flags: flags
              .filter((v: any) => v !== '|')
              .map(strip)
              .filter((v: string) => v !== 'none'),
            level: number(level),
            power_cap: number(power_cap),
            range: { min: number(min), max: number(max) },
            noise: number(noise),
            tile: String(tile).replace(/^TILEG_/, ''),
          });
        }
      },
    },
  });

  return row_map;
}

function strip_comments(source: string) {
  return source.replace(/\/\*[^]*?\*\/|\/\/.*$/gm, '');
}

// text between matching braces, `start` is the index of the opening brace
function read_block(source: string, start: number) {
  let depth = 0;
  for (let i = start; i < source.length; i++) {
    if (source[i] === '"') {
      i = source.indexOf('"', i + 1);
      if (i < 0) break;
    } else if (source[i] === '{') depth++;
    else if (source[i] === '}' && --depth === 0) return source.slice(start + 1, i);
  }
  throw new Error('unbalanced braces');
}

// split on commas which are not inside strings, templates, calls or braces
function split_fields(source: string) {
  const fields = [];
  let depth = 0;
  let quoted = false;
  let current = '';
  for (const char of source) {
    if (char === '"') quoted = !quoted;
    else if (!quoted && '<({'.includes(char)) depth++;
    else if (!quoted && '>)}'.includes(char)) depth--;

    if (char === ',' && !quoted && depth === 0) {
      fields.push(current.trim());
      current = '';
    } else {
      current += char;
    }
  }
  if (current.trim()) fields.push(current.trim());
  return fields;
}

function calculator(value: undefined | string) {
  if (!value || value === 'nullptr') return null;
  const match = value.match(/^new (\w+)_calculator<([^>]*)>(?:\(\))?$/);
  if (!match) throw new Error(`unrecognized calculator [${value}]`);
  return { type: match[1], args: match[2].split(',').map((arg) => arg.trim()) };
}

function integer(value: string) {
  const result = Number(value);
  if (!Number.isInteger(result)) throw new Error(`expected integer [${value}]`);
  return result;
}

function parse_damage(value: undefined | string): null | DiceDamage {
  const calc = calculator(value);
  if (!calc) return null;
  if (!['calcdice', 'dicedef'].includes(calc.type)) throw new Error(`unrecognized damage [${value}]`);

  const [dice, base, num, den] = calc.args.map(integer);
  return { type: 'dice', dice, value: calc.type === 'calcdice' ? 'split' : 'die', base, mult: [num, den] };
}

function parse_accuracy(value: undefined | string): Zap['accuracy'] {
  const calc = calculator(value);
  if (!calc) return null;
  if (calc.type !== 'tohit') throw new Error(`unrecognized accuracy [${value}]`);
  if (calc.args[0] === 'AUTOMATIC_HIT') return 'automatic';

  const [base, num = 0, den = 1] = calc.args.map(integer);
  return { base, mult: [num, den] };
}

function parse_zaps(zap_data_h: string, beam_cc: string) {
  // field order changes between versions, read it from the struct
  const struct_start = beam_cc.indexOf('{', beam_cc.indexOf('struct zap_info'));
  const field_names = strip_comments(read_block(beam_cc, struct_start))
    .split(';')
    .map((line) => line.trim().match(/(\w+)$/)?.[1])
    .filter(Boolean) as Array<string>;

  const source = strip_comments(zap_data_h);
  const table = read_block(source, source.indexOf('{', source.indexOf('zap_data[]')));

  // parsed on demand, rows no player spell uses can have values which do not make sense
  const zaps = new Map<string, () => Zap>();

  for (const row of split_fields(table)) {
    // hexes are built by a helper which only takes the parts which differ
    // e.g. `_mon_hex_zap(ZAP_PORKALATOR, BEAM_PORKALATOR, 100, RED)`
    const hex = row.match(/^_mon_hex_zap\((.*)\)$/);
    if (hex) {
      const [id, flavour, ...rest] = split_fields(hex[1]);
      const colour = rest.find((value) => /^[A-Z]/.test(value)) || 'BLACK';
      zaps.set(id, () => ({
        id,
        name: '',
        damage: null,
        accuracy: null,
        colour,
        is_enchantment: true,
        flavour,
        can_beam: false,
        is_explosion: false,
        tile_beam: null,
        tile_explode: null,
      }));
      continue;
    }

    if (!row.startsWith('{')) throw new Error(`unrecognized zap [${row}]`);

    const values = split_fields(read_block(row, 0));
    const field: Record<string, undefined | string> = {};
    field_names.forEach((name, i) => (field[name] = values[i]));

    const tile = (value: undefined | string) => (value && value !== '0' ? value : null);
    const text = (name: string) => {
      const value = field[name];
      if (value === undefined) throw new Error(`zap missing [${name}] in [${row}]`);
      return value;
    };

    zaps.set(text('ztype'), () => ({
      id: text('ztype'),
      name: text('name').replace(/^"|"$/g, ''),
      damage: parse_damage(field.player_damage),
      accuracy: parse_accuracy(field.player_tohit),
      colour: text('colour'),
      is_enchantment: text('is_enchantment') === 'true',
      flavour: text('flavour'),
      can_beam: text('can_beam') === 'true',
      is_explosion: text('is_explosion') === 'true',
      tile_beam: tile(field.tile_beam),
      tile_explode: tile(field.tile_explode),
    }));
  }

  return zaps;
}

function parse_spell_zaps(spl_zap_cc: string) {
  const spell_zaps = new Map<string, string>();
  for (const [, spell, zap] of strip_comments(spl_zap_cc).matchAll(/\{\s*(SPELL_\w+),\s*(ZAP_\w+),?\s*\}/g)) {
    // first entry wins, same as `spell_to_zap`
    if (!spell_zaps.has(spell)) spell_zaps.set(spell, zap);
  }
  return spell_zaps;
}

// damage the game calculates with spell specific code rather than from the zap table
function parse_code_damage(spl_cast_cc: string) {
  const source = strip_comments(spl_cast_cc);
  const code = new Map<string, string>();
  const count = new Map<string, number | string>();

  function body(signature: RegExp) {
    const match = signature.exec(source);
    if (!match) throw new Error(`missing function ${signature}`);
    return read_block(source, source.indexOf('{', match.index));
  }

  // [spell ids, statements] for each group of case labels
  function* cases(text: string): Generator<[Array<string>, string]> {
    for (const [, labels, statements] of text.matchAll(
      /((?:case SPELL_\w+:\s*)+)([^]*?)(?=\bcase SPELL_|\bdefault:)/g,
    )) {
      yield [Array.from(labels.matchAll(/SPELL_\w+/g), ([id]) => id), statements.replace(/\s+/g, ' ').trim()];
    }
  }

  // the display function can override `_spell_damage`, so it is applied last
  for (const signature of [/dice_def _spell_damage\([^)]*\)\s*\{/, /string spell_damage_string\([^)]*\)\s*\{/]) {
    for (const [spells, statements] of cases(body(signature))) {
      const multiplier = statements.match(/^mult = (?:"(\d+)x"|make_stringf\("%dx", ([^;]*)\));/);
      for (const spell of spells) {
        if (multiplier) count.set(spell, multiplier[2] || Number(multiplier[1]));
        else code.set(spell, statements.replace(/^return ([^;]*);$/, '$1'));
      }
    }
  }

  return { code, count };
}

function parse_descriptions(spells_txt: string) {
  const descriptions = new Map<string, string>();

  for (const entry of spells_txt.split(/^%%%%$/m)) {
    const [key, ...lines] = entry.trim().split('\n');
    if (!key) continue;

    const text = lines.join('\n').trim();
    descriptions.set(
      key.toLowerCase(),
      // unwrap lines within each paragraph, leave lua source as is
      text.includes('{{')
        ? text
        : text
            .split(/\n\s*\n/)
            .map((paragraph) => paragraph.replace(/\s*\n\s*/g, ' '))
            .join('\n\n'),
    );
  }

  return descriptions;
}
