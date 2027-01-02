#!/usr/bin/env node
// Create and verify a signed release-version commit before the workflow pushes.

import { execFileSync, spawnSync } from 'node:child_process';
import {
  chmodSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const VERSION_PATTERN =
  /^(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)(?:-[0-9A-Za-z.-]+)?(?:\+[0-9A-Za-z.-]+)?$/;

function subprocessEnvironment() {
  const environment = { ...process.env };
  // WHY: Hooks and child processes do not need the signing secret, so keep it
  // out of every spawned process environment.
  delete environment.RELEASE_SIGNING_KEY;
  return environment;
}

function run(command, args, options = {}) {
  try {
    return execFileSync(command, args, {
      cwd: options.cwd,
      encoding: 'utf8',
      env: options.env ?? subprocessEnvironment(),
      stdio: ['ignore', 'pipe', 'pipe'],
    });
  } catch (error) {
    const stderr =
      error instanceof Error && 'stderr' in error
        ? String(error.stderr).trim()
        : '';
    const stdout =
      error instanceof Error && 'stdout' in error
        ? String(error.stdout).trim()
        : '';
    const detail =
      stderr ||
      stdout ||
      (error instanceof Error ? error.message : String(error));
    throw new Error(detail, { cause: error });
  }
}

function validateIdentity(signingKey, signingName, signingEmail) {
  if (!signingKey?.trim()) {
    throw new Error('RELEASE_SIGNING_KEY is required to sign release commits');
  }
  if (!signingName?.trim()) {
    throw new Error(
      'RELEASE_SIGNING_NAME is required for the release signing identity',
    );
  }
  if (!signingEmail?.trim() || /\s/.test(signingEmail.trim())) {
    throw new Error('RELEASE_SIGNING_EMAIL must be a single email address');
  }
  if (/[\r\n]/.test(signingName)) {
    throw new Error('RELEASE_SIGNING_NAME must not contain newlines');
  }
}

function normalizePrivateKey(signingKey) {
  return `${signingKey.replace(/\r\n/g, '\n').trim()}\n`;
}

function verifyCommitSignature(
  repositoryPath,
  commit,
  allowedSignersFile,
  git = 'git',
) {
  run(
    git,
    [
      '-c',
      `gpg.ssh.allowedSignersFile=${allowedSignersFile}`,
      'verify-commit',
      commit,
    ],
    { cwd: repositoryPath },
  );
}

/** Verify every release-branch commit added since origin/main has a valid signature. */
export function verifyReleaseBranchSignatures(
  repositoryPath,
  allowedSignersFile,
  { baseRef = 'origin/main', tipRef = 'HEAD', git = 'git' } = {},
) {
  if (!allowedSignersFile) {
    throw new Error(
      'An allowed signers file is required to verify release commits',
    );
  }
  const commits = run(git, ['rev-list', '--reverse', `${baseRef}..${tipRef}`], {
    cwd: repositoryPath,
  })
    .split(/\r?\n/)
    .filter(Boolean);
  for (const commit of commits) {
    verifyCommitSignature(repositoryPath, commit, allowedSignersFile, git);
  }
  return commits;
}

/** Create a signed bump commit and verify all new branch commits before returning. */
export function createSignedReleaseCommit({
  repositoryPath = process.cwd(),
  version,
  signingKey = process.env.RELEASE_SIGNING_KEY,
  signingName = process.env.RELEASE_SIGNING_NAME,
  signingEmail = process.env.RELEASE_SIGNING_EMAIL,
  git = 'git',
  sshKeygen = 'ssh-keygen',
} = {}) {
  if (!version || !VERSION_PATTERN.test(version)) {
    throw new Error(`Invalid release version "${version ?? ''}"`);
  }
  validateIdentity(signingKey, signingName, signingEmail);

  const releasePaths = ['package.json', 'pnpm-lock.yaml'].filter((file) =>
    existsSync(join(repositoryPath, file)),
  );
  if (releasePaths.length === 0) {
    throw new Error('package.json is required to create a release commit');
  }
  run(git, ['add', '--', ...releasePaths], { cwd: repositoryPath });

  const staged = spawnSync(git, ['diff', '--cached', '--quiet'], {
    cwd: repositoryPath,
    env: subprocessEnvironment(),
  });
  if (staged.status === 0) {
    throw new Error('No release changes to commit');
  }
  if (staged.status !== 1) {
    throw new Error(
      String(staged.stderr || '').trim() ||
        'Could not inspect staged release changes',
    );
  }

  const temporaryDirectory = mkdtempSync(join(tmpdir(), 'release-signing-'));
  try {
    const keyPath = join(temporaryDirectory, 'signing_key');
    const allowedSignersPath = join(temporaryDirectory, 'allowed_signers');
    const emptyHooksPath = join(temporaryDirectory, 'hooks');
    mkdirSync(emptyHooksPath, { mode: 0o700 });

    // WHY: Keep the private key in a private temporary directory and never pass
    // it on the command line, where process listings could expose it.
    writeFileSync(keyPath, normalizePrivateKey(signingKey), { mode: 0o600 });
    chmodSync(keyPath, 0o600);

    let publicKey;
    try {
      publicKey = run(sshKeygen, ['-y', '-f', keyPath]).trim();
    } catch (error) {
      throw new Error(
        `Could not load the release signing key: ${error instanceof Error ? error.message : String(error)}`,
        { cause: error },
      );
    }
    const publicKeyFields = publicKey.split(/\s+/);
    if (publicKeyFields.length < 2) {
      throw new Error(
        'Could not derive a public key from the release signing key',
      );
    }
    writeFileSync(
      allowedSignersPath,
      `${signingEmail.trim()} ${publicKeyFields[0]} ${publicKeyFields[1]}\n`,
      { mode: 0o600 },
    );

    const gitIdentity = [
      '-c',
      `user.name=${signingName.trim()}`,
      '-c',
      `user.email=${signingEmail.trim()}`,
      '-c',
      'gpg.format=ssh',
      '-c',
      `user.signingkey=${keyPath}`,
      '-c',
      `gpg.ssh.allowedSignersFile=${allowedSignersPath}`,
      '-c',
      `core.hooksPath=${emptyHooksPath}`,
    ];

    try {
      run(
        git,
        [
          ...gitIdentity,
          'commit',
          '--no-verify',
          '-S',
          '-m',
          `chore(release): bump version to ${version}`,
        ],
        { cwd: repositoryPath },
      );
    } catch (error) {
      throw new Error(
        `Could not create a signed release commit: ${error instanceof Error ? error.message : String(error)}`,
        { cause: error },
      );
    }

    let commits;
    try {
      commits = verifyReleaseBranchSignatures(
        repositoryPath,
        allowedSignersPath,
        { git },
      );
    } catch (error) {
      throw new Error(
        `Release commit signature verification failed: ${error instanceof Error ? error.message : String(error)}`,
        { cause: error },
      );
    }
    if (commits.length === 0) {
      throw new Error('No signed release commits were found after committing');
    }
    const commit = run(git, ['rev-parse', 'HEAD'], {
      cwd: repositoryPath,
    }).trim();
    return { commit, commits };
  } finally {
    rmSync(temporaryDirectory, { recursive: true, force: true });
  }
}

const entryPoint = process.argv[1]
  ? pathToFileURL(resolve(process.argv[1])).href
  : '';
if (import.meta.url === entryPoint) {
  try {
    const result = createSignedReleaseCommit({
      version: process.argv[2],
    });
    process.stdout.write(`Created signed release commit ${result.commit}\n`);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.error(`::error::${message}`);
    process.exit(1);
  }
}
