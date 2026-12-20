import fs from 'node:fs';
import path from 'node:path';

import type { RealRepoEvaluationCase } from '@/evaluation/real-repo-evaluation.js';
import { isArray, isString } from '@/utils/is.js';

/** Default directory containing real-repository evaluation fixtures. */
export const DEFAULT_REAL_REPO_EVAL_ROOT = path.join(
  'evaluations',
  'real-repo',
);

/**
 * Resolve the real-repository evaluation root directory.
 * @param rootOverride Optional absolute or cwd-relative root.
 * @returns Absolute path to the evaluation root.
 */
export function resolveRealRepoEvalRoot(rootOverride?: string): string {
  const configured =
    rootOverride ??
    process.env.REAL_REPO_EVAL_ROOT ??
    DEFAULT_REAL_REPO_EVAL_ROOT;
  return path.resolve(configured);
}

/**
 * Read a fixture list, treating a missing value or a non-list as empty.
 * @param value Fixture value that should be a list.
 * @returns The list, or an empty list.
 */
function listOrEmpty<T>(value: readonly T[] | undefined): readonly T[] {
  return isArray(value) ? value : [];
}

/**
 * Check that a case's expected change IDs are unique and that its audience
 * and classification expectations only refer to those IDs.
 * WHY: The scorer treats an unknown ID differently per field (a `mustExclude`
 * ID it cannot find is skipped, so that check passes), so a typo in a fixture
 * would otherwise go unnoticed or surface far from its cause. Only IDs and
 * references are checked: a section that is missing or is not a list is left
 * to the scorer, as before.
 * @param evaluationCase Parsed evaluation case.
 * @param fileName Case file name used in error messages.
 * @throws Error listing every duplicate or unknown change ID in the case.
 */
export function validateRealRepoEvaluationCase(
  evaluationCase: RealRepoEvaluationCase,
  fileName: string,
): void {
  const problems: string[] = [];
  const changeIds = new Set<string>();
  const duplicateIds = new Set<string>();
  for (const change of listOrEmpty(
    evaluationCase.evidence?.expectedRelevantChanges,
  )) {
    if (!isString(change?.id)) continue;
    if (changeIds.has(change.id)) duplicateIds.add(change.id);
    changeIds.add(change.id);
  }
  for (const changeId of duplicateIds) {
    problems.push(
      `evidence.expectedRelevantChanges has duplicate change ID ${JSON.stringify(changeId)}`,
    );
  }

  const checkReference = (field: string, changeId: unknown): void => {
    if (!isString(changeId) || !changeIds.has(changeId)) {
      problems.push(
        `${field} has unknown change ID ${JSON.stringify(changeId)}`,
      );
    }
  };
  for (const audience of ['all', 'user'] as const) {
    const audienceExpectation =
      evaluationCase.expectations?.audience?.[audience];
    for (const changeId of listOrEmpty(audienceExpectation?.mustInclude)) {
      checkReference(`expectations.audience.${audience}.mustInclude`, changeId);
    }
    for (const changeId of listOrEmpty(audienceExpectation?.mustExclude)) {
      checkReference(`expectations.audience.${audience}.mustExclude`, changeId);
    }
  }
  listOrEmpty(evaluationCase.expectations?.classification).forEach(
    (expectation, index) => {
      checkReference(
        `expectations.classification[${index}].changeId`,
        expectation?.changeId,
      );
    },
  );

  if (problems.length > 0) {
    throw new Error(
      problems
        .map((problem) => `${fileName} (${evaluationCase.id}): ${problem}`)
        .join('\n'),
    );
  }
}

/**
 * Load every JSON evaluation case under `cases/`.
 * @param rootOverride Optional evaluation root override.
 * @returns Parsed evaluation cases sorted by id.
 */
export function loadRealRepoEvaluationCases(
  rootOverride?: string,
): RealRepoEvaluationCase[] {
  const root = resolveRealRepoEvalRoot(rootOverride);
  const casesDirectory = path.join(root, 'cases');
  if (!fs.existsSync(casesDirectory)) {
    throw new Error(
      `Real-repo evaluation cases directory missing: ${casesDirectory}`,
    );
  }

  const caseFiles = fs
    .readdirSync(casesDirectory)
    .filter((fileName) => fileName.endsWith('.json'))
    .sort();

  return caseFiles.map((fileName) => {
    const filePath = path.join(casesDirectory, fileName);
    let evaluationCase: RealRepoEvaluationCase;
    try {
      const raw = fs.readFileSync(filePath, 'utf8');
      evaluationCase = JSON.parse(raw) as RealRepoEvaluationCase;
    } catch (error) {
      throw new Error(`Failed to load real-repo evaluation case: ${filePath}`, {
        cause: error,
      });
    }
    validateRealRepoEvaluationCase(evaluationCase, fileName);
    return evaluationCase;
  });
}

/**
 * Read a pinned release-body fixture relative to the evaluation root.
 * @param relativePath Path relative to evaluations/real-repo.
 * @param rootOverride Optional evaluation root override.
 * @returns Release body Markdown text.
 */
export function readPinnedReleaseBody(
  relativePath: string,
  rootOverride?: string,
): string {
  const root = resolveRealRepoEvalRoot(rootOverride);
  const filePath = path.resolve(root, relativePath);
  if (!filePath.startsWith(root + path.sep) && filePath !== root) {
    throw new Error(
      `Release body path escapes evaluation root: ${relativePath}`,
    );
  }
  return fs.readFileSync(filePath, 'utf8');
}
