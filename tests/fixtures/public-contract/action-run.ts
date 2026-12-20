import {
  chmodSync,
  existsSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import {
  ACTION_PATH,
  PUBLIC_OPTIONS,
  actionEnvName,
  actionRunCases,
  toErrorMessage,
} from './contract-data.js';
import { findActionStep, parseYamlDocument } from './readme-yaml.js';

export type ActionStubResult = {
  status: number | null;
  stdout: string;
  stderr: string;
  ranCommand: boolean;
  args: string[];
};

// WHY: On Windows, CreateProcess resolves `bash` to the WSL relay in System32
// before PATH, so prefer a real Git Bash executable when one is on PATH.
function resolveBash(): string {
  if (process.platform !== 'win32') return 'bash';
  for (const entry of (process.env.PATH ?? '').split(';')) {
    const lowerEntry = entry.toLowerCase();
    if (
      !entry ||
      lowerEntry.includes('\\system32') ||
      lowerEntry.includes('\\windowsapps')
    ) {
      continue;
    }
    const candidate = join(entry, 'bash.exe');
    if (existsSync(candidate)) return candidate;
  }
  return 'bash';
}

/** Read the composite action's bash script from the parsed workflow step. */
export function extractActionRunScript(actionYaml: string): string {
  const label = ACTION_PATH;
  const root = parseYamlDocument(actionYaml, label);
  const actionStep = findActionStep(root, label);
  const run = actionStep.run;
  if (typeof run !== 'string' || !run.trim()) {
    throw new Error(
      `${label}: action step run: unsupported YAML structure; expected a block scalar script`,
    );
  }
  return run;
}

/**
 * Run action scripts in a temporary directory with stubbed `corepack` and
 * `openssl` commands, and clean the directory up afterwards.
 */
export function withActionStub<T>(
  callback: (
    runAction: (
      script: string,
      env: Record<string, string | undefined>,
    ) => ActionStubResult,
  ) => T,
): T {
  const tempDir = mkdtempSync(join(tmpdir(), 'changelog-action-stub-'));
  const argsPath = join(tempDir, 'args');
  const githubOutputPath = join(tempDir, 'github-output');
  try {
    const commandPath = join(tempDir, 'corepack');
    writeFileSync(
      commandPath,
      '#!/bin/bash\nprintf "%s\\0" "$@" > "$CONTRACT_ARGS"\n',
    );
    chmodSync(commandPath, 0o755);
    // A fixed delimiter keeps the `output: stdout` case off the host's openssl.
    const opensslPath = join(tempDir, 'openssl');
    writeFileSync(opensslPath, '#!/bin/bash\necho 0123456789abcdef\n');
    chmodSync(opensslPath, 0o755);

    const runAction = (
      script: string,
      env: Record<string, string | undefined>,
    ): ActionStubResult => {
      rmSync(argsPath, { force: true });
      const result = spawnSync(resolveBash(), ['-c', script], {
        env: {
          GITHUB_OUTPUT: githubOutputPath,
          ...env,
          PATH: `${tempDir}:${process.env.PATH ?? ''}`,
          CONTRACT_ARGS: argsPath,
        },
        encoding: 'utf8',
      });
      const ranCommand = existsSync(argsPath);
      return {
        status: result.status,
        stdout: result.stdout ?? '',
        stderr: result.stderr ?? '',
        ranCommand,
        args: ranCommand
          ? readFileSync(argsPath, 'utf8').split('\0').slice(0, -1)
          : [],
      };
    };

    return callback(runAction);
  } finally {
    rmSync(tempDir, { recursive: true, force: true });
  }
}

/** Runs the action script with a stubbed `corepack` once per case. */
export function collectActionRunProblems(
  actionYaml: string,
  actionRef = 'v1',
): string[] {
  let script: string;
  try {
    script = extractActionRunScript(actionYaml);
  } catch (error) {
    return [toErrorMessage(error)];
  }
  return withActionStub((runAction) => {
    const problems: string[] = [];
    // Omitted inputs reach the script as empty values, and inputs with an
    // action default as that default.
    const omittedInputs = Object.fromEntries(
      PUBLIC_OPTIONS.flatMap((option): Array<[string, string]> =>
        option.actionInput
          ? [[actionEnvName(option.actionInput), option.actionDefault ?? '']]
          : [],
      ),
    );

    for (const runCase of actionRunCases()) {
      const label = `action run: ${runCase.input ?? 'all inputs omitted'}=${JSON.stringify(runCase.value)}:`;
      const result = runAction(script, {
        ...omittedInputs,
        ...(runCase.input
          ? { [actionEnvName(runCase.input)]: runCase.value }
          : {}),
        ACTION_REF: actionRef,
      });
      if (result.status !== 0 || !result.ranCommand) {
        problems.push(
          `${label} exited ${result.status} without running the CLI: ${`${result.stdout}${result.stderr}`.trim()}`,
        );
        continue;
      }
      const sent = result.args;
      const expected = [
        'pnpm',
        `--config.minimum-release-age=${runCase.ageMinutes ?? 0}`,
        'dlx',
        `@nyaomaru/changelog-bot@${runCase.packageVersion ?? `${actionRef.slice(1)}.x`}`,
        ...runCase.flags,
      ];
      if (JSON.stringify(sent) !== JSON.stringify(expected)) {
        problems.push(
          `${label} sent ${JSON.stringify(sent)}, expected ${JSON.stringify(expected)}`,
        );
      }
    }
    return problems;
  });
}
