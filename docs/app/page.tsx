import { DocsShell } from '@/components/docs-shell';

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
    <DocsShell
      cliExample={cliExample}
      actionExample={actionExample}
      releaseExample={releaseExample}
    />
  );
}
