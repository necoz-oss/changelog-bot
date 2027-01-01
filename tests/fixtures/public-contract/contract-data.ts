import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { CliOptions } from '@/schema/cli.js';

export const PUBLIC_CONTRACT_HEADING =
  '## Public contract: CLI, Action, reusable workflow, and config';
export const PUBLIC_CONTRACT_PATH = 'CLI_REFERENCE.md';
export const CONFIGURATION_PATH = 'CONFIGURATION.md';
export const ACTION_PATH = 'action.yml';
export const WORKFLOW_PATH = '.github/workflows/changelog.yaml';
export const WORKFLOW_V1_PATH = '.github/workflows/changelog-v1.yaml';

const REPO_ROOT = process.cwd();

export type ContractRow = {
  /** Human-readable table purpose from the CLI reference. */
  purpose: string;
  /** CLI flags listed in the public contract table. */
  cliFlags: string[];
  /** Composite action input listed in the public contract table. */
  actionInput?: string;
  /** Reusable workflow input listed in the public contract table. */
  workflowInput?: string;
  /** Config key listed in the public contract table. */
  configKey?: string;
};

export function readRepoFile(relativePath: string): string {
  return readFileSync(join(REPO_ROOT, relativePath), 'utf8').replace(
    /\r\n/g,
    '\n',
  );
}

export function uniqueSorted(values: string[]): string[] {
  return [...new Set(values)].sort();
}

export function extractCodeSpans(markdownCell: string): string[] {
  return [...markdownCell.matchAll(/`([^`]+)`/g)].map(
    (codeSpanMatch) => codeSpanMatch[1],
  );
}

export function toErrorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

/** How a value travels from an Action input to the CLI. */
export type ValueKind =
  /** Free text, sent as `--flag <value>` when non-empty. */
  | 'string'
  /** One of `values`, sent as `--flag <value>` when non-empty. */
  | 'enum'
  /** An integer, sent as `--flag <value>` when non-empty. */
  | 'number'
  /** `'true'` sends the flag and `'false'` sends its `--no-*` form. */
  | 'boolean'
  /** A `--no-*` flag: `'true'` sends it and `'false'` sends the positive form. */
  | 'negated-boolean'
  /** Read by the action itself; never reaches the CLI. */
  | 'action-only';

export type PublicOption = {
  /** CLI reference purpose cell; rows are compared in README order. */
  purpose: string;
  /** CLI flag as documented; booleans also accept the opposite form. */
  cliFlag?: string;
  /** Composite action input. */
  actionInput?: string;
  /** Reusable workflow input. */
  workflowInput?: string;
  /** Config file key, which is also the parsed CLI option name. */
  configKey?: keyof CliOptions;
  /** How the value is forwarded. */
  kind: ValueKind;
  /** Accepted values of an enum option. */
  values?: readonly string[];
  /** Effective default; undefined when the option is unset or derived at run time. */
  defaultValue?: string | number | boolean;
  /** `default:` declared in action.yml. */
  actionDefault?: string;
  /** `default:` declared in the reusable workflow. */
  workflowDefault?: string;
  /** Why the row is not a plain CLI-backed option on every surface. */
  exception?: string;
};

/**
 * The public contract, one entry per CLI reference row. Every surface is checked
 * against this table row by row, so a swapped or dropped mapping fails even
 * when the declared name sets still match.
 */
export const PUBLIC_OPTIONS: readonly PublicOption[] = [
  {
    purpose: 'Config file',
    cliFlag: '--config',
    actionInput: 'config-path',
    workflowInput: 'config_path',
    kind: 'string',
    exception: 'not a config key: it selects the config file itself',
  },
  {
    purpose: 'Repository path',
    cliFlag: '--repo-path',
    configKey: 'repoPath',
    kind: 'string',
    defaultValue: '.',
    exception:
      'CLI and config only: the Action and the reusable workflow run from the checkout root',
  },
  {
    purpose: 'Changelog path',
    cliFlag: '--changelog-path',
    actionInput: 'changelog-path',
    workflowInput: 'changelog_path',
    configKey: 'changelogPath',
    kind: 'string',
    defaultValue: 'CHANGELOG.md',
  },
  {
    purpose: 'PR base branch',
    cliFlag: '--base-branch',
    actionInput: 'base-branch',
    workflowInput: 'base_branch',
    configKey: 'baseBranch',
    kind: 'string',
    defaultValue: 'main',
  },
  {
    purpose: 'Provider',
    cliFlag: '--provider',
    actionInput: 'provider',
    workflowInput: 'provider',
    configKey: 'provider',
    kind: 'enum',
    values: ['openai', 'anthropic', 'gemini', 'xai'],
    defaultValue: 'openai',
  },
  {
    purpose: 'Release ref',
    cliFlag: '--release-tag',
    actionInput: 'release-tag',
    workflowInput: 'release_tag',
    configKey: 'releaseTag',
    kind: 'string',
    exception: 'derived at run time: the latest tag, or HEAD',
  },
  {
    purpose: 'Version label',
    cliFlag: '--release-name',
    actionInput: 'release-name',
    workflowInput: 'release_name',
    configKey: 'releaseName',
    kind: 'string',
    exception: 'derived at run time from the release ref',
  },
  {
    purpose: 'Release notes body',
    cliFlag: '--release-body',
    actionInput: 'release-body',
    workflowInput: 'release_body',
    configKey: 'releaseBody',
    kind: 'string',
    defaultValue: '',
  },
  {
    purpose: 'Output language',
    cliFlag: '--language',
    actionInput: 'language',
    workflowInput: 'language',
    configKey: 'language',
    kind: 'string',
    defaultValue: 'en',
  },
  {
    purpose: 'Changelog audience',
    cliFlag: '--audience',
    actionInput: 'audience',
    workflowInput: 'audience',
    configKey: 'audience',
    kind: 'enum',
    values: ['all', 'user'],
    defaultValue: 'all',
  },
  {
    purpose: 'Release automation entries',
    cliFlag: '--include-release-automation',
    actionInput: 'include-release-automation',
    workflowInput: 'include_release_automation',
    configKey: 'includeReleaseAutomation',
    kind: 'boolean',
    defaultValue: false,
    exception:
      'CLI and config only: opt in to retaining automated changelog-generation and version-bump PRs',
  },
  {
    purpose: 'Bot contributor mentions',
    cliFlag: '--exclude-bot-contributors',
    actionInput: 'exclude-bot-contributors',
    workflowInput: 'exclude_bot_contributors',
    configKey: 'excludeBotContributors',
    kind: 'boolean',
    defaultValue: false,
  },
  {
    purpose: 'Extra instructions',
    cliFlag: '--instructions',
    actionInput: 'instructions',
    workflowInput: 'instructions',
    configKey: 'instructions',
    kind: 'string',
  },
  {
    purpose: 'Instructions file',
    cliFlag: '--instructions-file',
    actionInput: 'instructions-file',
    workflowInput: 'instructions_file',
    configKey: 'instructionsFile',
    kind: 'string',
  },
  {
    purpose: 'Output destination',
    cliFlag: '--output',
    actionInput: 'output',
    workflowInput: 'output',
    configKey: 'output',
    kind: 'enum',
    values: ['pull-request', 'file', 'stdout'],
    defaultValue: 'pull-request',
  },
  {
    purpose: 'Version heading links',
    cliFlag: '--heading-link-style',
    actionInput: 'heading-link-style',
    workflowInput: 'heading_link_style',
    configKey: 'headingLinkStyle',
    kind: 'enum',
    values: ['reference', 'inline', 'plain'],
    defaultValue: 'reference',
  },
  {
    purpose: 'Full Changelog line',
    cliFlag: '--full-changelog',
    actionInput: 'full-changelog',
    workflowInput: 'full_changelog',
    configKey: 'fullChangelog',
    kind: 'boolean',
    defaultValue: true,
  },
  {
    purpose: 'Changelog drift check',
    cliFlag: '--check',
    actionInput: 'check',
    workflowInput: 'check',
    configKey: 'check',
    kind: 'boolean',
    defaultValue: false,
  },
  {
    purpose: 'Preview only',
    cliFlag: '--dry-run',
    actionInput: 'dry-run',
    workflowInput: 'dry_run',
    configKey: 'dryRun',
    kind: 'boolean',
    defaultValue: false,
  },
  {
    purpose: 'JSON dry-run report',
    cliFlag: '--dry-run-json-report',
    actionInput: 'dry-run-json-report',
    workflowInput: 'dry_run_json_report',
    configKey: 'dryRunJsonReport',
    kind: 'boolean',
    defaultValue: false,
  },
  {
    purpose: 'Fail on provider errors',
    cliFlag: '--fail-on-llm-error',
    actionInput: 'fail-on-llm-error',
    workflowInput: 'fail_on_llm_error',
    configKey: 'failOnLlmError',
    kind: 'boolean',
    defaultValue: false,
  },
  {
    purpose: 'Require provider key',
    cliFlag: '--require-provider',
    actionInput: 'require-provider',
    workflowInput: 'require_provider',
    configKey: 'requireProvider',
    kind: 'boolean',
    defaultValue: false,
  },
  {
    purpose: 'Deterministic mode',
    cliFlag: '--no-ai',
    actionInput: 'no-ai',
    workflowInput: 'no_ai',
    configKey: 'noAi',
    kind: 'negated-boolean',
    defaultValue: false,
    exception:
      'alias: yargs parses `--no-ai` and `--ai` as the `ai` option, stored inverted as `noAi`',
  },
  {
    purpose: 'WHY extraction',
    cliFlag: '--why',
    actionInput: 'why',
    workflowInput: 'why',
    configKey: 'why',
    kind: 'boolean',
    defaultValue: false,
  },
  {
    purpose: 'WHY engine',
    cliFlag: '--why-engine',
    actionInput: 'why-engine',
    workflowInput: 'why_engine',
    configKey: 'whyEngine',
    kind: 'enum',
    values: ['llm', 'jev'],
    defaultValue: 'llm',
  },
  {
    purpose: 'WHY PR limit',
    cliFlag: '--why-max-prs',
    actionInput: 'why-max-prs',
    workflowInput: 'why_max_prs',
    configKey: 'whyMaxPrs',
    kind: 'number',
    defaultValue: 30,
  },
  {
    purpose: 'WHY chars per PR',
    cliFlag: '--why-max-chars-per-pr',
    actionInput: 'why-max-chars-per-pr',
    workflowInput: 'why_max_chars_per_pr',
    configKey: 'whyMaxCharsPerPr',
    kind: 'number',
    defaultValue: 800,
  },
  {
    purpose: 'WHY confidence',
    cliFlag: '--why-confidence',
    actionInput: 'why-confidence',
    workflowInput: 'why_confidence',
    configKey: 'whyConfidence',
    kind: 'enum',
    values: ['low', 'medium', 'high'],
    defaultValue: 'medium',
  },
  {
    purpose: 'WHY label',
    cliFlag: '--why-label',
    actionInput: 'why-label',
    workflowInput: 'why_label',
    configKey: 'whyLabel',
    kind: 'string',
    defaultValue: 'Why',
  },
  {
    purpose: 'CLI package version',
    actionInput: 'npm-version',
    workflowInput: 'npm_version',
    kind: 'action-only',
    defaultValue: 'Action ref major range',
    exception:
      'Action-only: omitted npm-version is derived from github.action_ref; explicit dist-tags, ranges, and immutable versions override it',
  },
  {
    purpose: 'Package age guard',
    actionInput: 'minimum-package-age-days',
    workflowInput: 'minimum_package_age_days',
    kind: 'action-only',
    defaultValue: '0',
    actionDefault: '0',
    workflowDefault: '0',
    exception: "Action-only: becomes pnpm's minimum-release-age, in minutes",
  },
];

export type WorkflowSecret = {
  /** Secret declared under `on.workflow_call.secrets`. */
  name: string;
  /** Expected `required:` of the declaration. */
  required: boolean;
  /** Action step variable that receives it. */
  envName: string;
};

/**
 * Secrets of the reusable workflows. Each versioned file is checked against
 * this table, so a mistake copied into both of them still fails. All of them
 * are optional: a caller passes REPO_TOKEN or the App credentials, and only the
 * provider keys it uses.
 */
export const WORKFLOW_SECRETS: readonly WorkflowSecret[] = [
  // WHY: No `github.token` fallback. The CLI prefers GITHUB_TOKEN over the App
  // credentials, so a fallback would turn GitHub App authentication off.
  { name: 'REPO_TOKEN', required: false, envName: 'GITHUB_TOKEN' },
  {
    name: 'CHANGELOG_BOT_APP_ID',
    required: false,
    envName: 'CHANGELOG_BOT_APP_ID',
  },
  {
    name: 'CHANGELOG_BOT_APP_PRIVATE_KEY',
    required: false,
    envName: 'CHANGELOG_BOT_APP_PRIVATE_KEY',
  },
  {
    name: 'CHANGELOG_BOT_APP_INSTALLATION_ID',
    required: false,
    envName: 'CHANGELOG_BOT_APP_INSTALLATION_ID',
  },
  { name: 'OPENAI_API_KEY', required: false, envName: 'OPENAI_API_KEY' },
  { name: 'ANTHROPIC_API_KEY', required: false, envName: 'ANTHROPIC_API_KEY' },
  { name: 'GEMINI_API_KEY', required: false, envName: 'GEMINI_API_KEY' },
  { name: 'XAI_API_KEY', required: false, envName: 'XAI_API_KEY' },
  { name: 'TYPESAFE_API_KEY', required: false, envName: 'TYPESAFE_API_KEY' },
];

export function optionForActionInput(
  actionInput: string,
): PublicOption | undefined {
  return PUBLIC_OPTIONS.find((option) => option.actionInput === actionInput);
}

export function actionEnvName(actionInput: string): string {
  return `INPUT_${actionInput.toUpperCase().replaceAll('-', '_')}`;
}

/** `--check` <-> `--no-check` and `--no-ai` <-> `--ai`. */
export function oppositeFlag(cliFlag: string): string {
  return cliFlag.startsWith('--no-')
    ? `--${cliFlag.slice('--no-'.length)}`
    : `--no-${cliFlag.slice('--'.length)}`;
}

export function inputsExpression(name: string): string {
  return '${{ inputs.' + name + ' }}';
}

export function secretsExpression(name: string): string {
  return '${{ secrets.' + name + ' }}';
}

/** Name of the input a `${{ inputs.x }}` or `${{ inputs['x'] }}` value reads. */
export function referencedInput(expression: string): string | undefined {
  const inputMatch =
    /^\$\{\{\s*inputs(?:\.([a-z0-9_]+)|\[\s*(['"])([a-z0-9_-]+)\2\s*\])\s*\}\}$/.exec(
      expression.trim(),
    );
  return inputMatch ? (inputMatch[1] ?? inputMatch[3]) : undefined;
}

export function describeDefault(value: string | undefined): string {
  return value === undefined ? 'no default' : `default '${value}'`;
}

export function documentedCliFlags(option: PublicOption): string[] {
  if (!option.cliFlag) return [];
  return option.kind === 'boolean' || option.kind === 'negated-boolean'
    ? [option.cliFlag, oppositeFlag(option.cliFlag)]
    : [option.cliFlag];
}

export type ActionRunCase = {
  /** Action input set for this run; every other input is empty. */
  input?: string;
  value: string;
  /** CLI arguments expected after the package spec. */
  flags: string[];
  /** Version expected in `@nyaomaru/changelog-bot@<version>`. */
  packageVersion?: string;
  /** Expected pnpm minimum-release-age. */
  ageMinutes?: number;
};

export function actionRunCases(): ActionRunCase[] {
  const cases: ActionRunCase[] = [{ value: '', flags: [] }];
  for (const option of PUBLIC_OPTIONS) {
    const { actionInput, cliFlag } = option;
    if (!actionInput || !cliFlag) continue;
    switch (option.kind) {
      case 'string': {
        const value = `two words for ${actionInput}`;
        cases.push({ input: actionInput, value, flags: [cliFlag, value] });
        break;
      }
      case 'number':
        cases.push({ input: actionInput, value: '12', flags: [cliFlag, '12'] });
        break;
      case 'enum':
        for (const value of option.values ?? []) {
          cases.push({ input: actionInput, value, flags: [cliFlag, value] });
        }
        break;
      case 'boolean':
      case 'negated-boolean':
        cases.push(
          { input: actionInput, value: 'true', flags: [cliFlag] },
          {
            input: actionInput,
            value: 'false',
            flags: [oppositeFlag(cliFlag)],
          },
        );
        break;
    }
  }
  // WHY: workflow_call preserves omission as an empty string; the composite
  // action derives the matching npm major from github.action_ref.
  cases.push(
    { input: 'npm-version', value: '', flags: [] },
    {
      input: 'npm-version',
      value: '1.2.3',
      flags: [],
      packageVersion: '1.2.3',
    },
    {
      input: 'npm-version',
      value: '2.0.0',
      flags: [],
      packageVersion: '2.0.0',
    },
    {
      input: 'minimum-package-age-days',
      value: '2',
      flags: [],
      ageMinutes: 2 * 24 * 60,
    },
    {
      input: 'minimum-package-age-days',
      value: '010',
      flags: [],
      ageMinutes: 10 * 24 * 60,
    },
  );
  return cases;
}

export type ConfigValue = string | number | boolean;

export type PrecedenceCase = [
  label: string,
  configKey: keyof CliOptions,
  configValue: ConfigValue,
  argv: string[],
  expected: ConfigValue,
];

/** Config values, each with CLI arguments that must override it. */
export function overrideSamples(
  option: PublicOption,
  cliFlag: string,
): Array<[configured: ConfigValue, argv: string[], explicit: ConfigValue]> {
  switch (option.kind) {
    case 'string': {
      const explicit = `cli ${option.configKey}`;
      return [[`config ${option.configKey}`, [cliFlag, explicit], explicit]];
    }
    case 'number':
      return [[7, [cliFlag, '12'], 12]];
    case 'enum': {
      const values = option.values ?? [];
      const configured = values.find((value) => value !== option.defaultValue);
      const explicit =
        values.find(
          (value) => value !== configured && value !== option.defaultValue,
        ) ?? values.find((value) => value !== configured);
      if (!configured || !explicit) {
        throw new Error(`${cliFlag} needs at least two enum values`);
      }
      return [[configured, [cliFlag, explicit], explicit]];
    }
    case 'boolean':
    case 'negated-boolean': {
      // Both directions, so an explicit false is never lost to a true config.
      const defaultValue = option.defaultValue === true;
      const flagFor = (value: boolean) =>
        value ? cliFlag : oppositeFlag(cliFlag);
      return [
        [!defaultValue, [flagFor(defaultValue)], defaultValue],
        [defaultValue, [flagFor(!defaultValue)], !defaultValue],
      ];
    }
    default:
      return [];
  }
}

export function precedenceCases(): PrecedenceCase[] {
  return PUBLIC_OPTIONS.flatMap((option): PrecedenceCase[] => {
    const { cliFlag, configKey } = option;
    if (!cliFlag || !configKey) return [];
    const samples = overrideSamples(option, cliFlag);
    if (samples.length === 0) return [];
    const [configured] = samples[0];
    return [
      [
        `${cliFlag} omitted keeps the config value ${JSON.stringify(configured)}`,
        configKey,
        configured,
        [],
        configured,
      ],
      ...samples.map(([configValue, argv, explicit]): PrecedenceCase => [
        `${argv[0]} overrides the config value ${JSON.stringify(configValue)}`,
        configKey,
        configValue,
        argv,
        explicit,
      ]),
    ];
  });
}

export type EnumCase = [
  label: string,
  configKey: keyof CliOptions,
  cliFlag: string,
  value: string,
];

export function enumCases(): EnumCase[] {
  return PUBLIC_OPTIONS.flatMap((option): EnumCase[] => {
    const { cliFlag, configKey } = option;
    if (option.kind !== 'enum' || !cliFlag || !configKey) return [];
    return (option.values ?? []).map((value): EnumCase => [
      `${cliFlag} ${value}`,
      configKey,
      cliFlag,
      value,
    ]);
  });
}
