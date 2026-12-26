import { describe, expect, test } from '@jest/globals';
import { unsafeDiagnostic } from '../fixtures/http-diagnostics.js';
import {
  ACTION_PATH,
  PUBLIC_OPTIONS,
  actionRunCases,
  readRepoFile,
} from '../fixtures/public-contract/contract-data.js';
import {
  type ActionStubResult,
  collectActionRunProblems,
  extractActionRunScript,
  withActionStub,
} from '../fixtures/public-contract/action-run.js';
import {
  findActionStep,
  parseYamlDocument,
} from '../fixtures/public-contract/readme-yaml.js';

/** Action refs that are not a version: a branch, a commit SHA and no ref. */
const NON_VERSION_REFS = [
  'main',
  '5a0045e1543093df1f9f5f099ca6ef9daf687ee2',
  '',
];

/**
 * Runs the action script with only the Action ref and `npm-version` set. An
 * empty `npmVersion` is what the script sees when the input is omitted.
 */
function runWithNpmVersion(
  actionRef: string,
  npmVersion: string,
): ActionStubResult {
  const script = extractActionRunScript(readRepoFile(ACTION_PATH));
  return withActionStub((runAction) =>
    runAction(script, {
      INPUT_MINIMUM_PACKAGE_AGE_DAYS: '0',
      INPUT_NPM_VERSION: npmVersion,
      ACTION_REF: actionRef,
    }),
  );
}

describe('action execution contract', () => {
  test.each([
    ['', undefined, '', '', undefined],
    ['true', '--check', 'reference', 'true', '--full-changelog'],
    ['false', '--no-check', 'inline', 'false', '--no-full-changelog'],
    ['', undefined, 'plain', 'invalid', undefined],
  ])(
    'executes the action with check %j (%j), heading style %j and Full Changelog %j',
    (input, expectedFlag, headingStyle, fullChangelog, fullChangelogFlag) => {
      // Given
      const actionYaml = readRepoFile(ACTION_PATH);
      const script = extractActionRunScript(actionYaml);
      withActionStub((runAction) => {
        // When
        const result = runAction(script, {
          INPUT_MINIMUM_PACKAGE_AGE_DAYS: '0',
          INPUT_CHECK: input,
          INPUT_HEADING_LINK_STYLE: headingStyle,
          INPUT_FULL_CHANGELOG: fullChangelog,
          ACTION_REF: 'v1',
          INPUT_RELEASE_BODY: unsafeDiagnostic,
          INPUT_INSTRUCTIONS: unsafeDiagnostic,
        });
        // Then
        if (fullChangelog === 'invalid') {
          expect(result.status).toBe(1);
          expect(result.stdout).toContain('Invalid full-changelog');
          return;
        }
        expect(result.status).toBe(0);
        const args = result.args;
        expect(args.includes('--check')).toBe(expectedFlag === '--check');
        expect(args.includes('--no-check')).toBe(expectedFlag === '--no-check');
        expect(args.includes('--heading-link-style')).toBe(
          Boolean(headingStyle),
        );
        if (headingStyle)
          expect(args[args.indexOf('--heading-link-style') + 1]).toBe(
            headingStyle,
          );
        expect(args.includes('--full-changelog')).toBe(
          fullChangelogFlag === '--full-changelog',
        );
        expect(args.includes('--no-full-changelog')).toBe(
          fullChangelogFlag === '--no-full-changelog',
        );
        expect(args[args.indexOf('--release-body') + 1]).toBe(unsafeDiagnostic);
        expect(args[args.indexOf('--instructions') + 1]).toBe(unsafeDiagnostic);
        expect(result.stdout + result.stderr).not.toMatch(
          /synthetic-(?:bearer|private-prompt)|::(?:add-mask|error)::/,
        );
      });
    },
  );

  test('every action input has a forwarding case', () => {
    const coveredInputs = new Set(
      actionRunCases().map((runCase) => runCase.input),
    );
    const uncovered = PUBLIC_OPTIONS.flatMap((option) =>
      option.actionInput && !coveredInputs.has(option.actionInput)
        ? [option.actionInput]
        : [],
    );

    expect(uncovered).toEqual([]);
  });

  test('action script forwards each input as exactly its own arguments', () => {
    expect(collectActionRunProblems(readRepoFile(ACTION_PATH))).toEqual([]);
  });

  test('omitted npm-version stays within the v0 Action major when a v2 CLI exists', () => {
    expect(collectActionRunProblems(readRepoFile(ACTION_PATH), 'v0')).toEqual(
      [],
    );
  });
});

describe('action npm version resolution', () => {
  // WHY: The runs below set ACTION_REF themselves, so they can't notice a wrong
  // source. github.ref_name, for example, is the caller's own branch or tag: a
  // release of their v3.2.1 would select 3.x.
  test('ACTION_REF is the ref of the Action itself', () => {
    // Given
    const root = parseYamlDocument(readRepoFile(ACTION_PATH), ACTION_PATH);

    // When
    const { env } = findActionStep(root, ACTION_PATH);

    // Then
    expect(env).toHaveProperty('ACTION_REF', '${{ github.action_ref }}');
  });

  test.each([
    ['v0.14.0', '0.x'],
    ['v1.2.3', '1.x'],
  ])(
    'ref %j selects %s when npm-version is omitted',
    (actionRef, expectedVersion) => {
      // When
      const result = runWithNpmVersion(actionRef, '');

      // Then
      expect(result.status).toBe(0);
      expect(result.args).toContain(
        `@nyaomaru/changelog-bot@${expectedVersion}`,
      );
    },
  );

  // WHY: The last two are branches as well, and a ref pattern without its
  // anchors would run 1.x for them.
  test.each([...NON_VERSION_REFS, 'v1-docs', 'release/v1'])(
    'ref %j fails with a diagnostic and never runs the CLI when npm-version is omitted',
    (actionRef) => {
      // When
      const result = runWithNpmVersion(actionRef, '');

      // Then
      expect(result.status).toBe(1);
      expect(result.stdout).toContain(
        '::error::Could not determine the Action major',
      );
      expect(result.stdout).toContain('Pin npm-version explicitly');
      expect(result.ranCommand).toBe(false);
    },
  );

  describe.each(['0.14.1', '^0.14.0', '>=0.14.0 <1', 'latest'])(
    'explicit npm-version %s',
    (npmVersion) => {
      test.each(['v0.14.0', ...NON_VERSION_REFS])(
        'wins over ref %j',
        (actionRef) => {
          // When
          const result = runWithNpmVersion(actionRef, npmVersion);

          // Then
          expect(result.status).toBe(0);
          expect(result.args).toContain(
            `@nyaomaru/changelog-bot@${npmVersion}`,
          );
        },
      );
    },
  );
});
