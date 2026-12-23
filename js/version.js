/**
 * The released version of the game: the single source of truth shown on the
 * home screen and in Settings. Every version that reaches `main` (and so the
 * live site) is published as a GitHub Release tagged `v<VERSION>`, with notes
 * from CHANGELOG.md. Bump it with `npm run release -- <version>`, which keeps
 * package.json, this file and the offline cache name in step.
 */
export const VERSION = '1.1.0';
export const REPOSITORY_URL = 'https://github.com/TheStephLab/find-mr-wiggles';
export const RELEASES_URL = `${REPOSITORY_URL}/releases`;

/** Release notes page for a version. */
export const releaseUrl = (version = VERSION) => `${RELEASES_URL}/tag/v${version}`;
