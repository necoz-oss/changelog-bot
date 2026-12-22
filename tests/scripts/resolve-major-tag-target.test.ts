import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { afterEach, describe, expect, test } from '@jest/globals';
import {
  parseReleaseTag,
  resolveMajorTagTarget,
  shouldAdvanceMajorTag,
  updateMajorTag,
} from '../../scripts/resolve-major-tag-target.mjs';

function git(repositoryPath: string, args: string[]): string {
  return execFileSync('git', args, {
    cwd: repositoryPath,
    encoding: 'utf8',
  }).trim();
}

function createRemote(): { local: string; remote: string } {
  const root = mkdtempSync(join(tmpdir(), 'changelog-major-tag-'));
  const remote = join(root, 'remote.git');
  const source = join(root, 'source');
  const local = join(root, 'local');
  git(root, ['init', '--bare', remote]);
  git(root, ['init', '--initial-branch=main', source]);
  git(source, ['config', 'user.name', 'Changelog Bot Test']);
  git(source, ['config', 'user.email', 'changelog-bot@example.com']);
  writeFileSync(join(source, 'README.md'), 'initial\n');
  git(source, ['add', 'README.md']);
  git(source, ['commit', '-m', 'initial']);
  git(source, ['remote', 'add', 'origin', remote]);
  git(source, ['push', '-u', 'origin', 'main']);
  git(remote, ['symbolic-ref', 'HEAD', 'refs/heads/main']);
  git(root, ['clone', remote, local]);
  git(local, ['config', 'user.name', 'Changelog Bot Test']);
  git(local, ['config', 'user.email', 'changelog-bot@example.com']);
  return { local, remote };
}

function publishRelease(
  local: string,
  version: string,
  immutableTagKind: 'annotated' | 'lightweight' = 'lightweight',
): string {
  writeFileSync(join(local, `${version}.txt`), `${version}\n`);
  git(local, ['add', '.']);
  git(local, ['commit', '-m', `release ${version}`]);
  if (immutableTagKind === 'annotated') {
    git(local, [
      'tag',
      '-a',
      `v${version}`,
      'HEAD',
      '-m',
      `release ${version}`,
    ]);
  } else {
    git(local, ['tag', `v${version}`]);
  }
  git(local, ['push', 'origin', 'HEAD', `refs/tags/v${version}`]);
  return git(local, ['rev-parse', 'HEAD']);
}

describe('major tag release lifecycle', () => {
  const directories: string[] = [];
  afterEach(() =>
    directories
      .splice(0)
      .forEach((directory) =>
        rmSync(directory, { recursive: true, force: true }),
      ),
  );

  test.each(['0.14.0', '1.0.0', '1.1.0', '1.1.1', '2.0.0'])(
    'publishes %s to its own major without moving previous majors',
    (version) => {
      const { local, remote } = createRemote();
      directories.push(join(local, '..'));
      const major = version.split('.')[0];
      publishRelease(local, version);
      expect(updateMajorTag(local, `v${version}`)).toMatchObject({
        action: 'updated',
        major: Number(major),
      });
      expect(git(remote, ['rev-parse', `refs/tags/v${major}^{commit}`])).toBe(
        git(local, ['rev-parse', 'HEAD']),
      );
      for (const previousMajor of ['0', '1', '2'].filter(
        (candidate) => candidate !== major,
      )) {
        expect(
          git(remote, [
            'for-each-ref',
            '--format=%(refname)',
            `refs/tags/v${previousMajor}`,
          ]),
        ).toBe('');
      }
    },
  );

  test('is idempotent and preserves the major tag on an older rerun', () => {
    const { local } = createRemote();
    directories.push(join(local, '..'));
    const olderCommit = publishRelease(local, '1.1.0');
    updateMajorTag(local, 'v1.1.0');
    publishRelease(local, '1.2.0');
    updateMajorTag(local, 'v1.2.0');
    expect(updateMajorTag(local, 'v1.1.0')).toMatchObject({
      action: 'preserved-newer-release',
    });
    expect(updateMajorTag(local, 'v1.2.0')).toMatchObject({
      action: 'unchanged',
    });
    expect(git(local, ['rev-parse', 'refs/tags/v1^{commit}'])).not.toBe(
      olderCommit,
    );
  });

  test('major transitions preserve the previous floating major tags', () => {
    const { local, remote } = createRemote();
    directories.push(join(local, '..'));
    publishRelease(local, '0.14.0');
    updateMajorTag(local, 'v0.14.0');
    const v0Commit = git(remote, ['rev-parse', 'refs/tags/v0^{commit}']);
    publishRelease(local, '1.0.0');
    updateMajorTag(local, 'v1.0.0');
    expect(git(remote, ['rev-parse', 'refs/tags/v0^{commit}'])).toBe(v0Commit);
    const v1Commit = git(remote, ['rev-parse', 'refs/tags/v1^{commit}']);
    publishRelease(local, '2.0.0');
    updateMajorTag(local, 'v2.0.0');
    expect(git(remote, ['rev-parse', 'refs/tags/v1^{commit}'])).toBe(v1Commit);
  });

  test('prereleases skip updates and invalid versions fail closed', () => {
    expect(parseReleaseTag('v1.3.0-rc.1').stable).toBe(false);
    const { local } = createRemote();
    directories.push(join(local, '..'));
    expect(updateMajorTag(local, 'v1.3.0-rc.1')).toMatchObject({
      action: 'skip-prerelease',
    });
    expect(() => updateMajorTag(local, 'v01.3.0')).toThrow(
      'Invalid release tag',
    );
    expect(() => shouldAdvanceMajorTag('v1.2.0', 'v2.0.0')).toThrow(
      'different majors',
    );
  });

  test('refuses a conflicting existing major ref without changing it', () => {
    const { local, remote } = createRemote();
    directories.push(join(local, '..'));
    const initialCommit = git(local, ['rev-parse', 'HEAD']);
    git(local, ['tag', 'v1', initialCommit]);
    git(local, ['push', 'origin', 'refs/tags/v1']);
    publishRelease(local, '1.0.0');
    expect(() => updateMajorTag(local, 'v1.0.0')).toThrow(
      'does not point at a stable immutable release tag',
    );
    expect(git(remote, ['rev-parse', 'refs/tags/v1^{commit}'])).toBe(
      initialCommit,
    );
  });

  test.each([
    ['lightweight', 'lightweight'],
    ['lightweight', 'annotated'],
    ['annotated', 'lightweight'],
    ['annotated', 'annotated'],
  ])(
    'recognizes an existing %s floating tag with a %s immutable release tag',
    (floatingTagKind, immutableTagKind) => {
      const { local, remote } = createRemote();
      directories.push(join(local, '..'));
      publishRelease(
        local,
        '1.0.0',
        immutableTagKind as 'annotated' | 'lightweight',
      );
      const releaseCommit = git(local, ['rev-parse', 'HEAD']);
      if (floatingTagKind === 'annotated') {
        git(local, ['tag', '-a', 'v1', releaseCommit, '-m', 'floating v1']);
      } else {
        git(local, ['tag', 'v1', releaseCommit]);
      }
      git(local, ['push', 'origin', 'refs/tags/v1']);

      // WHY: `git tag --points-at` peels annotated tags to their target commit,
      // so immutable release tags are discoverable regardless of tag object type.
      expect(
        git(local, [
          'tag',
          '--points-at',
          releaseCommit,
          '--list',
          'v1.*.*',
        ]).split('\n'),
      ).toEqual(['v1.0.0']);

      expect(updateMajorTag(local, 'v1.0.0')).toMatchObject({
        action: 'unchanged',
      });
      publishRelease(
        local,
        '1.1.0',
        immutableTagKind as 'annotated' | 'lightweight',
      );
      expect(updateMajorTag(local, 'v1.1.0')).toMatchObject({
        action: 'updated',
      });
      expect(git(remote, ['rev-parse', 'refs/tags/v1^{commit}'])).toBe(
        git(local, ['rev-parse', 'v1.1.0^{commit}']),
      );
    },
  );

  test('fails closed when multiple immutable releases point at the floating target', () => {
    const { local, remote } = createRemote();
    directories.push(join(local, '..'));
    const releaseCommit = publishRelease(local, '1.1.0');
    git(local, ['tag', '-a', 'v1.2.0', releaseCommit, '-m', 'alias release']);
    git(local, ['tag', '-a', 'v1', releaseCommit, '-m', 'floating v1']);
    git(local, [
      'push',
      'origin',
      'refs/tags/v1.1.0',
      'refs/tags/v1.2.0',
      'refs/tags/v1',
    ]);

    expect(() => updateMajorTag(local, 'v1.1.0')).toThrow(
      'points at multiple stable immutable release tags',
    );
    expect(git(remote, ['rev-parse', 'refs/tags/v1^{commit}'])).toBe(
      releaseCommit,
    );
  });

  test('rejects a stale force-with-lease when a concurrent release advances the major', () => {
    const { local, remote } = createRemote();
    directories.push(join(local, '..'));
    publishRelease(local, '1.0.0');
    updateMajorTag(local, 'v1.0.0');
    const expectedOld = git(remote, ['rev-parse', 'refs/tags/v1']);
    publishRelease(local, '1.1.0');

    const competitor = join(local, '..', 'competitor');
    git(join(local, '..'), ['clone', remote, competitor]);
    git(competitor, ['config', 'user.name', 'Changelog Bot Test']);
    git(competitor, ['config', 'user.email', 'changelog-bot@example.com']);
    const competingCommit = publishRelease(competitor, '1.2.0');
    git(competitor, [
      'tag',
      '-fa',
      'v1',
      competingCommit,
      '-m',
      'concurrent release',
    ]);
    git(competitor, ['push', 'origin', '+refs/tags/v1:refs/tags/v1']);

    const staleTarget = git(local, ['rev-parse', 'v1.1.0^{commit}']);
    git(local, ['tag', '-fa', 'v1', staleTarget, '-m', 'stale update']);
    const stalePush = spawnSync(
      'git',
      [
        'push',
        'origin',
        `--force-with-lease=refs/tags/v1:${expectedOld}`,
        'refs/tags/v1:refs/tags/v1',
      ],
      { cwd: local, encoding: 'utf8' },
    );
    expect(stalePush.status).not.toBe(0);
    expect(stalePush.stderr).toContain('stale info');
    expect(
      readFileSync(
        join(process.cwd(), 'scripts/resolve-major-tag-target.mjs'),
        'utf8',
      ),
    ).toContain('`--force-with-lease=${majorRef}:${expectedOld}`');
    expect(git(remote, ['rev-parse', 'refs/tags/v1^{commit}'])).toBe(
      competingCommit,
    );
  });

  test('resolves annotated and lightweight tags and validates the workflow command', () => {
    const { local } = createRemote();
    directories.push(join(local, '..'));
    const commit = publishRelease(local, '0.14.1');
    const immutableTagBefore = git(local, [
      'rev-parse',
      'refs/tags/v0.14.1^{commit}',
    ]);
    git(local, ['tag', '-a', 'v0.14.2', commit, '-m', 'annotated']);
    expect(
      resolveMajorTagTarget(['v0.14.1', '--no-fetch'], local),
    ).toMatchObject({ action: 'update', commit });
    expect(
      resolveMajorTagTarget(['v0.14.2', '--no-fetch'], local),
    ).toMatchObject({ action: 'update', commit });
    expect(git(local, ['rev-parse', 'refs/tags/v0.14.1^{commit}'])).toBe(
      immutableTagBefore,
    );
    expect(() => resolveMajorTagTarget(['v1.0', '--no-fetch'], local)).toThrow(
      'Invalid release tag',
    );
    const workflow = readFileSync(
      join(process.cwd(), '.github/workflows/major-tag-update.yaml'),
      'utf8',
    );
    expect(workflow).toContain('scripts/resolve-major-tag-target.mjs --update');
    expect(workflow).not.toContain('github.event.release.target_commitish');
  });

  test('configures a repository-local Git committer before moving the major tag', () => {
    const workflow = readFileSync(
      join(process.cwd(), '.github/workflows/major-tag-update.yaml'),
      'utf8',
    );
    const identityConfiguration = workflow.indexOf(
      'git config --local user.name "github-actions[bot]"',
    );
    const emailConfiguration = workflow.indexOf(
      'git config --local user.email "41898282+github-actions[bot]@users.noreply.github.com"',
    );
    const updateCommand = workflow.indexOf(
      'scripts/resolve-major-tag-target.mjs --update',
    );

    expect(identityConfiguration).toBeGreaterThanOrEqual(0);
    expect(emailConfiguration).toBeGreaterThan(identityConfiguration);
    expect(updateCommand).toBeGreaterThan(emailConfiguration);
  });
});
