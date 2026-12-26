import Version from 'src/Version';

import { make_version_gate } from './make_version_gate';

// date when minimum allowed version was released
// this can be used to skip morgues before min version
// e.g. https://github.com/crawl/crawl/tree/0.27.1
export const MINIMUM_ALLOWED_DATE = new Date('2021-08-18');

// used by servers with a morgue directory per version (e.g. webzook)
export const VERSION_LIST = Version.ActiveList.map(Version.get_name);

export const version_gate = make_version_gate(['0.27.1', '0.28.0', '0.29.1']);
