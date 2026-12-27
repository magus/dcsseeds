import Version from 'src/Version';

export const Fit = {
  Best: 'Best',
  Good: 'Good',
  Unusual: 'Unusual',
};

export const FitLabel = {
  [Fit.Best]: 'Best fit',
  [Fit.Good]: 'Good fit',
  [Fit.Unusual]: 'Unusual pick',
};

// Crawl recommends backgrounds for each species and species for each background
// It is the best fit when both recommend each other
export function get_fit({ version, species, background }) {
  const species_recommends = Version.Recommended.Backgrounds[version][species];
  if (!species_recommends) throw new Error(`Version.Recommended.Backgrounds missing [${version}] [${species}]`);

  const background_recommends = Version.Recommended.Species[version][background];
  if (!background_recommends) throw new Error(`Version.Recommended.Species missing [${version}] [${background}]`);

  const count = Number(!!species_recommends[background]) + Number(!!background_recommends[species]);

  if (count === 2) return Fit.Best;
  if (count === 1) return Fit.Good;
  return Fit.Unusual;
}
