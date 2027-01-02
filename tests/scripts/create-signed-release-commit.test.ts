import { execFileSync, spawnSync } from 'node:child_process';
import {
  existsSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, test } from '@jest/globals';
import { verifyReleaseBranchSignatures } from '../../scripts/create-signed-release-commit.mjs';

const scriptPath = join(
  process.cwd(),
  'scripts',
  'create-signed-release-commit.mjs',
);
const signingName = 'Release Bot';
const signingEmail = 'release-bot@example.com';

function git(repositoryPath: string, args: string[]): string {
  return execFileSync('git', args, {
    cwd: repositoryPath,
    encoding: 'utf8',
  }).trim();
}

function createReleaseRepository(): {
  local: string;
  remote: string;
  root: string;
} {
  const root = mkdtempSync(join(tmpdir(), 'changelog-signed-release-'));
  const remote = join(root, 'remote.git');
  const local = join(root, 'local');
  git(root, ['init', '--bare', remote]);
  git(root, ['init', '--initial-branch=main', local]);
  git(local, ['config', 'user.name', 'Changelog Bot Test']);
  git(local, ['config', 'user.email', 'changelog-bot@example.com']);
  writeFileSync(join(local, 'package.json'), '{"version":"1.0.0"}\n');
  writeFileSync(join(local, 'pnpm-lock.yaml'), 'lockfileVersion: 9\n');
  git(local, ['add', '.']);
  git(local, ['commit', '-m', 'initial']);
  git(local, ['remote', 'add', 'origin', remote]);
  git(local, ['push', '-u', 'origin', 'main']);
  git(local, ['checkout', '-b', 'release/1.1.0']);
  return { local, remote, root };
}

function createSigningKey(root: string): {
  keyPath: string;
  privateKey: string;
  allowedSignersPath: string;
} {
  const keyPath = join(root, 'release_signing_key');
  execFileSync('ssh-keygen', ['-q', '-t', 'ed25519', '-N', '', '-f', keyPath]);
  const publicKeyFields = readFileSync(`${keyPath}.pub`, 'utf8')
    .trim()
    .split(/\s+/);
  const allowedSignersPath = join(root, 'allowed_signers');
  writeFileSync(
    allowedSignersPath,
    `${signingEmail} ${publicKeyFields[0]} ${publicKeyFields[1]}\n`,
  );
  return {
    keyPath,
    privateKey: readFileSync(keyPath, 'utf8'),
    allowedSignersPath,
  };
}

function writeVersionBump(local: string, version: string): void {
  writeFileSync(join(local, 'package.json'), `{"version":"${version}"}\n`);
  writeFileSync(
    join(local, 'pnpm-lock.yaml'),
    `lockfileVersion: 9\nversion: ${version}\n`,
  );
}

describe('signed release version bumps', () => {
  const directories: string[] = [];
  afterEach(() => {
    directories
      .splice(0)
      .forEach((directory) =>
        rmSync(directory, { recursive: true, force: true }),
      );
  });

  test('creates a verified signed commit with the configured identity', () => {
    const { local, root } = createReleaseRepository();
    directories.push(root);
    const { privateKey, allowedSignersPath } = createSigningKey(root);
    writeVersionBump(local, '1.1.0');

    const run = spawnSync(process.execPath, [scriptPath, '1.1.0'], {
      cwd: local,
      encoding: 'utf8',
      env: {
        ...process.env,
        RELEASE_SIGNING_KEY: privateKey,
        RELEASE_SIGNING_NAME: signingName,
        RELEASE_SIGNING_EMAIL: signingEmail,
      },
    });

    expect(run.status).toBe(0);
    expect(run.stdout).toContain('Created signed release commit');
    expect(git(local, ['log', '-1', '--format=%an <%ae>|%cn <%ce>|%s'])).toBe(
      `Release Bot <${signingEmail}>|Release Bot <${signingEmail}>|chore(release): bump version to 1.1.0`,
    );
    expect(
      git(local, [
        '-c',
        `gpg.ssh.allowedSignersFile=${allowedSignersPath}`,
        'log',
        '-1',
        '--format=%G?',
      ]),
    ).toBe('G');
    expect(verifyReleaseBranchSignatures(local, allowedSignersPath)).toEqual([
      git(local, ['rev-parse', 'HEAD']),
    ]);
  });

  test('fails before committing when the signing key is unavailable', () => {
    const { local, remote, root } = createReleaseRepository();
    directories.push(root);
    writeVersionBump(local, '1.1.0');
    const headBefore = git(local, ['rev-parse', 'HEAD']);
    const environment = { ...process.env };
    delete environment.RELEASE_SIGNING_KEY;
    environment.RELEASE_SIGNING_NAME = signingName;
    environment.RELEASE_SIGNING_EMAIL = signingEmail;

    const run = spawnSync(process.execPath, [scriptPath, '1.1.0'], {
      cwd: local,
      encoding: 'utf8',
      env: environment,
    });

    expect(run.status).not.toBe(0);
    expect(run.stderr).toContain('RELEASE_SIGNING_KEY is required');
    expect(git(local, ['rev-parse', 'HEAD'])).toBe(headBefore);
    expect(git(remote, ['branch', '--list', 'release/1.1.0'])).toBe('');
  });

  test('fails before committing when the signing key cannot be loaded', () => {
    const { local, root } = createReleaseRepository();
    directories.push(root);
    writeVersionBump(local, '1.1.0');
    const headBefore = git(local, ['rev-parse', 'HEAD']);

    const run = spawnSync(process.execPath, [scriptPath, '1.1.0'], {
      cwd: local,
      encoding: 'utf8',
      env: {
        ...process.env,
        RELEASE_SIGNING_KEY: 'not a private key',
        RELEASE_SIGNING_NAME: signingName,
        RELEASE_SIGNING_EMAIL: signingEmail,
      },
    });

    expect(run.status).not.toBe(0);
    expect(run.stderr).toContain('Could not load the release signing key');
    expect(git(local, ['rev-parse', 'HEAD'])).toBe(headBefore);
  });

  test('does not run repository hooks while signing', () => {
    const { local, root } = createReleaseRepository();
    directories.push(root);
    const { privateKey } = createSigningKey(root);
    writeVersionBump(local, '1.1.0');
    writeFileSync(
      join(local, '.git', 'hooks', 'pre-commit'),
      '#!/bin/sh\nprintf hooked > hook-ran\nexit 1\n',
    );

    const run = spawnSync(process.execPath, [scriptPath, '1.1.0'], {
      cwd: local,
      encoding: 'utf8',
      env: {
        ...process.env,
        RELEASE_SIGNING_KEY: privateKey,
        RELEASE_SIGNING_NAME: signingName,
        RELEASE_SIGNING_EMAIL: signingEmail,
      },
    });

    expect(run.status).toBe(0);
    expect(existsSync(join(local, 'hook-ran'))).toBe(false);
  });

  test('fails before committing when there are no release changes', () => {
    const { local, remote, root } = createReleaseRepository();
    directories.push(root);
    const { privateKey } = createSigningKey(root);
    const headBefore = git(local, ['rev-parse', 'HEAD']);

    const run = spawnSync(process.execPath, [scriptPath, '1.1.0'], {
      cwd: local,
      encoding: 'utf8',
      env: {
        ...process.env,
        RELEASE_SIGNING_KEY: privateKey,
        RELEASE_SIGNING_NAME: signingName,
        RELEASE_SIGNING_EMAIL: signingEmail,
      },
    });

    expect(run.status).not.toBe(0);
    expect(run.stderr).toContain('No release changes to commit');
    expect(git(local, ['rev-parse', 'HEAD'])).toBe(headBefore);
    expect(git(remote, ['branch', '--list', 'release/1.1.0'])).toBe('');
  });

  test('rejects unsigned commits during release branch verification', () => {
    const { local, root } = createReleaseRepository();
    directories.push(root);
    const { allowedSignersPath } = createSigningKey(root);
    writeVersionBump(local, '1.1.0');
    git(local, ['add', '.']);
    git(local, ['commit', '-m', 'chore(release): bump version to 1.1.0']);

    expect(() =>
      verifyReleaseBranchSignatures(local, allowedSignersPath),
    ).toThrow();
  });

  test('workflow signs and verifies before pushing and never uses a personal key', () => {
    const workflow = readFileSync(
      join(process.cwd(), '.github/workflows/version-bump.yaml'),
      'utf8',
    );
    const commitCommand = workflow.indexOf(
      'node scripts/create-signed-release-commit.mjs',
    );
    const pushCommand = workflow.indexOf('git push -u origin');

    expect(commitCommand).toBeGreaterThan(-1);
    expect(pushCommand).toBeGreaterThan(commitCommand);
    expect(workflow).not.toContain('git commit -m');
    expect(workflow).toContain("if: github.ref == 'refs/heads/main'");
    expect(workflow).toContain('environment: release');
    expect(workflow).toContain(
      'RELEASE_SIGNING_KEY: ${{ secrets.RELEASE_SIGNING_KEY }}',
    );
    expect(workflow).toContain(
      'RELEASE_SIGNING_NAME: ${{ vars.RELEASE_SIGNING_NAME }}',
    );
    expect(workflow).toContain(
      'RELEASE_SIGNING_EMAIL: ${{ vars.RELEASE_SIGNING_EMAIL }}',
    );
  });
});
