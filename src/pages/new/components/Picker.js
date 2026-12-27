import * as React from 'react';
import styled, { css } from 'styled-components';
import { Lock, LockOpen } from 'lucide-react';

import { Fit, FitLabel } from '../get_fit';
import { FitMark } from './FitMark';
import { Tile } from './Tile';
import {
  COMPACT,
  HOVER,
  LARGE,
  NARROW,
  NARROW_SHORT,
  WIDE,
  button_reset,
  pixel_corners,
  visually_hidden,
} from './styles';

// Every option is visible at once, there is no scrolling or opening menus to compare them
export function Picker({ title, name, options, selected, onChange, locked, onLock, rolling, className }) {
  const title_id = `${name}-title`;
  const container_ref = React.useRef();

  const has_focus = React.useRef(false);

  // keep the focus on the selected option after a roll, so the arrow keys continue from there
  // options that are not allowed lose it without a blur event while it rolls past them
  React.useEffect(() => {
    if (rolling || !has_focus.current) return;
    container_ref.current.querySelector('input:checked').focus({ preventScroll: true });
  }, [rolling, selected]);

  return (
    <Container
      ref={container_ref}
      className={className}
      role="radiogroup"
      aria-labelledby={title_id}
      onFocus={(event) => (has_focus.current = event.target.name === name)}
      onBlur={() => (has_focus.current = false)}
    >
      <Header>
        <Title id={title_id}>{title}</Title>
        <HeaderLock name={options.find((option) => option.value === selected).name} locked={locked} onLock={onLock} />
      </Header>

      <Options style={{ '--option-rows': Math.ceil(options.length / 2) }}>
        {options.map((option) => (
          <Option
            key={option.value}
            {...option}
            group={name}
            checked={option.value === selected}
            onChange={() => onChange(option.value)}
            locked={locked}
            onLock={onLock}
            // do not flash the lock on every option it rolls past
            show_lock={option.value === selected && (locked || !rolling)}
          />
        ))}
      </Options>
    </Container>
  );
}

function Option({ group, value, name, abbr, icon, fit, banned, checked, onChange, locked, onLock, show_lock }) {
  return (
    <Cell>
      <OptionLabel $fit={fit} $banned={banned} $checked={checked}>
        <OptionInput type="radio" name={group} value={value} checked={checked} disabled={banned} onChange={onChange} />

        <OptionIcon tile={icon} />
        <OptionName>{name}</OptionName>
        <OptionAbbr aria-hidden>{abbr}</OptionAbbr>

        {banned ? (
          <HiddenText>, not allowed</HiddenText>
        ) : (
          <>
            <OptionFit fit={fit} />
            <HiddenText>, {FitLabel[fit]}</HiddenText>
          </>
        )}
      </OptionLabel>

      {show_lock ? <CellLock name={name} locked={locked} onLock={onLock} /> : null}
    </Cell>
  );
}

function LockToggle({ name, locked, onLock, className }) {
  const LockIcon = locked ? Lock : LockOpen;

  return (
    <LockButton
      type="button"
      className={className}
      aria-pressed={locked}
      aria-label={`Lock ${name}`}
      onClick={() => onLock(!locked)}
    >
      <LockBox>
        <LockIcon size={18} strokeWidth={2.5} aria-hidden />
      </LockBox>
    </LockButton>
  );
}

const Container = styled.div`
  min-width: 0;
`;

const Header = styled.div`
  display: flex;
  align-items: center;
  gap: 10px;
  height: 40px;
  padding: 0 var(--spacer-1);

  ${NARROW_SHORT} {
    height: 30px;
  }
`;

const Title = styled.h2`
  margin: 0;
  font-size: 20px;
  font-weight: 700;
  letter-spacing: -0.01em;

  ${NARROW_SHORT} {
    font-size: 16px;
  }
`;

const Options = styled.div`
  display: grid;
  gap: 2px;

  /* read down each column, the options are in alphabetical order */
  grid-auto-flow: column;
  grid-template-rows: repeat(var(--option-rows), var(--option-height));
  grid-auto-columns: minmax(0, 1fr);

  --lock-width: var(--option-height);

  ${COMPACT} {
    /* not a square when the options are taller, the longest names need the space */
    --lock-width: min(var(--option-height), 36px);
  }

  @media (min-width: 1000px) and (max-width: 1099px) {
    --lock-width: min(var(--option-height), 32px);
  }

  /* the lock is next to the title */
  ${NARROW} {
    --lock-width: 0px;
  }

  /* shrink to keep every option on screen */
  --option-height: clamp(32px, calc((100vh - 330px) / 14 - 2px), 44px);

  ${WIDE} {
    --option-height: clamp(34px, calc((100vh - 176px) / 14 - 2px), 46px);
  }

  ${LARGE} {
    --option-height: clamp(46px, calc((100vh - 240px) / 14 - 2px), 56px);
  }

  ${NARROW} {
    grid-auto-flow: row;
    grid-template-rows: none;
    grid-template-columns: repeat(7, minmax(0, 1fr));
    grid-auto-rows: 52px;
  }

  ${NARROW_SHORT} {
    grid-auto-rows: 44px;
  }
`;

const Cell = styled.div`
  position: relative;
  min-width: 0;
`;

const LockBox = styled.span`
  ${pixel_corners('2px')}

  display: flex;
  align-items: center;
  justify-content: center;
  height: 100%;
  background: color-mix(in srgb, var(--accent) 28%, transparent);
  color: var(--accent);
`;

const LockButton = styled.button`
  ${button_reset}

  ${HOVER} {
    &:hover ${LockBox} {
      background: color-mix(in srgb, var(--accent) 45%, transparent);
    }
  }

  &[aria-pressed='true'] ${LockBox} {
    background: var(--accent);
    color: #000;
  }

  &:focus-visible {
    outline: 2px solid #fff;
    outline-offset: -2px;
  }

  &[aria-pressed='true']:focus-visible {
    outline-color: #000;
    outline-offset: -5px;
  }
`;

// a square at the end of the selected option
const CellLock = styled(LockToggle)`
  position: absolute;
  top: 0;
  right: 0;
  bottom: 0;
  width: var(--lock-width);

  ${NARROW} {
    display: none;
  }
`;

// the options are too small to have a lock inside on a phone
const HeaderLock = styled(LockToggle)`
  display: none;

  ${NARROW} {
    display: block;
    position: relative;
    width: 36px;
    height: 36px;

    /* easier to tap */
    &::after {
      content: '';
      position: absolute;
      inset: -6px -10px;
    }
  }

  ${NARROW_SHORT} {
    width: 28px;
    height: 28px;
  }
`;

const OptionLabel = styled.label`
  ${pixel_corners('2px')}

  position: relative;
  display: flex;
  align-items: center;
  height: 100%;
  gap: 8px;
  min-width: 0;
  padding: 0 8px 0 6px;
  border: 2px solid transparent;
  cursor: pointer;
  user-select: none;

  ${({ $fit }) =>
    $fit === Fit.Unusual &&
    css`
      color: rgba(255, 255, 255, 0.62);

      ${OptionIcon} {
        opacity: 0.6;
      }
    `}

  ${HOVER} {
    &:hover {
      background: rgba(255, 255, 255, 0.1);
      color: #fff;
    }

    &:hover ${() => OptionIcon} {
      opacity: 1;
    }
  }

  ${({ $checked }) =>
    $checked &&
    css`
      &,
      &:hover {
        border-color: var(--accent);
        background: color-mix(in srgb, var(--accent) 20%, transparent);
        color: #fff;
      }

      /* space for the lock, long names use two lines */
      && {
        padding-right: var(--lock-width);
      }

      ${OptionName} {
        white-space: normal;
        line-height: 1.1;
      }

      ${OptionIcon} {
        opacity: 1;
      }
    `}

  ${({ $banned }) =>
    $banned &&
    css`
      &,
      &:hover {
        background: transparent;
        color: rgba(255, 255, 255, 0.4);
        cursor: not-allowed;
      }

      &,
      &:hover {
        ${OptionIcon} {
          opacity: 0.2;
          filter: grayscale(1);
        }
      }

      ${OptionName}, ${OptionAbbr} {
        text-decoration: line-through;
      }
    `}

  &:focus-within:has(:checked:focus-visible) {
    border-color: #fff;
  }

  ${COMPACT} {
    gap: 6px;
    padding: 0 2px;
  }

  ${NARROW} {
    flex-direction: column;
    justify-content: center;
    gap: 0;
    padding: 0;
  }
`;

const OptionInput = styled.input`
  ${visually_hidden}
`;

const OptionIcon = styled(Tile)`
  --pixel: 1;

  ${NARROW_SHORT} {
    margin-top: -3px;
  }
`;

const OptionName = styled.span`
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 14px;
  font-weight: 600;

  ${LARGE} {
    font-size: 16px;
  }

  ${COMPACT} {
    font-size: 13px;
  }

  ${NARROW} {
    ${visually_hidden}
  }
`;

// players write combos as abbreviations, e.g. MiBe for Minotaur Berserker
const OptionAbbr = styled.span`
  display: none;
  font-size: 11px;
  font-weight: 700;
  line-height: 12px;

  ${NARROW} {
    display: block;
  }

  ${NARROW_SHORT} {
    line-height: 10px;
  }
`;

const OptionFit = styled(FitMark)`
  ${COMPACT} {
    position: absolute;
    top: 4px;
    left: 30px;
  }

  ${NARROW} {
    left: calc(50% + 14px);
  }
`;

const HiddenText = styled.span`
  ${visually_hidden}
`;
