import {
  ACTION_PATH,
  PUBLIC_CONTRACT_PATH,
  WORKFLOW_PATH,
  WORKFLOW_V1_PATH,
} from './contract-data.js';
import { collectActionRunProblems } from './action-run.js';
import {
  collectActionEnvProblems,
  collectActionInputProblems,
  collectReadmeProblems,
  collectWorkflowForwardingProblems,
  collectWorkflowInputProblems,
  collectWorkflowSecretProblems,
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

/** Secret drift, tried on each of the two reusable workflows. */
const WORKFLOW_SECRET_DRIFTS: Array<
  [
    drift: string,
    edits: Array<[search: string, replacement: string]>,
    expectedProblem: string,
  ]
> = [
  [
    'stops declaring XAI_API_KEY',
    [['      XAI_API_KEY:\n        required: false\n', '']],
    'secrets: XAI_API_KEY: not declared',
  ],
  [
    'makes REPO_TOKEN required',
    [
      [
        '      REPO_TOKEN:\n        required: false\n',
        '      REPO_TOKEN:\n        required: true\n',
      ],
    ],
    'secrets: REPO_TOKEN: required is true, expected false',
  ],
  [
    'declares a secret outside the contract',
    [
      [
        '    secrets:\n',
        '    secrets:\n      MISTRAL_API_KEY:\n        required: false\n',
      ],
    ],
    'secrets: MISTRAL_API_KEY: not a contract secret',
  ],
  [
    'stops forwarding GEMINI_API_KEY',
    [['          GEMINI_API_KEY: ${{ secrets.GEMINI_API_KEY }}\n', '']],
    'action step env: GEMINI_API_KEY: not set, expected ${{ secrets.GEMINI_API_KEY }}',
  ],
  [
    'feeds OPENAI_API_KEY and ANTHROPIC_API_KEY from each other',
    [
      [
        'OPENAI_API_KEY: ${{ secrets.OPENAI_API_KEY }}',
        'OPENAI_API_KEY: ${{ secrets.ANTHROPIC_API_KEY }}',
      ],
      [
        'ANTHROPIC_API_KEY: ${{ secrets.ANTHROPIC_API_KEY }}',
        'ANTHROPIC_API_KEY: ${{ secrets.OPENAI_API_KEY }}',
      ],
    ],
    'action step env: OPENAI_API_KEY: set from ${{ secrets.ANTHROPIC_API_KEY }}',
  ],
  [
    'feeds CHANGELOG_BOT_APP_ID from the App private key',
    [
      [
        'CHANGELOG_BOT_APP_ID: ${{ secrets.CHANGELOG_BOT_APP_ID }}',
        'CHANGELOG_BOT_APP_ID: ${{ secrets.CHANGELOG_BOT_APP_PRIVATE_KEY }}',
      ],
    ],
    'action step env: CHANGELOG_BOT_APP_ID: set from ${{ secrets.CHANGELOG_BOT_APP_PRIVATE_KEY }}',
  ],
  [
    'feeds TYPESAFE_API_KEY from XAI_API_KEY',
    [
      [
        'TYPESAFE_API_KEY: ${{ secrets.TYPESAFE_API_KEY }}',
        'TYPESAFE_API_KEY: ${{ secrets.XAI_API_KEY }}',
      ],
    ],
    'action step env: TYPESAFE_API_KEY: set from ${{ secrets.XAI_API_KEY }}',
  ],
  [
    'reads secrets.GITHUB_TOKEN instead of REPO_TOKEN',
    [
      [
        'GITHUB_TOKEN: ${{ secrets.REPO_TOKEN }}',
        'GITHUB_TOKEN: ${{ secrets.GITHUB_TOKEN }}',
      ],
    ],
    'action step env: GITHUB_TOKEN: set from ${{ secrets.GITHUB_TOKEN }}, expected ${{ secrets.REPO_TOKEN }}',
  ],
  [
    'falls back to github.token',
    [
      [
        'GITHUB_TOKEN: ${{ secrets.REPO_TOKEN }}',
        'GITHUB_TOKEN: ${{ secrets.REPO_TOKEN || github.token }}',
      ],
    ],
    'action step env: GITHUB_TOKEN: set from ${{ secrets.REPO_TOKEN || github.token }}, expected ${{ secrets.REPO_TOKEN }}',
  ],
  [
    'forwards a secret outside the contract, spelled SECRETS',
    [
      [
        '        env:\n',
        '        env:\n          MISTRAL_API_KEY: ${{ SECRETS.MISTRAL_API_KEY }}\n',
      ],
    ],
    'action step env: MISTRAL_API_KEY: set from ${{ SECRETS.MISTRAL_API_KEY }}, not a contract secret',
  ],
];

function workflowSecretDriftCases(workflowPath: string): DriftCase[] {
  return WORKFLOW_SECRET_DRIFTS.map(([drift, edits, expectedProblem]) => [
    `${workflowPath} ${drift}`,
    workflowPath,
    (workflowYaml) => collectWorkflowSecretProblems(workflowYaml, workflowPath),
    edits,
    // The v1 rows also prove that a problem names the file it is in.
    `${workflowPath}: ${expectedProblem}`,
  ]);
}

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
    'the CLI reference names the wrong workflow input for Release ref',
    PUBLIC_CONTRACT_PATH,
    collectReadmeProblems,
    [['`release_tag`', '`release_name`']],
    'CLI reference: Release ref: workflow input release_name, expected release_tag',
  ],
  [
    'the CLI reference lists an audience value the CLI does not accept',
    PUBLIC_CONTRACT_PATH,
    collectReadmeProblems,
    [['accepts `all` or `user`', 'accepts `all` or `users`']],
    'CLI reference: Changelog audience: config cell names ["users"]',
  ],
  [
    'the CLI reference documents the wrong WHY PR limit default',
    PUBLIC_CONTRACT_PATH,
    collectReadmeProblems,
    [['`whyMaxPrs`, default `30`', '`whyMaxPrs`, default `20`']],
    'CLI reference: WHY PR limit: config cell',
  ],
  [
    'the CLI reference stops listing the user audience value',
    PUBLIC_CONTRACT_PATH,
    collectReadmeProblems,
    [['accepts `all` or `user`', 'accepts `all`']],
    'CLI reference: Changelog audience: config cell does not document accepted value(s) ["user"]',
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
  ...workflowSecretDriftCases(WORKFLOW_PATH),
  ...workflowSecretDriftCases(WORKFLOW_V1_PATH),
];
