import styled from 'styled-components';

import { Sheet } from '../tiles';

// One tile from the sprite sheet, drawn at `--pixel` screen pixels per tile pixel
export const Tile = styled.span.attrs(({ tile, cut, style }) => ({
  'aria-hidden': true,
  style: {
    ...style,
    '--column': tile % Sheet.columns,
    '--row': Math.floor(tile / Sheet.columns),
    clipPath: cut ? `inset(0 0 ${100 - (18 / Sheet.size) * 100}% 0)` : undefined,
  },
}))`
  --tile-size: calc(${Sheet.size}px * var(--pixel, 1));

  display: block;
  flex-shrink: 0;
  width: var(--tile-size);
  height: var(--tile-size);
  background-image: url(${Sheet.src});
  background-repeat: no-repeat;
  background-size: calc(var(--tile-size) * ${Sheet.columns}) calc(var(--tile-size) * ${Sheet.rows});
  background-position: calc(var(--tile-size) * var(--column) * -1) calc(var(--tile-size) * var(--row) * -1);
  image-rendering: pixelated;
`;
