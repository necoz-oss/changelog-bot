import { describe, expect, test } from '@jest/globals';
import { readRepoFile } from '../fixtures/public-contract/contract-data.js';
import {
  DRIFT_CASES,
  replaceOnce,
} from '../fixtures/public-contract/drift-cases.js';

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
});
