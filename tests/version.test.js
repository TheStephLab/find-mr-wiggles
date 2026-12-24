import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cp, mkdtemp, mkdir, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { bump, changelogSection, check, compareVersions, notes, readVersions, SITE_URL } from '../scripts/release.js';
import { VERSION, releaseUrl } from '../js/version.js';

const ROOT = new URL('../', import.meta.url);

/** A throwaway copy of just the files a release touches. */
async function sandbox(t) {
  const dir = await mkdtemp(join(tmpdir(), 'wiggles-release-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  await mkdir(join(dir, 'js'));
  for (const file of ['package.json', 'js/version.js', 'sw.js', 'CHANGELOG.md']) await cp(new URL(file, ROOT), join(dir, file));
  return dir;
}

test('the live version is consistent everywhere and has release notes', async () => {
  assert.deepEqual(await check(), [], 'run `node scripts/release.js check` for details');
  const versions = await readVersions();
  assert.deepEqual(versions, { pkg: VERSION, module: VERSION, worker: VERSION });
  assert.equal(releaseUrl(), `https://github.com/TheStephLab/find-mr-wiggles/releases/tag/v${VERSION}`);
});

test('release notes are exactly one version’s changelog section plus a link to play', async () => {
  const changelog = '# Changelog\n\nIntro.\n\n## 1.2.0 - 2027-01-01\n\n- Two\n\n## 1.10.0\n\n- Not me\n\n## 1.1.0 - 2026-12-23\n\n### New\n\n- One\n';
  assert.equal(changelogSection(changelog, '1.2.0'), '- Two');
  assert.equal(changelogSection(changelog, '1.1.0'), '### New\n\n- One');
  assert.equal(changelogSection(changelog, '1.1'), null, 'versions match exactly, not by prefix');
  assert.equal(changelogSection(changelog, '9.9.9'), null);
  const live = await notes(VERSION);
  assert.ok(live.endsWith(`**Play it now:** ${SITE_URL}\n`));
  assert.doesNotMatch(live, /^## /m, 'no headings from other versions leak in');
  assert.ok(compareVersions('1.10.0', '1.9.3') > 0, 'numeric, not alphabetical, ordering');
});

test('bump moves every version file together and refuses releases without real notes', async (t) => {
  const dir = await sandbox(t);
  await assert.rejects(bump('1.2', { root: dir }), /not a version/);
  await assert.rejects(bump(VERSION, { root: dir }), /must be newer/);
  await bump('99.0.0', { root: dir, today: new Date('2030-05-06T12:00:00Z') });
  assert.deepEqual(await readVersions(dir), { pkg: '99.0.0', module: '99.0.0', worker: '99.0.0' });
  const changelog = await readFile(join(dir, 'CHANGELOG.md'), 'utf8');
  assert.match(changelog, /## 99\.0\.0 - 2030-05-06/);
  assert.ok(changelog.indexOf('## 99.0.0') < changelog.indexOf(`## ${VERSION}`), 'newest notes come first');
  assert.equal(changelogSection(changelog, VERSION), changelogSection(await readFile(new URL('CHANGELOG.md', ROOT), 'utf8'), VERSION));
  assert.deepEqual(await check(dir), ['CHANGELOG.md section for 99.0.0 still contains TODO'], 'CI blocks a release until its notes are written');
});
