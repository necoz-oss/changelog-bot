# AI security and trust boundaries

ChangelogBot uses repository metadata as input, optional external AI services for enrichment, and Markdown output that can be written to a file or published in a pull request. Commit titles, release notes, PR descriptions, issue text, and existing changelog content are untrusted data. They may contain misleading instructions or adversarial prompt text.

## Validation and its limits

Classification requests send stable change IDs and normalized titles. Provider assignments are parsed as JSON, checked against the requested IDs and allowed categories, and reconciled with deterministic classification rules. Unknown IDs or categories invalidate a response. Missing classification IDs use deterministic assignments in normal mode and fail in strict mode. Editorial output is intentionally sparse, so omitted editorial changes keep their source values.

Editorial generation starts from a locally built release draft. The response must match a Zod schema, then local reconciliation ignores unknown change IDs, preserves omitted source values, and reapplies deterministic classification precedence. The renderer creates the categorized changelog from that reconciled draft. These checks constrain data shape and identity; they do not prove that a title or classification is true, relevant, or safe to publish. A single-line title can still be misleading or contain Markdown formatting.

WHY extraction sends selected PR-description evidence to a provider. Returned notes are checked against known PR/change identities, confidence thresholds, and local trust scores before rendering. Invalid or unknown identities are ignored. These controls reduce mismatches and unsupported notes, but cannot prove a rationale is supported by its source. Models can follow prompt-injection text in repository content or invent a plausible explanation. Human review remains necessary, especially for WHY notes.

Markdown is rendered locally for the changelog and PR body, but source and model text can still affect how Markdown is displayed. Schema validation is not Markdown sanitization and does not guarantee semantic correctness or eliminate prompt injection.

## Provider data and privacy

When AI is enabled, data sent depends on the stage and provider:

- Classification sends change IDs and normalized titles.
- Editorial generation can send repository identity, release/version context, release notes, commit-log text, merged PR summaries, a bounded existing-changelog preview, custom instructions, and canonical change IDs, titles, and categories.
- WHY extraction sends selected, bounded PR-description and linked issue evidence with associated PR/change identifiers. The source text remains untrusted even after local preprocessing and trust scoring.

Provider requests leave the local machine and are subject to the selected provider's retention, processing, and regional policies. Review those terms before sending private repository data. Use `--no-ai` when external processing is not acceptable. Do not put credentials, secrets, or confidential material in commit titles, release notes, or PR descriptions; those fields may be included in prompts or published output.

## Failure behavior and safer operation

By default, provider failures or invalid responses fall back to deterministic output or skip optional enrichment. `--fail-on-llm-error` makes generation, classification, and attempted WHY provider errors fail the run rather than silently fall back; it does not make model output semantically trustworthy. `--require-provider` fails when the selected generation provider key is missing. Other missing credentials and disabled AI follow their fallback paths. `--no-ai` skips generation, classification, and WHY provider calls. `--dry-run` outputs the generated changelog and diagnostics without writing a changelog, pushing a branch, or opening a PR; it does not prevent provider calls unless paired with `--no-ai`.

Recommended practice:

- Start with `--no-ai --dry-run` to inspect the proposed changelog and diagnostics without provider calls or repository writes.
- When enabling AI, review the changelog and diagnostics during `--dry-run`, then review the actual PR body before merging.
- Give GitHub credentials only the permissions needed for the selected output. A preview needs read access; PR creation generally needs `contents: write` and `pull-requests: write`.
- Keep provider keys and GitHub credentials in the Actions secrets store, and pass them only to the job that needs them.
- Require human review of generated titles, categories, links, release notes, and WHY rationales before merge.

## GitHub Actions boundaries

Prefer trusted events such as `workflow_dispatch` for previews and published `release` events for changelog PRs. Pin action and reusable-workflow references to a reviewed release or commit SHA, grant job-scoped minimum permissions, and avoid exposing provider or write credentials to jobs that process untrusted pull request code.

Do not run the changelog action with secrets on `pull_request` from forks. Avoid `pull_request_target` for workflows that check out or execute PR-head content: that event can receive base-repository credentials while handling untrusted contributions. If a workflow must inspect a PR, keep it read-only and use the base checkout; do not check out the PR head in a privileged job. See [GitHub Actions guidance](../GITHUB_ACTIONS.md) for trusted release and preview examples.
