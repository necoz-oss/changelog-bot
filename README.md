<h1 align="center">
  <img src="https://raw.githubusercontent.com/necoz-oss/changelog-bot/main/public/ChangelogBot_logo02.png" alt="changelog-bot" width="360" />
</h1>

<p align="center">
  <img src="https://raw.githubusercontent.com/necoz-oss/changelog-bot/main/public/ChangelogBot_image.png" width="600px" align="center" alt="" />
</p>

Releases should feel exciting, not tedious.

`@nyaomaru/changelog-bot` turns Git history, pull requests, and release notes into a readable changelog entry. Preview it locally, write a file, or let a GitHub Action open a pull request. Optional AI can help with prose; deterministic generation works without an AI key.

The project is in the `v0.x` series, so interfaces and behavior may change before `v1.0.0`. Pin an exact version in production workflows. The npm package remains `@nyaomaru/changelog-bot`; GitHub Actions must use `necoz-oss/changelog-bot` because Actions does not follow repository redirects.

## Quick start

Requires Node.js `^22.23.4`, `^24.22.1`, or `^26.12.1`. Node.js 24.22.1 or later in the 24.x line is recommended.

Preview the current checkout without AI or repository write access:

```sh
pnpm dlx @nyaomaru/changelog-bot \
  --release-tag HEAD \
  --release-name 0.14.2-preview \
  --no-ai \
  --dry-run
```

The command prints the proposed `CHANGELOG.md`. Use `--output file` to write locally, or the default `--output pull-request` to open a PR. PR creation needs GitHub authentication and `contents: write` plus `pull-requests: write` permissions.

## What it does

- Builds release entries from Git history, PR titles, and GitHub release notes, with compare links and duplicate-version checks.
- Supports `all` and `user` audiences, configurable output destinations, and optional OpenAI, Anthropic, Gemini, or xAI generation.
- Runs as a CLI, composite GitHub Action, or reusable workflow. See [GitHub Actions](https://github.com/necoz-oss/changelog-bot/blob/main/GITHUB_ACTIONS.md).
- Can add optional WHY notes from PR and issue evidence. WHY is best-effort and probabilistic: unsupported or unclear reasons should be omitted, but generated notes can still be wrong. Review them before publishing. The experimental Jev engine is documented in [WHY.md](https://github.com/necoz-oss/changelog-bot/blob/main/WHY.md).

A release entry looks like this:

```md
## [v0.14.1](https://github.com/necoz-oss/changelog-bot/compare/v0.14.0...v0.14.1)

### Changed

- Classify eligible product changes from changed file paths when commit titles are unclear. ([#481](https://github.com/necoz-oss/changelog-bot/pull/481))
```

## GitHub Actions preview

This manual workflow prints a preview and does not change the repository. `fetch-depth: 0` makes tags and release history available.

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

To create a PR, use the [release workflow example](https://github.com/necoz-oss/changelog-bot/blob/main/GITHUB_ACTIONS.md#create-a-changelog-pull-request). Removing `dry-run` alone is not enough: PR creation also needs GitHub authentication and the write permissions shown there. Add a provider key only when you want AI generation.

## Reference

- [CLI flags and public input contract](https://github.com/necoz-oss/changelog-bot/blob/main/CLI_REFERENCE.md)
- [Configuration, environment variables, and exit codes](https://github.com/necoz-oss/changelog-bot/blob/main/CONFIGURATION.md)
- [Output destinations](https://github.com/necoz-oss/changelog-bot/blob/main/OUTPUT_DESTINATIONS.md)
- [WHY notes and their limitations](https://github.com/necoz-oss/changelog-bot/blob/main/WHY.md)
- [AI security boundaries and prompt-injection limitations](https://github.com/necoz-oss/changelog-bot/blob/main/docs/AI_SECURITY.md)
- [Contributing](https://github.com/necoz-oss/changelog-bot/blob/main/CONTRIBUTING.md) · [Development](https://github.com/necoz-oss/changelog-bot/blob/main/DEVELOPER.md)

## License

MIT. See the [license](https://github.com/necoz-oss/changelog-bot/blob/main/LICENSE).
