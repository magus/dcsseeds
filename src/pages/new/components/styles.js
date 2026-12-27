import { css } from 'styled-components';

// Wide enough for species, character and background next to each other
export const WIDE = '@media (min-width: 1000px)';
export const NARROW = '@media (max-width: 759px)';
// Phones with the browser toolbars visible
export const NARROW_SHORT = '@media (max-width: 759px) and (max-height: 760px)';
// Not enough space for the longest names next to anything else, e.g. Earth Elementalist
export const COMPACT = '@media (max-width: 1279px)';
export const LARGE = '@media (min-width: 1700px) and (min-height: 920px)';
export const HOVER = '@media (hover: hover)';

// The seed changes the color of the page and the floor
export const COLOR_TRANSITION = '400ms cubic-bezier(0.2, 0.8, 0, 1)';

// Cut one square out of each corner so it looks rounded in pixels, like the tiles
export const pixel_corners = (size) => css`
  border-radius: 0;
  clip-path: polygon(
    0 ${size},
    ${size} ${size},
    ${size} 0,
    calc(100% - ${size}) 0,
    calc(100% - ${size}) ${size},
    100% ${size},
    100% calc(100% - ${size}),
    calc(100% - ${size}) calc(100% - ${size}),
    calc(100% - ${size}) 100%,
    ${size} 100%,
    ${size} calc(100% - ${size}),
    0 calc(100% - ${size})
  );
`;

export const visually_hidden = css`
  position: absolute;
  width: 1px;
  height: 1px;
  margin: -1px;
  padding: 0;
  border: 0;
  overflow: hidden;
  clip-path: inset(50%);
  white-space: nowrap;
`;

// undo the global button styles
export const button_reset = css`
  height: auto;
  padding: 0;
  border: 0;
  border-radius: 0;
  background: transparent;
  box-shadow: none;
  color: inherit;
  font: inherit;
  transition: none;

  &:hover {
    box-shadow: none;
  }
`;
