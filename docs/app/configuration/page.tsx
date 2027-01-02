import type { Metadata } from 'next';
import { CodeBlock } from '@/components/code/code-block';
import { CopyButton } from '@/components/code/copy-button';
import { DocsShell } from '@/components/docs-shell';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { CONFIG_SCHEMA_URL, DOCUMENTATION_VERSION } from '@/lib/versions';

export const metadata: Metadata = {
  title: 'Configuration | changelog-bot docs',
  description:
    'Complete configuration reference for changelog-bot CLI and GitHub integrations.',
};

const configExample = `{
  "$schema": "${CONFIG_SCHEMA_URL}",
  "changelogPath": "CHANGELOG.md",
  "provider": "openai",
  "language": "en",
  "audience": "all",
  "output": "pull-request",
  "fullChangelog": true,
  "why": true
}`;

type OptionRow = {
  name: string;
  description: string;
  values: string;
  defaultValue: string;
};

function ReferenceTable({ rows }: { rows: OptionRow[] }) {
  return (
    <div
      className='config-table-wrap'
      role='region'
      aria-label='Configuration options'
      tabIndex={0}
    >
      <table className='config-table'>
        <thead>
          <tr>
            <th scope='col'>Option</th>
            <th scope='col'>Description</th>
            <th scope='col'>Accepted values</th>
            <th scope='col'>Default</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.name}>
              <td>
                <code>{row.name}</code>
              </td>
              <td>{row.description}</td>
              <td>{row.values}</td>
              <td>{row.defaultValue}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

const optionGroups: { id: string; title: string; rows: OptionRow[] }[] = [
  {
    id: 'repository-release',
    title: 'Repository and release',
    rows: [
      {
        name: 'repoPath',
        description: 'Repository root used to read Git history.',
        values: 'Path',
        defaultValue: '`.`',
      },
      {
        name: 'changelogPath',
        description: 'Changelog file to read and update.',
        values: 'Path',
        defaultValue: '`CHANGELOG.md`',
      },
      {
        name: 'baseBranch',
        description: 'Base branch for a changelog pull request.',
        values: 'Branch name',
        defaultValue: '`main`',
      },
      {
        name: 'releaseTag',
        description: 'Git ref used for the release.',
        values: 'Tag, commit, or `HEAD`',
        defaultValue: 'Latest tag, or `HEAD` when no tag exists',
      },
      {
        name: 'releaseName',
        description: 'Version label shown in the changelog heading.',
        values: 'String',
        defaultValue: 'Derived from the release ref',
      },
      {
        name: 'releaseBody',
        description:
          'Additional release notes merged into the generated entry.',
        values: 'String',
        defaultValue: 'Empty',
      },
    ],
  },
  {
    id: 'generation',
    title: 'Changelog generation',
    rows: [
      {
        name: 'provider',
        description:
          'Provider used for optional AI classification and writing.',
        values: '`openai`, `anthropic`, `gemini`, `xai`',
        defaultValue: '`openai`',
      },
      {
        name: 'language',
        description: 'Language for generated changelog prose.',
        values: 'Non-empty language name or code',
        defaultValue: '`en`',
      },
      {
        name: 'audience',
        description: 'Choose which changes to emphasize for readers.',
        values: '`all`, `user`',
        defaultValue: '`all`',
      },
      {
        name: 'excludeBotContributors',
        description:
          'Remove only confirmed GitHub bot accounts from imported New Contributors sections. Dependency updates stay unchanged.',
        values: '`true`, `false`',
        defaultValue: '`false`',
      },
      {
        name: 'noAi',
        description: 'Skip provider calls and use deterministic generation.',
        values: '`true`, `false`',
        defaultValue: '`false`',
      },
    ],
  },
  {
    id: 'output-formatting',
    title: 'Output and formatting',
    rows: [
      {
        name: 'output',
        description: 'Where generated changelog content is delivered.',
        values: '`pull-request`, `file`, `stdout`',
        defaultValue: '`pull-request`',
      },
      {
        name: 'headingLinkStyle',
        description: 'Link format for the release heading.',
        values: '`reference`, `inline`, `plain`',
        defaultValue: '`reference`',
      },
      {
        name: 'fullChangelog',
        description: 'Include a Full Changelog comparison link.',
        values: '`true`, `false`',
        defaultValue: '`true`',
      },
    ],
  },
  {
    id: 'ai-instructions',
    title: 'AI providers and custom instructions',
    rows: [
      {
        name: 'instructions',
        description: 'Additional writing and grouping guidance.',
        values: 'String',
        defaultValue: 'Unset',
      },
      {
        name: 'instructionsFile',
        description: 'Read additional guidance from a file.',
        values: 'Path',
        defaultValue: 'Unset',
      },
      {
        name: 'requireProvider',
        description: 'Fail if the selected provider has no API key.',
        values: '`true`, `false`',
        defaultValue: '`false`',
      },
      {
        name: 'failOnLlmError',
        description:
          'Fail on provider errors instead of using fallback output.',
        values: '`true`, `false`',
        defaultValue: '`false`',
      },
    ],
  },
  {
    id: 'why-extraction',
    title: 'WHY extraction',
    rows: [
      {
        name: 'why',
        description:
          'Opt in to short WHY notes from pull request descriptions.',
        values: '`true`, `false`',
        defaultValue: '`false`',
      },
      {
        name: 'whyEngine',
        description: 'Engine used to extract WHY notes.',
        values: '`llm` (stable), `jev` (experimental)',
        defaultValue: '`llm`',
      },
      {
        name: 'whyMaxPrs',
        description: 'Maximum pull requests considered for WHY notes.',
        values: 'Integer ≥ 0',
        defaultValue: '`30`',
      },
      {
        name: 'whyMaxCharsPerPr',
        description:
          'Maximum candidate characters considered per pull request.',
        values: 'Positive integer',
        defaultValue: '`800`',
      },
      {
        name: 'whyConfidence',
        description: 'Minimum confidence accepted for an extracted note.',
        values: '`low`, `medium`, `high`',
        defaultValue: '`medium`',
      },
      {
        name: 'whyLabel',
        description: 'Label rendered before WHY notes.',
        values: 'Non-empty string',
        defaultValue: '`Why`',
      },
    ],
  },
  {
    id: 'execution-errors',
    title: 'Execution modes and error handling',
    rows: [
      {
        name: 'check',
        description:
          'Compare generated content with the committed changelog; do not write or create a PR.',
        values: '`true`, `false`',
        defaultValue: '`false`',
      },
      {
        name: 'dryRun',
        description:
          'Print the updated changelog without writing or creating a PR.',
        values: '`true`, `false`',
        defaultValue: '`false`',
      },
      {
        name: 'dryRunJsonReport',
        description: 'Print dry-run provider diagnostics as JSON.',
        values: '`true`, `false`',
        defaultValue: '`false`',
      },
    ],
  },
];

const mappings = [
  ['--config', '— (selects config file)', 'config-path', 'config_path'],
  ['--repo-path', 'repoPath', '—', '—'],
  ['--changelog-path', 'changelogPath', 'changelog-path', 'changelog_path'],
  ['--base-branch', 'baseBranch', 'base-branch', 'base_branch'],
  ['--provider', 'provider', 'provider', 'provider'],
  ['--release-tag', 'releaseTag', 'release-tag', 'release_tag'],
  ['--release-name', 'releaseName', 'release-name', 'release_name'],
  ['--release-body', 'releaseBody', 'release-body', 'release_body'],
  ['--language', 'language', 'language', 'language'],
  ['--instructions', 'instructions', 'instructions', 'instructions'],
  [
    '--instructions-file',
    'instructionsFile',
    'instructions-file',
    'instructions_file',
  ],
  ['--output', 'output', 'output', 'output'],
  ['--audience', 'audience', 'audience', 'audience'],
  [
    '--exclude-bot-contributors',
    'excludeBotContributors',
    'exclude-bot-contributors',
    'exclude_bot_contributors',
  ],
  ['—', '—', 'npm-version', 'npm_version'],
  ['—', '—', 'minimum-package-age-days', 'minimum_package_age_days'],
  [
    '--heading-link-style',
    'headingLinkStyle',
    'heading-link-style',
    'heading_link_style',
  ],
  ['--full-changelog', 'fullChangelog', 'full-changelog', 'full_changelog'],
  ['--check', 'check', 'check', 'check'],
  ['--dry-run', 'dryRun', 'dry-run', 'dry_run'],
  [
    '--dry-run-json-report',
    'dryRunJsonReport',
    'dry-run-json-report',
    'dry_run_json_report',
  ],
  [
    '--fail-on-llm-error',
    'failOnLlmError',
    'fail-on-llm-error',
    'fail_on_llm_error',
  ],
  [
    '--require-provider',
    'requireProvider',
    'require-provider',
    'require_provider',
  ],
  ['--no-ai', 'noAi', 'no-ai', 'no_ai'],
  ['--why', 'why', 'why', 'why'],
  ['--why-engine', 'whyEngine', 'why-engine', 'why_engine'],
  ['--why-max-prs', 'whyMaxPrs', 'why-max-prs', 'why_max_prs'],
  [
    '--why-max-chars-per-pr',
    'whyMaxCharsPerPr',
    'why-max-chars-per-pr',
    'why_max_chars_per_pr',
  ],
  ['--why-confidence', 'whyConfidence', 'why-confidence', 'why_confidence'],
  ['--why-label', 'whyLabel', 'why-label', 'why_label'],
];

const environmentGroups = [
  {
    title: 'GitHub authentication',
    rows: [
      [
        'GITHUB_TOKEN',
        'Personal or workflow token. Required for pull-request output unless GitHub App credentials are used; optional for a public repository dry run.',
      ],
      [
        'CHANGELOG_BOT_APP_ID',
        'GitHub App ID. Use with CHANGELOG_BOT_APP_PRIVATE_KEY instead of a personal/workflow token.',
      ],
      [
        'CHANGELOG_BOT_APP_PRIVATE_KEY',
        'GitHub App private key. Required with the App ID when using App authentication.',
      ],
      [
        'CHANGELOG_BOT_APP_INSTALLATION_ID',
        'Optional App installation ID; detected from the repository if omitted.',
      ],
      [
        'CHANGELOG_BOT_API_BASE',
        'Optional GitHub Enterprise API base; takes precedence over GITHUB_API_BASE.',
      ],
      ['GITHUB_API_BASE', 'Fallback GitHub Enterprise API base.'],
    ],
  },
  {
    title: 'Repository identity',
    rows: [
      [
        'REPO_FULL_NAME',
        'Optional owner/repo override; takes precedence over GITHUB_REPOSITORY and the local origin remote.',
      ],
      [
        'GITHUB_REPOSITORY',
        'Optional owner/repo value, commonly provided by GitHub Actions.',
      ],
    ],
  },
  {
    title: 'AI provider credentials',
    rows: [
      ['OPENAI_API_KEY', 'Optional OpenAI credential.'],
      ['ANTHROPIC_API_KEY', 'Optional Anthropic credential.'],
      ['GEMINI_API_KEY', 'Optional Gemini credential.'],
      ['XAI_API_KEY', 'Optional xAI credential.'],
      [
        'TYPESAFE_API_KEY',
        'Required only for the experimental `jev` WHY engine.',
      ],
    ],
  },
  {
    title: 'Model configuration',
    rows: [
      [
        'OPENAI_MODEL',
        'Optional OpenAI model override; default `gpt-4o-mini`.',
      ],
      [
        'ANTHROPIC_MODEL',
        'Optional Anthropic model override; default `claude-3-5-sonnet-20240620`.',
      ],
      [
        'GEMINI_MODEL',
        'Optional Gemini model override; default `gemini-3.5-flash`.',
      ],
      ['XAI_MODEL', 'Optional xAI model override; default `grok-4.7`.'],
      ['TYPESAFE_MODEL', 'Optional Jev model override; default `jev-latest`.'],
    ],
  },
];

export default function ConfigurationPage() {
  return (
    <DocsShell currentPage='configuration'>
      <header className='config-page-header'>
        <h2>Configuration</h2>
        <p className='section-description'>
          Set changelog-bot options once, then use the same settings locally and
          in CI.
        </p>
      </header>

      <nav className='config-index' aria-label='Configuration sections'>
        <a href='#configuration-file'>Configuration file</a>
        <a href='#configuration-reference'>Option reference</a>
        <a href='#github-actions'>GitHub Actions</a>
        <a href='#environment-variables'>Environment variables</a>
      </nav>

      <section
        className='config-section'
        id='configuration-file'
        aria-labelledby='configuration-file-title'
      >
        <div className='section-heading'>
          <h2 id='configuration-file-title'>Configuration file</h2>
        </div>
        <p className='section-description'>
          By default, changelog-bot loads <code>changelog-bot.config.json</code>{' '}
          from the current working directory. Every key is optional; unknown
          keys and invalid values are errors.
        </p>
        <Card className='config-code-card'>
          <CardHeader className='code-card-header'>
            <CardTitle className='code-card-title'>
              changelog-bot.config.json
            </CardTitle>
          </CardHeader>
          <CardContent className='config-code-content'>
            <div className='code-tabs-frame flex w-full overflow-hidden border-t text-sm'>
              <CodeBlock
                code={configExample}
                language='json'
                className='config-code-block min-w-0 flex-1 border-0 rounded-none'
              />
              <div className='code-tabs-actions flex w-16 shrink-0 items-start justify-end p-2'>
                <CopyButton
                  text={configExample}
                  aria-label='Copy configuration example'
                />
              </div>
            </div>
          </CardContent>
        </Card>
        <p className='config-callout'>
          Set <code>--config path/to/config.json</code> to use a custom path.
          For editor validation and completions, keep the <code>$schema</code>{' '}
          property and use the schema published with{' '}
          <code>{DOCUMENTATION_VERSION}</code>.
        </p>
        <p className='config-callout'>
          <strong>Precedence:</strong> CLI flags override the config file, and
          built-in defaults apply to values left unset. In GitHub Actions,
          non-empty Action or reusable workflow inputs are passed as CLI flags
          and override matching file values.
        </p>
      </section>

      <section
        className='config-section'
        id='configuration-reference'
        aria-labelledby='configuration-reference-title'
      >
        <div className='section-heading'>
          <h2 id='configuration-reference-title'>Configuration reference</h2>
        </div>
        <p className='section-description'>
          The JSON keys below use camelCase. The CLI uses the matching
          kebab-case flag shown in the GitHub Actions table.
        </p>
        {optionGroups.map((group) => (
          <section
            className='config-section'
            id={group.id}
            aria-labelledby={`${group.id}-title`}
            key={group.id}
          >
            <div className='section-heading'>
              <h3 id={`${group.id}-title`}>{group.title}</h3>
            </div>
            <ReferenceTable rows={group.rows} />
          </section>
        ))}
        <p className='config-callout'>
          <strong>Compatibility:</strong> <code>--check</code> cannot be
          combined with either dry-run mode or a non-default output.{' '}
          <code>--dry-run</code> and <code>--dry-run-json-report</code> require
          the default <code>pull-request</code> output. <code>noAi</code> cannot
          be combined with <code>requireProvider</code>.
        </p>
        <p className='config-callout'>
          <strong>Experimental:</strong> <code>whyEngine: "jev"</code> uses the
          Jev WHY engine and requires <code>TYPESAFE_API_KEY</code>. WHY
          extraction itself remains opt-in with <code>why: true</code>.
        </p>
      </section>

      <section
        className='config-section'
        id='github-actions'
        aria-labelledby='github-actions-title'
      >
        <div className='section-heading'>
          <h2 id='github-actions-title'>GitHub Actions</h2>
        </div>
        <p className='section-description'>
          Composite Action input names use kebab-case. Reusable workflow inputs
          use snake_case. Both integrations pass configured inputs through to
          the CLI; the JSON key column shows the equivalent file option.
        </p>
        <div
          className='config-table-wrap'
          role='region'
          aria-label='GitHub Actions input mapping'
          tabIndex={0}
        >
          <table className='config-table config-mapping-table'>
            <thead>
              <tr>
                <th scope='col'>CLI flag</th>
                <th scope='col'>JSON key</th>
                <th scope='col'>Composite Action input</th>
                <th scope='col'>Reusable workflow input</th>
              </tr>
            </thead>
            <tbody>
              {mappings.map(([cli, json, action, workflow]) => (
                <tr key={`${cli}:${json}:${action}:${workflow}`}>
                  <td>
                    <code>{cli}</code>
                  </td>
                  <td>
                    {json === '— (selects config file)' ? (
                      json
                    ) : json === '—' ? (
                      json
                    ) : (
                      <code>{json}</code>
                    )}
                  </td>
                  <td>{action === '—' ? action : <code>{action}</code>}</td>
                  <td>
                    {workflow === '—' ? workflow : <code>{workflow}</code>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className='config-callout'>
          <code>--config</code> selects a JSON file; it is exposed as{' '}
          <code>config-path</code> / <code>config_path</code>. The reusable
          workflow maps <code>secrets.REPO_TOKEN</code> to the CLI&apos;s{' '}
          <code>GITHUB_TOKEN</code>. For stdout output, the composite Action
          exposes <code>release-notes</code>.
        </p>
        <p className='config-callout'>
          <code>npm-version</code> / <code>npm_version</code> and{' '}
          <code>minimum-package-age-days</code> /{' '}
          <code>minimum_package_age_days</code> configure Action package
          resolution only. The package version defaults to the Action ref&apos;s
          major line; the minimum package age defaults to <code>0</code> days.
        </p>
      </section>

      <section
        className='config-section'
        id='environment-variables'
        aria-labelledby='environment-variables-title'
      >
        <div className='section-heading'>
          <h2 id='environment-variables-title'>Environment variables</h2>
        </div>
        <p className='section-description'>
          Provider credentials are optional. GitHub authentication is needed for
          pull request creation; dry runs do not need write access, though
          private repository metadata can still require credentials.
        </p>
        {environmentGroups.map((group) => (
          <section className='config-section' key={group.title}>
            <div className='section-heading'>
              <h3>{group.title}</h3>
            </div>
            <div
              className='config-table-wrap'
              role='region'
              aria-label={group.title}
              tabIndex={0}
            >
              <table className='config-table config-env-table'>
                <thead>
                  <tr>
                    <th scope='col'>Variable</th>
                    <th scope='col'>Purpose</th>
                  </tr>
                </thead>
                <tbody>
                  {group.rows.map(([name, description]) => (
                    <tr key={name}>
                      <td>
                        <code>{name}</code>
                      </td>
                      <td>{description}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        ))}
        <p className='config-callout'>
          Never commit tokens, private keys, or provider credentials. Store them
          in your local secret manager or GitHub Actions secrets.
        </p>
      </section>
    </DocsShell>
  );
}
