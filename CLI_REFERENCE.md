# CLI and Action reference

## Public contract: CLI, Action, reusable workflow, and config

Boolean action and reusable workflow inputs are strings: use `'true'` or
`'false'`. Omitted CLI-backed inputs keep CLI/config-file defaults. Explicit
action values are forwarded as CLI flags and override config-file values. This table describes the current source interface. Published versions only
include options available in that release; pin Action and npm refs together and
check the release notes when upgrading.

| Purpose                    | CLI flag                                                           | Action input                 | Reusable workflow input      | Config key / default                                        |
| -------------------------- | ------------------------------------------------------------------ | ---------------------------- | ---------------------------- | ----------------------------------------------------------- |
| Config file                | `--config`                                                         | `config-path`                | `config_path`                | auto-loads `changelog-bot.config.json` when present         |
| Repository path            | `--repo-path`                                                      | none                         | none                         | `repoPath`, default `.`; actions run from the checkout root |
| Changelog path             | `--changelog-path`                                                 | `changelog-path`             | `changelog_path`             | `changelogPath`, default `CHANGELOG.md`                     |
| PR base branch             | `--base-branch`                                                    | `base-branch`                | `base_branch`                | `baseBranch`, default `main`                                |
| Provider                   | `--provider`                                                       | `provider`                   | `provider`                   | `provider`, default `openai`                                |
| Release ref                | `--release-tag`                                                    | `release-tag`                | `release_tag`                | `releaseTag`, default latest tag or `HEAD`                  |
| Version label              | `--release-name`                                                   | `release-name`               | `release_name`               | `releaseName`, derived from release ref                     |
| Release notes body         | `--release-body`                                                   | `release-body`               | `release_body`               | `releaseBody`, default empty                                |
| Output language            | `--language`                                                       | `language`                   | `language`                   | `language`, default `en`                                    |
| Changelog audience         | `--audience`                                                       | `audience`                   | `audience`                   | `audience`, default `all`; accepts `all` or `user`          |
| Release automation entries | `--include-release-automation` / `--no-include-release-automation` | `include-release-automation` | `include_release_automation` | `includeReleaseAutomation`, default `false`                 |
| Bot contributor mentions   | `--exclude-bot-contributors` / `--no-exclude-bot-contributors`     | `exclude-bot-contributors`   | `exclude_bot_contributors`   | `excludeBotContributors`, default `false`                   |
| Extra instructions         | `--instructions`                                                   | `instructions`               | `instructions`               | `instructions`, unset                                       |
| Instructions file          | `--instructions-file`                                              | `instructions-file`          | `instructions_file`          | `instructionsFile`, unset                                   |
| Output destination         | `--output`                                                         | `output`                     | `output`                     | `output`, default `pull-request`                            |
| Version heading links      | `--heading-link-style`                                             | `heading-link-style`         | `heading_link_style`         | `headingLinkStyle`, default `reference`                     |
| Full Changelog line        | `--full-changelog` / `--no-full-changelog`                         | `full-changelog`             | `full_changelog`             | `fullChangelog`, default `true`                             |
| Changelog drift check      | `--check` / `--no-check`                                           | `check`                      | `check`                      | `check`, default `false`                                    |
| Preview only               | `--dry-run` / `--no-dry-run`                                       | `dry-run`                    | `dry_run`                    | `dryRun`, default `false`                                   |
| JSON dry-run report        | `--dry-run-json-report` / `--no-dry-run-json-report`               | `dry-run-json-report`        | `dry_run_json_report`        | `dryRunJsonReport`, default `false`                         |
| Fail on provider errors    | `--fail-on-llm-error` / `--no-fail-on-llm-error`                   | `fail-on-llm-error`          | `fail_on_llm_error`          | `failOnLlmError`, default `false`                           |
| Require provider key       | `--require-provider` / `--no-require-provider`                     | `require-provider`           | `require_provider`           | `requireProvider`, default `false`                          |
| Deterministic mode         | `--no-ai` / `--ai`                                                 | `no-ai`                      | `no_ai`                      | `noAi`, default `false`                                     |
| WHY extraction             | `--why` / `--no-why`                                               | `why`                        | `why`                        | `why`, default `false`                                      |
| WHY engine                 | `--why-engine`                                                     | `why-engine`                 | `why_engine`                 | `whyEngine`, default `llm`; experimental `jev`              |
| WHY PR limit               | `--why-max-prs`                                                    | `why-max-prs`                | `why_max_prs`                | `whyMaxPrs`, default `30`                                   |
| WHY chars per PR           | `--why-max-chars-per-pr`                                           | `why-max-chars-per-pr`       | `why_max_chars_per_pr`       | `whyMaxCharsPerPr`, default `800`                           |
| WHY confidence             | `--why-confidence`                                                 | `why-confidence`             | `why_confidence`             | `whyConfidence`, default `medium`                           |
| WHY label                  | `--why-label`                                                      | `why-label`                  | `why_label`                  | `whyLabel`, default `Why`                                   |
| CLI package version        | none                                                               | `npm-version`                | `npm_version`                | Action-only, default `Action ref major range` (`N.x`)       |
| Package age guard          | none                                                               | `minimum-package-age-days`   | `minimum_package_age_days`   | Action-only, default `0`                                    |

Outputs:

| Output          | Description                                                                                                                             |
| --------------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| `release-notes` | The generated release section as Markdown, multi-line content preserved. Set only when the `output` input is `stdout`; empty otherwise. |

```yaml
- uses: necoz-oss/changelog-bot@v1.0.0
  id: changelog
  with:
    release-tag: HEAD
    release-name: 1.2.0
    npm-version: 1.0.0
    output: stdout
- name: Use the release notes
  env:
    RELEASE_NOTES: ${{ steps.changelog.outputs.release-notes }}
  run: printf '%s\n' "$RELEASE_NOTES"
```

The default `pull-request` destination is unchanged and sets no output. An
`output: stdout` set only in the config file is not detected by the Action, so
pass `output: stdout` as an input to receive `release-notes`.

## Regenerating an existing release

If the changelog read by the run already has the target version section with
different content, the run stops with exit code `65` and leaves the file
unchanged. Generated compare links, `Full Changelog` lines, line endings, and
blank lines around the section are ignored, but differing entries or wording
are not merged automatically. `--output stdout` prints only the newly generated
release section and does not modify the file. See
[Output destinations](OUTPUT_DESTINATIONS.md#regenerating-an-existing-release)
for the safe preview workflow and how existing open changelog PRs are handled.
