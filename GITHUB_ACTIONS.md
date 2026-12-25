# GitHub Actions

Use the `necoz-oss` owner in `uses:`. GitHub Actions does not follow redirects for Actions or reusable workflows, even though web and Git URLs for the old `nyaomaru` owner redirect. The npm package is still `@nyaomaru/changelog-bot`.

Pin a released version for repeatable workflows. For an Action ref that is a branch or commit SHA, set `npm-version` explicitly; the Action derives its npm major from a versioned `@vN` ref. The examples below use v0.14.1.

## Preview

```yaml
name: Preview changelog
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
          dry-run: 'true'
```

A dry run prints the proposed changelog and does not write a file, push a branch, or open a PR. It needs no GitHub write permissions. Private repositories and authenticated API lookups may still need a token.

## Create a changelog pull request

Use a release event and grant the job `contents: write` and `pull-requests: write`. `issues: write` is optional and only needed to apply labels. The default destination is `pull-request`.

```yaml
name: Update changelog
on:
  release:
    types: [published]
permissions:
  contents: write
  pull-requests: write
jobs:
  changelog:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
        with:
          fetch-depth: 0
      - uses: necoz-oss/changelog-bot@v0.14.1
        with:
          release-tag: ${{ github.event.release.tag_name }}
          release-name: ${{ github.event.release.tag_name }}
          npm-version: 0.14.1
        env:
          GITHUB_TOKEN: ${{ secrets.GITHUB_TOKEN }}
          # OPENAI_API_KEY: ${{ secrets.OPENAI_API_KEY }}
```

The `GITHUB_TOKEN` needs permission to push the changelog branch and create the PR. Use a PAT or GitHub App when you need a branded bot identity or different permission scope. See [configuration](CONFIGURATION.md) for App variables.

## Reusable workflow and outputs

Call the v0 reusable workflow from a release workflow. The explicit `REPO_TOKEN` mapping gives it the caller's `GITHUB_TOKEN` for pushing the changelog branch and opening a PR.

```yaml
name: Changelog
on:
  release:
    types: [published]
jobs:
  changelog:
    uses: necoz-oss/changelog-bot/.github/workflows/changelog.yaml@v0.14.1
    permissions:
      contents: write
      pull-requests: write
    with:
      release_tag: ${{ github.event.release.tag_name }}
      release_name: ${{ github.event.release.tag_name }}
      npm_version: 0.14.1
    secrets:
      REPO_TOKEN: ${{ secrets.GITHUB_TOKEN }}
```

`GITHUB_TOKEN` takes precedence over GitHub App credentials. When using an App, pass `CHANGELOG_BOT_APP_ID` and `CHANGELOG_BOT_APP_PRIVATE_KEY` (and optionally `CHANGELOG_BOT_APP_INSTALLATION_ID`) as secrets and omit `REPO_TOKEN`, so the App credentials are used.

The Action exposes the `release-notes` output when `output: stdout` is selected. `pull-request` is the default output destination; `file` writes `CHANGELOG.md` in the runner workspace.

See the complete input and output mapping in [CLI and Action reference](CLI_REFERENCE.md).
