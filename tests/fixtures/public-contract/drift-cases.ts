import { ACTION_PATH, README_PATH, WORKFLOW_PATH } from './contract-data.js';
import { collectActionRunProblems } from './action-run.js';
import {
  collectActionEnvProblems,
  collectActionInputProblems,
  collectReadmeProblems,
  collectWorkflowForwardingProblems,
  collectWorkflowInputProblems,
} from './readme-yaml.js';

export function replaceOnce(
  text: string,
  search: string,
  replacement: string,
): string {
  const first = text.indexOf(search);
  if (first === -1 || text.indexOf(search, first + 1) !== -1) {
    throw new Error(
      `Drift fixture is stale: expected exactly one ${JSON.stringify(search)}`,
    );
  }
  return text.slice(0, first) + replacement + text.slice(first + search.length);
}

export type DriftCase = [
  drift: string,
  file: string,
  check: (text: string) => string[],
  edits: Array<[search: string, replacement: string]>,
  expectedProblem: string,
];

/** Intentional drift, applied to the real file text in memory. */
export const DRIFT_CASES: DriftCase[] = [
  [
    'the workflow feeds release-tag and release-name from each other',
    WORKFLOW_PATH,
    collectWorkflowForwardingProblems,
    [
      [
        'release-tag: ${{ inputs.release_tag }}',
        'release-tag: ${{ inputs.release_name }}',
      ],
      [
        'release-name: ${{ inputs.release_name }}',
        'release-name: ${{ inputs.release_tag }}',
      ],
    ],
    'reusable workflow with: release-tag: forwarded from ${{ inputs.release_name }}',
  ],
  [
    'the workflow feeds no-ai from why',
    WORKFLOW_PATH,
    collectWorkflowForwardingProblems,
    [['no-ai: ${{ inputs.no_ai }}', 'no-ai: ${{ inputs.why }}']],
    'reusable workflow with: no-ai: forwarded from ${{ inputs.why }}',
  ],
  [
    'the workflow stops forwarding why-label',
    WORKFLOW_PATH,
    collectWorkflowForwardingProblems,
    [['          why-label: ${{ inputs.why_label }}\n', '']],
    'reusable workflow with: why-label: forwarded 0 times',
  ],
  [
    "the workflow gives dry_run a default: 'false'",
    WORKFLOW_PATH,
    collectWorkflowInputProblems,
    [['      dry_run:\n', "      dry_run:\n        default: 'false'\n"]],
    "reusable workflow inputs: dry_run: default 'false', expected no default",
  ],
  [
    'the workflow makes release_tag required',
    WORKFLOW_PATH,
    collectWorkflowInputProblems,
    [
      [
        '      release_tag:\n        required: false\n',
        '      release_tag:\n        required: true\n',
      ],
    ],
    'reusable workflow inputs: release_tag: required is true',
  ],
  [
    "the action gives dry-run a default: 'false'",
    ACTION_PATH,
    collectActionInputProblems,
    [['  dry-run:\n', "  dry-run:\n    default: 'false'\n"]],
    "action inputs: dry-run: default 'false', expected no default",
  ],
  [
    'the action env reads release-tag and release-name from each other',
    ACTION_PATH,
    collectActionEnvProblems,
    [
      [
        "INPUT_RELEASE_TAG: ${{ inputs['release-tag'] }}",
        "INPUT_RELEASE_TAG: ${{ inputs['release-name'] }}",
      ],
      [
        "INPUT_RELEASE_NAME: ${{ inputs['release-name'] }}",
        "INPUT_RELEASE_NAME: ${{ inputs['release-tag'] }}",
      ],
    ],
    "action env: release-tag: INPUT_RELEASE_TAG reads ${{ inputs['release-name'] }}",
  ],
  [
    'the action env feeds why-max-prs from why-max-chars-per-pr',
    ACTION_PATH,
    collectActionEnvProblems,
    [
      [
        "INPUT_WHY_MAX_PRS: ${{ inputs['why-max-prs'] }}",
        "INPUT_WHY_MAX_PRS: ${{ inputs['why-max-chars-per-pr'] }}",
      ],
    ],
    "action env: why-max-prs: INPUT_WHY_MAX_PRS reads ${{ inputs['why-max-chars-per-pr'] }}",
  ],
  [
    'the action sends the tag as --release-name and the name as --release-tag',
    ACTION_PATH,
    collectActionRunProblems,
    [
      [
        'CMD+=(--release-tag "${INPUT_RELEASE_TAG}")',
        'CMD+=(--release-name "${INPUT_RELEASE_TAG}")',
      ],
      [
        'CMD+=(--release-name "${INPUT_RELEASE_NAME}")',
        'CMD+=(--release-tag "${INPUT_RELEASE_NAME}")',
      ],
    ],
    'action run: release-tag="two words for release-tag": sent',
  ],
  [
    "the action drops the 'false' branch of dry-run",
    ACTION_PATH,
    collectActionRunProblems,
    [
      [
        '        elif [ "${INPUT_DRY_RUN:-}" = "false" ]; then\n          CMD+=(--no-dry-run)\n',
        '',
      ],
    ],
    'action run: dry-run="false": sent',
  ],
  [
    "the action sends --ai for no-ai 'true'",
    ACTION_PATH,
    collectActionRunProblems,
    [['CMD+=(--no-ai)', 'CMD+=(--ai)']],
    'action run: no-ai="true": sent',
  ],
  [
    'the action lets an omitted npm-version fall back to latest',
    ACTION_PATH,
    collectActionRunProblems,
    [
      [
        'PACKAGE_VERSION="${INPUT_NPM_VERSION:-}"',
        'PACKAGE_VERSION="${INPUT_NPM_VERSION:-latest}"',
      ],
    ],
    'action run: npm-version="": sent',
  ],
  [
    'the action reads minimum-package-age-days as octal',
    ACTION_PATH,
    collectActionRunProblems,
    [
      [
        '$(( 10#${INPUT_MINIMUM_PACKAGE_AGE_DAYS} ))',
        '$(( ${INPUT_MINIMUM_PACKAGE_AGE_DAYS} ))',
      ],
    ],
    'action run: minimum-package-age-days="010": sent',
  ],
  [
    'the README names the wrong workflow input for Release ref',
    README_PATH,
    collectReadmeProblems,
    [['`release_tag`', '`release_name`']],
    'README: Release ref: workflow input release_name, expected release_tag',
  ],
  [
    'the README lists an audience value the CLI does not accept',
    README_PATH,
    collectReadmeProblems,
    [['accepts `all` or `user`', 'accepts `all` or `users`']],
    'README: Changelog audience: config cell names ["users"]',
  ],
  [
    'the README documents the wrong WHY PR limit default',
    README_PATH,
    collectReadmeProblems,
    [['`whyMaxPrs`, default `30`', '`whyMaxPrs`, default `20`']],
    'README: WHY PR limit: config cell',
  ],
  [
    'the README stops listing the user audience value',
    README_PATH,
    collectReadmeProblems,
    [['accepts `all` or `user`', 'accepts `all`']],
    'README: Changelog audience: config cell does not document accepted value(s) ["user"]',
  ],
  [
    'the action declares required twice for dry-run',
    ACTION_PATH,
    collectActionInputProblems,
    [
      [
        '  dry-run:\n    description:',
        '  dry-run:\n    required: false\n    description:',
      ],
    ],
    'action.yml: invalid YAML: duplicated mapping key',
  ],
  [
    'the workflow declares dry_run twice',
    WORKFLOW_PATH,
    collectWorkflowInputProblems,
    [
      [
        '      dry_run:\n        required: false\n        type: string\n',
        '      dry_run:\n        required: false\n        type: string\n      dry_run:\n        required: false\n        type: string\n',
      ],
    ],
    '.github/workflows/changelog.yaml: invalid YAML: duplicated mapping key',
  ],
  [
    'the action declares dry-run with an unsupported structure',
    ACTION_PATH,
    collectActionInputProblems,
    [
      [
        '  dry-run:\n    description: "If \'true\', print updated changelog without writing or PR"\n    required: false\n',
        '  dry-run: []\n',
      ],
    ],
    'action.yml: inputs.dry-run: unsupported YAML structure; expected a mapping',
  ],
  [
    'the workflow declares dry_run with an unsupported structure',
    WORKFLOW_PATH,
    collectWorkflowInputProblems,
    [
      [
        '      dry_run:\n        required: false\n        type: string\n',
        '      dry_run: string\n',
      ],
    ],
    '.github/workflows/changelog.yaml: on.workflow_call.inputs.dry_run: unsupported YAML structure; expected a mapping',
  ],
];
