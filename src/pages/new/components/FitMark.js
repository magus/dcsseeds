import styled from 'styled-components';

import { Fit } from '../get_fit';

// One pixel, filled for the best fit and hollow for a good fit
export function FitMark({ fit, className }) {
  if (fit === Fit.Unusual) return null;
  return <Mark className={className} $filled={fit === Fit.Best} aria-hidden />;
}

const Mark = styled.span`
  flex-shrink: 0;
  width: 6px;
  height: 6px;
  border: 1px solid var(--accent);
  background: ${(props) => (props.$filled ? 'var(--accent)' : 'transparent')};
`;
