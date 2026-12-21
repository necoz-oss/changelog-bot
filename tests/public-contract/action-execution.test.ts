import { describe, expect, test } from '@jest/globals';
import { unsafeDiagnostic } from '../fixtures/http-diagnostics.js';
import {
  ACTION_PATH,
  PUBLIC_OPTIONS,
  actionRunCases,
  readRepoFile,
} from '../fixtures/public-contract/contract-data.js';
import {
  collectActionRunProblems,
  extractActionRunScript,
  withActionStub,
} from '../fixtures/public-contract/action-run.js';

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
