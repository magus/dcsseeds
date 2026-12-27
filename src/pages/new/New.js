import * as React from 'react';
import Link from 'next/link';
import styled, { createGlobalStyle, css, keyframes } from 'styled-components';
import { ArrowLeft, ChevronDown, Dices } from 'lucide-react';

import Version from 'src/Version';

import { FitLabel, get_fit } from './get_fit';
import { get_background_icon, get_floor, get_species_icon } from './tiles';
import { useRoll } from './useRoll';
import { useRollKeys } from './useRollKeys';
import { FitMark } from './components/FitMark';
import { Picker } from './components/Picker';
import { SeedButton } from './components/SeedButton';
import { Stage } from './components/Stage';
import {
  COLOR_TRANSITION,
  HOVER,
  LARGE,
  NARROW,
  NARROW_SHORT,
  WIDE,
  button_reset,
  pixel_corners,
  visually_hidden,
} from './components/styles';

export default function New(props) {
  const [character, set_character] = React.useState({
    version: props.version,
    species: props.species,
    background: props.background,
    seed: props.seed,
  });
  const [locks, set_locks] = React.useState({ species: false, background: false });

  const { roll, preview, error } = useRoll({
    character,
    locks,
    onChange: update,
  });

  useRollKeys(roll);

  function update(changes) {
    set_character((_) => ({ ..._, ...changes }));
  }

  function update_locks(changes) {
    set_locks((_) => ({ ..._, ...changes }));
  }

  function handle_version(event) {
    update(change_version(character, event.target.value));
  }

  const { version, seed } = character;
  const rolling = !!preview;
  const { species, background } = preview || character;

  const species_options = Version.getSpecies({ version, background }).map((option) => ({
    ...option,
    icon: get_species_icon(option.value),
    fit: get_fit({ version, background, species: option.value }),
  }));

  const background_options = Version.getBackgrounds({ version, species }).map((option) => ({
    ...option,
    icon: get_background_icon(option.value),
    fit: get_fit({ version, species, background: option.value }),
  }));

  const species_name = get_option_name(species_options, species);
  const background_name = get_option_name(background_options, background);
  const fit = get_fit({ version, species, background });

  return (
    <Page style={{ '--accent': `rgb(${get_floor(seed).accent})` }}>
      <PageBackground />

      <TopBar>
        <Link href="/" passHref>
          <HomeLink>
            <ArrowLeft size={18} aria-hidden />
            Search items
          </HomeLink>
        </Link>
      </TopBar>

      <Main>
        <Hero>
          <StageArea>
            <Stage species={species} background={background} seed={seed} rolling={rolling} />
          </StageArea>

          <Summary>
            <Name>
              <span>{species_name}</span> <span>{background_name}</span>
            </Name>

            <FitText>
              <FitMark fit={fit} />
              {FitLabel[fit]}
            </FitText>
          </Summary>

          <Actions>
            <SeedHeader>
              <SeedCaption>{error ? ROLL_ERROR : 'Here, have this random seed.'}</SeedCaption>

              <VersionField>
                <VersionSelect aria-label="Version" value={version} onChange={handle_version} disabled={rolling}>
                  {VERSION_CHOICES.map(({ value, name }) => (
                    <option key={value} value={value}>
                      v{name}
                    </option>
                  ))}
                </VersionSelect>
                <ChevronDown size={16} aria-hidden />
              </VersionField>
            </SeedHeader>

            <ButtonRow>
              <SeedButton seed={seed} />
              <RollButton type="button" aria-keyshortcuts="r Enter Space" onClick={roll} aria-disabled={rolling}>
                <RollIcon size={22} strokeWidth={2.5} aria-hidden $rolling={rolling} />
                Reroll
              </RollButton>
            </ButtonRow>
          </Actions>
        </Hero>

        <SpeciesPicker
          title="Species"
          name="species"
          options={species_options}
          selected={species}
          onChange={(value) => update({ species: value })}
          locked={locks.species}
          onLock={(locked) => update_locks({ species: locked })}
          rolling={rolling}
        />

        <BackgroundPicker
          title="Background"
          name="background"
          options={background_options}
          selected={background}
          onChange={(value) => update({ background: value })}
          locked={locks.background}
          onLock={(locked) => update_locks({ background: locked })}
          rolling={rolling}
        />
      </Main>

      {/* only read out the character it lands on, not every one that flashes by */}
      <Announcement role="status">
        {rolling ? '' : error ? ROLL_ERROR : `${species_name} ${background_name}`}
      </Announcement>
    </Page>
  );
}

function get_option_name(options, value) {
  return options.find((option) => option.value === value).name;
}

// keep the species and background when they exist in the other version and are allowed together
function change_version(character, version) {
  const species_list = Version.getSpecies({ version });
  const species = (species_list.find((_) => _.value === character.species) || species_list[0]).value;

  const background_list = Version.getBackgrounds({ version, species }).filter((_) => !_.banned);
  const background = (background_list.find((_) => _.value === character.background) || background_list[0]).value;

  return { version, species, background };
}

const ROLL_ERROR = 'That roll failed, try again.';

// newest first
const VERSION_CHOICES = Object.keys(Version.Enum)
  .map((version) => ({ value: version, name: Version.get_name(version) }))
  .reverse();

// The page is a dark dungeon in both light and dark mode
// `@property` tells the browser that `--accent` is a color, it cannot transition without it
const PageBackground = createGlobalStyle`
  @property --accent {
    syntax: '<color>';
    inherits: true;
    initial-value: #fff;
  }

  html,
  body {
    background: #000;
    color-scheme: dark;
  }
`;

const Page = styled.div`
  --pixel: 6;

  position: relative;
  display: flex;
  flex-direction: column;
  min-height: 100%;
  overflow: hidden;
  background: #000;
  color: #fff;
  /* everything with the accent color changes together, do not add transitions to those elements */
  transition: --accent ${COLOR_TRANSITION};

  @media (max-height: 760px), (max-width: 1199px) {
    --pixel: 5;
  }

  ${LARGE} {
    --pixel: 8;
  }

  ${NARROW} {
    --pixel: 4;
    /* space for the actions at the bottom of the screen */
    padding-bottom: calc(102px + env(safe-area-inset-bottom));
  }

  ${NARROW_SHORT} {
    --pixel: 3;
  }
`;

const TopBar = styled.header`
  position: relative;
  z-index: 2;
  display: flex;
  align-items: center;
  height: 56px;
  padding: 0 var(--spacer-3);
  font-size: 15px;
  font-weight: 600;

  ${NARROW} {
    height: 40px;
    padding: 0 var(--spacer-2);
  }

  ${NARROW_SHORT} {
    height: 32px;
  }
`;

const HomeLink = styled.a`
  display: flex;
  align-items: center;
  gap: 8px;
  height: 100%;

  &,
  &:visited {
    color: rgba(255, 255, 255, 0.8);
  }

  &:hover {
    color: #fff;
  }
`;

const VersionField = styled.div`
  position: relative;
  display: flex;
  align-items: center;
  flex-shrink: 0;

  svg {
    position: absolute;
    right: 8px;
    pointer-events: none;
  }
`;

const VersionSelect = styled.select`
  ${pixel_corners('2px')}

  height: 32px;
  padding: 0 28px 0 10px;
  border: 0;
  background: rgba(38, 38, 42, 0.88);
  color: #fff;
  font: inherit;
  font-size: 14px;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
  cursor: pointer;
  appearance: none;

  ${HOVER} {
    &:hover {
      background: rgba(62, 62, 68, 0.92);
    }
  }

  &:focus-visible {
    outline: 2px solid #fff;
    outline-offset: -2px;
  }
`;

const Main = styled.main`
  flex: 1;
  display: grid;
  gap: var(--spacer-3) var(--spacer-4);
  width: 100%;
  max-width: 1440px;
  margin: 0 auto;
  padding: 0 var(--spacer-3) var(--spacer-4);

  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
  grid-template-areas:
    'hero hero'
    'species background';
  align-content: start;

  ${WIDE} {
    column-gap: clamp(16px, calc(10vw - 88px), 56px);
    grid-template-columns: minmax(0, 1fr) clamp(264px, 25vw, 340px) minmax(0, 1fr);
    grid-template-areas: 'species hero background';
    align-content: center;
    align-items: center;
  }

  ${LARGE} {
    max-width: 1760px;
    grid-template-columns: minmax(0, 1fr) 400px minmax(0, 1fr);
  }

  ${NARROW} {
    gap: var(--spacer-1);
    padding: 0 var(--spacer-1) var(--spacer-1);
    grid-template-columns: minmax(0, 1fr);
    grid-template-areas:
      'hero'
      'species'
      'background';
  }

  ${NARROW_SHORT} {
    gap: 4px;
    padding-bottom: 0;
  }
`;

const SpeciesPicker = styled(Picker)`
  grid-area: species;
  position: relative;
`;

const BackgroundPicker = styled(Picker)`
  grid-area: background;
  position: relative;
`;

const Hero = styled.section`
  grid-area: hero;
  display: grid;
  grid-template-columns: auto minmax(0, 1fr) 300px;
  align-items: center;
  gap: var(--spacer-3);

  ${WIDE} {
    display: flex;
    flex-direction: column;
    align-items: stretch;
  }

  ${NARROW} {
    grid-template-columns: auto minmax(0, 1fr);
    gap: var(--spacer-1);
  }
`;

const StageArea = styled.div`
  display: flex;
  justify-content: center;
`;

const Summary = styled.div`
  position: relative;

  ${WIDE} {
    text-align: center;
  }
`;

const Name = styled.h1`
  margin: 0;
  font-size: clamp(26px, 2.6vw, 44px);
  font-weight: 800;
  line-height: 1.08;
  letter-spacing: -0.025em;
  /* readable on top of the floor, one hard edge like the tiles */
  text-shadow: 0 3px 0 #000;

  span {
    display: block;
  }
`;

const FitText = styled.div`
  display: inline-flex;
  align-items: center;
  gap: 8px;
  margin-top: 10px;
  font-size: 15px;
  font-weight: 600;
  color: var(--accent);
  text-shadow: 0 2px 0 #000;
`;

const Actions = styled.div`
  position: relative;
  display: flex;
  flex-direction: column;
  gap: var(--spacer-1);

  ${NARROW} {
    position: fixed;
    z-index: 3;
    left: 0;
    right: 0;
    bottom: 0;
    gap: 6px;
    padding: 8px 8px calc(8px + env(safe-area-inset-bottom));
    background: #000;
  }
`;

const SeedHeader = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
`;

const SeedCaption = styled.p`
  margin: 0;
  font-size: clamp(13px, 1.1vw, 14px);
  color: rgba(255, 255, 255, 0.8);
  text-shadow: 0 2px 0 #000;
`;

const ButtonRow = styled.div`
  display: flex;
  flex-direction: column;
  gap: var(--spacer-1);

  ${NARROW} {
    flex-direction: row;
  }
`;

const RollButton = styled.button`
  ${button_reset}
  ${pixel_corners('4px')}

  display: flex;
  align-items: center;
  justify-content: center;
  gap: 10px;
  flex-shrink: 0;
  height: 56px;
  padding: 0 24px;
  background: var(--accent);
  /* light on top of the accent color, so the color still changes while the mouse is on the button */
  box-shadow: inset 0 0 0 28px rgba(255, 255, 255, 0);
  color: #000;
  font-size: 18px;
  font-weight: 800;
  transition: box-shadow ${COLOR_TRANSITION};

  ${HOVER} {
    &:hover {
      box-shadow: inset 0 0 0 28px rgba(255, 255, 255, 0.4);
    }
  }

  &:active {
    transform: translateY(2px);
  }

  &:focus-visible {
    box-shadow: inset 0 0 0 28px rgba(255, 255, 255, 0.4);
    outline: 2px solid #000;
    outline-offset: -6px;
  }

  ${NARROW} {
    gap: 8px;
    height: 48px;
    padding: 0 14px;
    font-size: 16px;
  }

  @media (max-width: 359px) {
    svg {
      display: none;
    }
  }
`;

const tumble = keyframes`
  to {
    transform: rotate(360deg);
  }
`;

const RollIcon = styled(Dices)`
  ${({ $rolling }) =>
    $rolling &&
    css`
      @media (prefers-reduced-motion: no-preference) {
        animation: ${tumble} 400ms steps(8) infinite;
      }
    `}
`;

const Announcement = styled.div`
  ${visually_hidden}
`;
