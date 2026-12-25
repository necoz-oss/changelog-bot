# Configuration

CLI flags override values in `changelog-bot.config.json`; unknown keys and invalid values are errors. Set `--config` to load a different file. See [CLI and Action reference](CLI_REFERENCE.md) for all flags and defaults.

## Environment variables

| Variable                                                                         | Purpose                                                                                                 |
| -------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------- |
| `GITHUB_TOKEN`                                                                   | GitHub API and PR authentication. Needed for PR creation; not required for a public-repository dry run. |
| `CHANGELOG_BOT_APP_ID`, `CHANGELOG_BOT_APP_PRIVATE_KEY`                          | GitHub App authentication for PR creation.                                                              |
| `CHANGELOG_BOT_APP_INSTALLATION_ID`                                              | Optional App installation ID; detected from the repository when unset.                                  |
| `CHANGELOG_BOT_API_BASE`                                                         | Optional GitHub Enterprise API base.                                                                    |
| `REPO_FULL_NAME`                                                                 | Optional `owner/repo` identity override.                                                                |
| `GITHUB_REPOSITORY`                                                              | Fallback repository identity, set by GitHub Actions.                                                    |
| `GITHUB_API_BASE`                                                                | Fallback for `CHANGELOG_BOT_API_BASE`.                                                                  |
| `OPENAI_API_KEY`, `ANTHROPIC_API_KEY`, `GEMINI_API_KEY`, `XAI_API_KEY`           | Optional provider credentials.                                                                          |
| `TYPESAFE_API_KEY`                                                               | Required only for the experimental `--why-engine jev` engine.                                           |
| `OPENAI_MODEL`, `ANTHROPIC_MODEL`, `GEMINI_MODEL`, `XAI_MODEL`, `TYPESAFE_MODEL` | Optional model overrides.                                                                               |

## Repository identity

Compare links and PR creation need an `owner/repo`. The CLI uses the first set value in this order:

1. `REPO_FULL_NAME`
2. `GITHUB_REPOSITORY`
3. The `origin` remote of `--repo-path` (default `.`)

The remote is read from local Git configuration; the CLI does not fetch or print credentials from the remote URL. In a fork, `origin` identifies the fork. Set `REPO_FULL_NAME` to target a different repository. Accepted remotes use GitHub HTTPS, SSH, or SCP-style URLs; GitHub Enterprise hosts must match the configured API host.

GitHub authentication still comes from `GITHUB_TOKEN` or the GitHub App variables. A repository URL does not provide API credentials.

## Fallback behavior

Without a provider key, generation uses GitHub Release Notes when available or deterministic heuristic output. Provider failures also fall back by default. `--require-provider` fails when a key is missing; `--fail-on-llm-error` fails on provider errors. `--no-ai` intentionally skips provider calls, including WHY extraction.

WHY extraction is optional and disabled by default. It can be omitted when evidence is unclear or unavailable. See [WHY notes and limitations](WHY.md).

## Exit codes

| Code | Meaning                                                                                   |
| ---- | ----------------------------------------------------------------------------------------- |
| `0`  | Success, completed preview, or `--check` found no drift.                                  |
| `1`  | Unexpected error.                                                                         |
| `64` | Usage/configuration error, missing repository identity, or missing GitHub authentication. |
| `65` | Repository/data error, changelog drift, or regeneration conflict.                         |
| `66` | Provider failure in strict mode.                                                          |
| `67` | Provider output failed schema validation after retry.                                     |

Errors are printed to stderr. `--dry-run` previews without GitHub write authentication.
