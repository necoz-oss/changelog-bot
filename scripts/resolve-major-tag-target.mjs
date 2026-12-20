#!/usr/bin/env node
// Resolve and validate stable release tags before moving their floating major ref.

import { execFileSync } from 'node:child_process';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const RELEASE_TAG_PATTERN = /^v(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(?:-([0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*))?$/;

/** Parse a release tag, excluding prereleases from floating major updates. */
export function parseReleaseTag(releaseTag) {
  const match = RELEASE_TAG_PATTERN.exec(releaseTag);
  if (!match) throw new Error(`Invalid release tag "${releaseTag}"; expected vMAJOR.MINOR.PATCH[-prerelease]`);
  return {
    major: Number(match[1]),
    minor: Number(match[2]),
    patch: Number(match[3]),
    prerelease: match[4] ?? null,
    stable: match[4] === undefined,
  };
}

/** Return whether a stable release is newer than the current major target. */
export function shouldAdvanceMajorTag(currentVersion, releaseVersion) {
  if (currentVersion === null) return true;
  const current = parseReleaseTag(currentVersion);
  const release = parseReleaseTag(releaseVersion);
  if (current.major !== release.major) throw new Error('Cannot compare releases from different majors');
  if (!current.stable || !release.stable) throw new Error('Floating major tags only track stable releases');
  if (current.minor !== release.minor) return release.minor > current.minor;
  return release.patch > current.patch;
}

/** Update one floating major ref with a lease so concurrent jobs cannot roll it back. */
export function updateMajorTag(repositoryPath, releaseTag, remote = 'origin') {
  const release = parseReleaseTag(releaseTag);
  if (!release.stable) return { action: 'skip-prerelease', major: release.major };
  const majorTag = `v${release.major}`;
  const majorRef = `refs/tags/${majorTag}`;
  const git = (args, options = {}) => execFileSync('git', args, {
    cwd: repositoryPath,
    encoding: 'utf8',
    stdio: options.inherit ? 'inherit' : ['ignore', 'pipe', 'pipe'],
  })?.trim() ?? '';
  git(['fetch', remote, `+refs/tags/${releaseTag}:refs/tags/${releaseTag}`], { inherit: true });
  const releaseCommit = git(['rev-parse', '--verify', '--end-of-options', `${releaseTag}^{commit}`]);
  const remoteRef = git(['ls-remote', '--refs', remote, majorRef]);
  const expectedOld = remoteRef ? remoteRef.split(/\s+/)[0] : '';
  if (expectedOld) {
    git(['fetch', remote, `+${majorRef}:${majorRef}`], { inherit: true });
    const currentCommit = git(['rev-parse', `${majorRef}^{commit}`]);
    const stableVersions = git(['tag', '--points-at', currentCommit, '--list', `v${release.major}.*.*`])
      .split('\n')
      .filter((tag) => tag && /^v(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)$/.test(tag));
    if (stableVersions.length === 0) {
      throw new Error(`${majorTag} does not point at a stable immutable release tag; refusing to move it`);
    }
    if (stableVersions.length > 1) {
      throw new Error(`${majorTag} points at multiple stable immutable release tags (${stableVersions.join(', ')}); refusing to guess`);
    }
    const [currentVersion] = stableVersions;
    if (currentVersion === releaseTag) {
      if (currentCommit === releaseCommit) return { action: 'unchanged', major: release.major, releaseTag };
      throw new Error(`Immutable release tag ${releaseTag} conflicts with the current ${majorTag} target`);
    }
    if (!shouldAdvanceMajorTag(currentVersion, releaseTag)) {
      return { action: 'preserved-newer-release', major: release.major, currentVersion };
    }
  }
  git(['tag', '-fa', majorTag, releaseCommit, '-m', `Move ${majorTag} to ${releaseTag}`], { inherit: true });
  const lease = `--force-with-lease=${majorRef}:${expectedOld}`;
  git(['push', remote, lease, `${majorRef}:${majorRef}`], { inherit: true });
  return { action: 'updated', major: release.major, releaseTag, releaseCommit };
}

/** Resolve a release tag to its peeled commit; prereleases return `skip`. */
export function resolveMajorTagTarget(argv, repositoryPath) {
  const [releaseTag, ...extraArgs] = argv;
  if (!releaseTag || extraArgs.some((arg) => arg !== '--no-fetch') || extraArgs.length > 1) {
    throw new Error('Usage: resolve-major-tag-target.mjs <release-tag> [--no-fetch]');
  }
  const release = parseReleaseTag(releaseTag);
  if (!release.stable) return { action: 'skip', major: release.major };
  if (!extraArgs.includes('--no-fetch')) {
    execFileSync('git', ['fetch', 'origin', `+refs/tags/${releaseTag}:refs/tags/${releaseTag}`], {
      cwd: repositoryPath,
      stdio: 'inherit',
    });
  }
  try {
    const commit = execFileSync('git', ['rev-parse', '--verify', '--end-of-options', `${releaseTag}^{commit}`], {
      cwd: repositoryPath,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
    }).trim();
    return { action: 'update', major: release.major, commit };
  } catch (error) {
    const stderr = error instanceof Error && 'stderr' in error ? String(error.stderr).trim() : '';
    throw new Error(stderr || `Could not resolve ${releaseTag}`, { cause: error });
  }
}

const entryPoint = process.argv[1] ? pathToFileURL(resolve(process.argv[1])).href : '';
if (import.meta.url === entryPoint) {
  try {
    const argv = process.argv.slice(2);
    const result = argv[0] === '--update'
      ? updateMajorTag(process.cwd(), argv[1], argv[2] ?? 'origin')
      : resolveMajorTagTarget(argv, process.cwd());
    process.stdout.write(`${JSON.stringify(result)}\n`);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.error(message);
    process.exit(1);
  }
}
