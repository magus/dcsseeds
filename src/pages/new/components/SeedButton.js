import * as React from 'react';
import styled from 'styled-components';
import { Check, Copy } from 'lucide-react';

import { HOVER, NARROW, button_reset, pixel_corners, visually_hidden } from './styles';

export function SeedButton({ seed }) {
  const seed_ref = React.useRef();
  const [copied, set_copied] = React.useState(false);

  // a new seed has not been copied yet
  React.useEffect(() => {
    set_copied(false);
  }, [seed]);

  React.useEffect(() => {
    if (!copied) return;
    const timeout_id = setTimeout(() => set_copied(false), 2000);
    return () => clearTimeout(timeout_id);
  }, [copied]);

  async function handle_click() {
    try {
      await navigator.clipboard.writeText(seed);
      set_copied(true);
    } catch (err) {
      console.warn('[SeedButton]', 'copy failed', err);
      // select it instead so it is ready to copy by hand
      window.getSelection().selectAllChildren(seed_ref.current);
    }
  }

  const Icon = copied ? Check : Copy;

  return (
    <Button type="button" aria-label={`Copy seed ${seed}`} onClick={handle_click} $copied={copied}>
      <Seed ref={seed_ref}>{seed}</Seed>
      <Icon size={18} aria-hidden />
      <Status role="status">{copied ? 'Seed copied' : ''}</Status>
    </Button>
  );
}

const Button = styled.button`
  ${button_reset}
  ${pixel_corners('4px')}

  position: relative;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  width: 100%;
  height: 48px;
  padding: 0 16px;
  background: rgba(38, 38, 42, 0.88);
  color: ${(props) => (props.$copied ? 'var(--accent)' : '#fff')};
  user-select: text;

  ${HOVER} {
    &:hover {
      background: rgba(62, 62, 68, 0.92);
    }
  }

  &:focus-visible {
    outline: 2px solid #fff;
    outline-offset: -4px;
  }

  svg {
    flex-shrink: 0;
  }

  /* shares one row with the reroll button, seeds are up to 20 digits */
  ${NARROW} {
    flex: 1;
    width: auto;
    min-width: 0;
    gap: 6px;
    padding: 0 10px;
  }
`;

const Seed = styled.span`
  font-family: 'DejaVu Sans Mono', ui-monospace, Menlo, Consolas, monospace;
  font-size: 16px;
  font-weight: 500;

  ${NARROW} {
    font-size: clamp(11px, 3.5vw, 16px);
  }
`;

const Status = styled.span`
  ${visually_hidden}
`;
