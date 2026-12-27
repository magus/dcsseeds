import * as React from 'react';
import styled, { keyframes } from 'styled-components';

import { Sheet, get_character_layers, get_floor, load_sheet } from '../tiles';
import { Tile } from './Tile';
import { COLOR_TRANSITION } from './styles';

// The character standing on the dungeon floor, the only light on the page
export function Stage({ species, background, seed, rolling }) {
  const layers = get_character_layers({ species, background });

  // keep the floor of the last seed so it can fade out behind the new one
  const [floor_list, set_floor_list] = React.useState([seed]);
  const current_seed = floor_list[floor_list.length - 1];
  if (current_seed !== seed) set_floor_list([current_seed, seed]);

  return (
    <Container>
      {floor_list.map((floor_seed) => (
        <Floor key={`floor-${floor_seed}`} seed={floor_seed} light={floor_seed !== seed ? 0 : rolling ? 0.35 : 1} />
      ))}

      <Character key={rolling ? 'rolling' : `character-${seed}`} $rolling={rolling}>
        {layers.map(({ slot, tile, cut }) => (
          <CharacterLayer key={slot} tile={tile} cut={cut} />
        ))}
      </Character>
    </Container>
  );
}

// odd numbers, the character stands on the tile in the center
const FLOOR_COLUMNS = 11;
const FLOOR_ROWS = 9;

// One canvas, animating every tile as an element is slow enough to delay the color transition
const Floor = React.memo(function Floor({ seed, light }) {
  const canvas_ref = React.useRef();

  React.useEffect(() => light_up(canvas_ref.current, seed), [seed]);

  return (
    <FloorCanvas
      ref={canvas_ref}
      width={FLOOR_COLUMNS * Sheet.size}
      height={FLOOR_ROWS * Sheet.size}
      style={{ opacity: light }}
      aria-hidden
    />
  );
});

const LIGHT_STEPS = 4;
const LIGHT_STEP_MS = 80;
const LIGHT_TILE_DELAY_MS = 70;

// light up the tiles from the character outwards, returns a function to stop
function light_up(canvas, seed) {
  const context = canvas.getContext('2d');
  const tile_list = get_floor_tiles(seed);
  const skip_animation = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  let image;
  let stopped = false;
  let frame_id;
  let start;

  function draw(now) {
    if (start === undefined) start = now;
    let done = true;

    context.clearRect(0, 0, canvas.width, canvas.height);

    for (const { tile, column, row, distance } of tile_list) {
      const time = now - start - distance * LIGHT_TILE_DELAY_MS;
      const step = skip_animation ? LIGHT_STEPS : Math.min(Math.floor(time / LIGHT_STEP_MS), LIGHT_STEPS);
      if (step < LIGHT_STEPS) done = false;
      if (step <= 0) continue;

      context.globalAlpha = (get_light(distance) * step) / LIGHT_STEPS;
      context.drawImage(
        image,
        (tile % Sheet.columns) * Sheet.size,
        Math.floor(tile / Sheet.columns) * Sheet.size,
        Sheet.size,
        Sheet.size,
        column * Sheet.size,
        row * Sheet.size,
        Sheet.size,
        Sheet.size,
      );
    }

    if (!done) frame_id = requestAnimationFrame(draw);
  }

  load_sheet().then((sheet_image) => {
    if (stopped || !sheet_image) return;
    image = sheet_image;
    frame_id = requestAnimationFrame(draw);
  });

  return () => {
    stopped = true;
    cancelAnimationFrame(frame_id);
  };
}

function get_floor_tiles(seed) {
  const floor = get_floor(seed);
  const tile_list = [];

  for (let row = 0; row < FLOOR_ROWS; row++) {
    for (let column = 0; column < FLOOR_COLUMNS; column++) {
      const x = column - (FLOOR_COLUMNS - 1) / 2;
      const y = row - (FLOOR_ROWS - 1) / 2;
      tile_list.push({ tile: floor.next_tile(), column, row, distance: Math.sqrt(x * x + y * y) });
    }
  }

  return tile_list;
}

// light drops one step for each tile away from the character, same as in the game
function get_light(distance) {
  return Math.max(Math.pow(0.5, distance), 0.03);
}

const Container = styled.div`
  position: relative;
  width: calc(32px * var(--pixel));
  height: calc(32px * var(--pixel));
`;

const FloorCanvas = styled.canvas`
  position: absolute;
  top: 50%;
  left: 50%;
  width: calc(${FLOOR_COLUMNS * Sheet.size}px * var(--pixel));
  height: calc(${FLOOR_ROWS * Sheet.size}px * var(--pixel));
  transform: translate(-50%, -50%);
  pointer-events: none;
  image-rendering: pixelated;
  transition: opacity ${COLOR_TRANSITION};
`;

// moves in whole tile pixels
const land = keyframes`
  0% {
    transform: translateY(calc(var(--pixel) * -4px));
  }
  60% {
    transform: translateY(0);
  }
  80% {
    transform: translateY(calc(var(--pixel) * -1px));
  }
`;

const Character = styled.div`
  position: absolute;
  inset: 0;
  filter: drop-shadow(0 calc(var(--pixel) * 1px) 0 rgba(0, 0, 0, 0.55));

  @media (prefers-reduced-motion: no-preference) {
    animation: ${(props) => (props.$rolling ? 'none' : land)} 280ms steps(4);
  }
`;

const CharacterLayer = styled(Tile)`
  position: absolute;
  inset: 0;
`;
