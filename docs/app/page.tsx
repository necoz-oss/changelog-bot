import { DocsShell } from '@/components/docs-shell';
import { CodeTabs } from '@/components/code/code-tabs';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

const cliExample = `pnpm dlx @nyaomaru/changelog-bot@0.14.1 \\
  --release-tag HEAD \\
  --release-name 0.14.2-preview \\
  --no-ai \\
  --dry-run`;

const actionExample = `name: Preview changelog
on:
  workflow_dispatch:
permissions:
  contents: read
jobs:
  preview:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
        with:
          fetch-depth: 0
      - uses: necoz-oss/changelog-bot@v0.14.1
        with:
          release-tag: HEAD
          release-name: 0.14.2-preview
          npm-version: 0.14.1
          no-ai: 'true'
          dry-run: 'true'`;

const releaseExample = `## [v0.14.1](https://github.com/necoz-oss/changelog-bot/compare/v0.14.0...v0.14.1)

### Fixed

- ensure safe major-version resolution across tags, actions, and CLI by @nyaomaru in [#497](https://github.com/necoz-oss/changelog-bot/pull/497)
  - Why: Make changelog-bot's v1 release automation safe and consistent with the public compatibility contract.

### Chore

- bump the minor-and-patch group with 6 updates by @dependabot[bot] in [#485](https://github.com/necoz-oss/changelog-bot/pull/485)`;

export default function HomePage() {
  return (
    <DocsShell currentPage='home'>
      <section className='hero' aria-labelledby='hero-title'>
        <img
          className='hero-logo'
          src='/ChangelogBot_logo01.svg'
          alt='changelog-bot'
        />
        <p className='hero-title' id='hero-title'>
          Releases should feel exciting, not tedious.
        </p>
        <p className='hero-description'>
          Turn Git history, pull requests, and release notes into a readable
          changelog. Preview locally or automate it with GitHub Actions.
        </p>
      </section>

      <section
        className='content-section quick-start'
        aria-labelledby='quick-start-title'
      >
        <div className='section-heading'>
          <h2 id='quick-start-title'>Quick Start</h2>
        </div>
        <p className='section-description'>
          Preview a changelog with the current published release. This runs
          without AI and does not write to your repository.
        </p>
        <CodeTabs
          items={[
            {
              value: 'CLI',
              code: cliExample,
              language: 'bash',
              codeClassName: 'cli',
              copy: { ariaLabel: 'Copy CLI example' },
            },
            {
              value: 'GitHub Action',
              code: actionExample,
              language: 'yaml',
              copy: { ariaLabel: 'Copy GitHub Action example' },
            },
          ]}
          defaultValue='CLI'
          className='quick-start-tabs overflow-hidden'
          ariaLabel='Quick Start example'
        />
      </section>

      <section
        className='content-section example-section'
        aria-labelledby='example-title'
      >
        <div className='section-heading'>
          <h2 id='example-title'>Example Output</h2>
        </div>
        <p className='section-description'>
          A real release excerpt showing change classification and a WHY note
          extracted from release evidence.
        </p>
        <Card className='output-card overflow-hidden'>
          <CardHeader className='gap-2 border-b py-3'>
            <CardTitle className='flex items-center gap-2 text-xs font-mono'>
              <span className='file-icon' aria-hidden='true'>
                ◫
              </span>
              CHANGELOG.md
            </CardTitle>
          </CardHeader>
          <CardContent className='p-0'>
            <pre className='markdown-block'>
              <code>{releaseExample}</code>
            </pre>
          </CardContent>
        </Card>
      </section>
    </DocsShell>
  );
}
