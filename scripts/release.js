// Versions and GitHub Releases, without dependencies: `node scripts/release.js <command>`.
//
//   bump <x.y.z>   set the version everywhere and start its CHANGELOG.md section
//   check          verify package.json, js/version.js, sw.js and CHANGELOG.md agree
//   version        print the current version
//   notes [x.y.z]  print a version's release notes (defaults to the current version)
//
// The Release workflow runs `check`, then publishes `v<version>` with `notes`
// the first time a version reaches main (the branch GitHub Pages serves).
import { readFile, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const ROOT = resolve(import.meta.dirname, '..');
export const SITE_URL = 'https://thestephlab.github.io/find-mr-wiggles/';
const SEMVER = /^(\d+)\.(\d+)\.(\d+)$/;
const MODULE_VERSION = /export const VERSION = '([^']*)';/;
const CACHE_VERSION = /const VERSION = 'wiggles-([^']*)';/;
const PLACEHOLDER = 'TODO';

const paths = (root) => ({
  pkg: join(root, 'package.json'),
  module: join(root, 'js', 'version.js'),
  worker: join(root, 'sw.js'),
  changelog: join(root, 'CHANGELOG.md'),
});

export function compareVersions(a, b) {
  const pa = SEMVER.exec(a).slice(1).map(Number);
  const pb = SEMVER.exec(b).slice(1).map(Number);
  for (let i = 0; i < 3; i++) if (pa[i] !== pb[i]) return pa[i] - pb[i];
  return 0;
}

/** The notes under `## <version>` in a changelog, or null when there is no such section. */
export function changelogSection(changelog, version) {
  const lines = changelog.split(/\r?\n/);
  const heading = (line) => /^## /.test(line);
  const start = lines.findIndex((line) => heading(line) && line.slice(3).split(/\s/)[0] === version);
  if (start < 0) return null;
  const next = lines.findIndex((line, i) => i > start && heading(line));
  return lines.slice(start + 1, next < 0 ? lines.length : next).join('\n').trim();
}

/** Versions recorded in each file that must agree. */
export async function readVersions(root = ROOT) {
  const p = paths(root);
  const [pkg, module, worker] = await Promise.all([readFile(p.pkg, 'utf8'), readFile(p.module, 'utf8'), readFile(p.worker, 'utf8')]);
  return {
    pkg: JSON.parse(pkg).version,
    module: MODULE_VERSION.exec(module)?.[1] ?? null,
    worker: CACHE_VERSION.exec(worker)?.[1] ?? null,
  };
}

/** Problems that would stop a release; an empty list means the version is ready to publish. */
export async function check(root = ROOT) {
  const problems = [];
  const { pkg, module, worker } = await readVersions(root);
  if (!SEMVER.test(pkg ?? '')) problems.push(`package.json version "${pkg}" is not x.y.z`);
  if (module !== pkg) problems.push(`js/version.js has ${module}, package.json has ${pkg}`);
  if (worker !== pkg) problems.push(`sw.js caches as wiggles-${worker}, expected wiggles-${pkg}`);
  const changelog = await readFile(paths(root).changelog, 'utf8');
  const section = changelogSection(changelog, pkg);
  if (section === null) problems.push(`CHANGELOG.md has no "## ${pkg}" section`);
  else if (!section) problems.push(`CHANGELOG.md section for ${pkg} is empty`);
  else if (section.includes(PLACEHOLDER)) problems.push(`CHANGELOG.md section for ${pkg} still contains ${PLACEHOLDER}`);
  const newest = changelog.split(/\r?\n/).find((line) => /^## /.test(line));
  if (section !== null && newest?.slice(3).split(/\s/)[0] !== pkg) problems.push(`the newest CHANGELOG.md section should be ${pkg}`);
  return problems;
}

/** Release notes for GitHub: the version's changelog section plus a link to play it. */
export async function notes(version, root = ROOT) {
  const section = changelogSection(await readFile(paths(root).changelog, 'utf8'), version);
  if (!section) throw new Error(`CHANGELOG.md has no notes for ${version}`);
  return `${section}\n\n**Play it now:** ${SITE_URL}\n`;
}

/** Move every version file to `version` and start its changelog section. Returns the files changed. */
export async function bump(version, { root = ROOT, today = new Date() } = {}) {
  if (!SEMVER.test(version ?? '')) throw new Error(`"${version}" is not a version like 1.2.0`);
  const p = paths(root);
  const pkgText = await readFile(p.pkg, 'utf8');
  const pkg = JSON.parse(pkgText);
  if (SEMVER.test(pkg.version) && compareVersions(version, pkg.version) <= 0) throw new Error(`${version} must be newer than ${pkg.version}`);
  const eol = pkgText.includes('\r\n') ? '\r\n' : '\n';
  pkg.version = version;
  await writeFile(p.pkg, JSON.stringify(pkg, null, 2).replace(/\n/g, eol) + eol);
  const replaceIn = async (file, pattern, value) => {
    const text = await readFile(file, 'utf8');
    if (!pattern.test(text)) throw new Error(`${file} has no version to replace`);
    await writeFile(file, text.replace(pattern, value));
  };
  await replaceIn(p.module, MODULE_VERSION, `export const VERSION = '${version}';`);
  await replaceIn(p.worker, CACHE_VERSION, `const VERSION = 'wiggles-${version}';`);
  const changelog = await readFile(p.changelog, 'utf8');
  if (changelogSection(changelog, version) === null) {
    const nl = changelog.includes('\r\n') ? '\r\n' : '\n';
    const entry = `## ${version} - ${today.toISOString().slice(0, 10)}${nl}${nl}- ${PLACEHOLDER}: describe what's new for players.${nl}${nl}`;
    const at = changelog.search(/^## /m);
    await writeFile(p.changelog, at < 0 ? `${changelog.trimEnd()}${nl}${nl}${entry}` : changelog.slice(0, at) + entry + changelog.slice(at));
  }
  return ['package.json', 'js/version.js', 'sw.js', 'CHANGELOG.md'];
}

async function main([command, arg]) {
  if (command === 'bump') {
    await bump(arg);
    console.log(`Version ${arg} set in package.json, js/version.js and sw.js.`);
    console.log(`Now replace the ${PLACEHOLDER} in CHANGELOG.md with what's new, then open a pull request.`);
    console.log('Merging it to main publishes the GitHub Release and the live site together.');
  } else if (command === 'check') {
    const problems = await check();
    if (problems.length) {
      for (const problem of problems) console.error(`✖ ${problem}`);
      process.exitCode = 1;
    } else console.log(`✔ ${(await readVersions()).pkg} is consistent and has release notes.`);
  } else if (command === 'version') {
    console.log((await readVersions()).pkg);
  } else if (command === 'notes') {
    process.stdout.write(await notes(arg ?? (await readVersions()).pkg));
  } else {
    console.error('Usage: node scripts/release.js <bump x.y.z | check | version | notes [x.y.z]>');
    process.exitCode = 1;
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  main(process.argv.slice(2)).catch((error) => {
    console.error(`✖ ${error.message}`);
    process.exitCode = 1;
  });
}
