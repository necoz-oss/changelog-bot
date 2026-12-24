import { describe, expect, test } from '@jest/globals';
import {
  WORKFLOW_PATH,
  readRepoFile,
} from '../fixtures/public-contract/contract-data.js';
import {
  DRIFT_CASES,
  replaceOnce,
} from '../fixtures/public-contract/drift-cases.js';
import { collectWorkflowSecretProblems } from '../fixtures/public-contract/readme-yaml.js';

describe('public contract drift fixtures', () => {
  test.each(DRIFT_CASES)(
    'detects drift: %s',
    (_drift, file, check, edits, expectedProblem) => {
      // Given
      const drifted = edits.reduce(
        (text, [search, replacement]) => replaceOnce(text, search, replacement),
        readRepoFile(file),
      );

      // When
      const problems = check(drifted);

      // Then
      expect(problems.join('\n')).toContain(expectedProblem);
    },
  );

  test('does not report an omitted required or a variable that is not a secret', () => {
    // Given
    const withoutRequired = replaceOnce(
      readRepoFile(WORKFLOW_PATH),
      '      XAI_API_KEY:\n        required: false\n',
      '      XAI_API_KEY:\n        description: xAI API key\n',
    );
    const workflowYaml = replaceOnce(
      withoutRequired,
      '        env:\n',
      '        env:\n          REPO_FULL_NAME: ${{ github.repository }}\n',
    );

    // When
    const problems = collectWorkflowSecretProblems(workflowYaml, WORKFLOW_PATH);

    // Then
    expect(problems).toEqual([]);
  });
});
