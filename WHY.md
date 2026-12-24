# WHY notes

WHY notes add a short user-facing reason to eligible changelog entries. They are disabled by default; enable them with `--why` or the Action's `why: 'true'` input. Extraction reads PR and linked issue evidence and may require GitHub API access. Provider credentials are required for LLM extraction.

WHY is best-effort enrichment. The model is asked to use explicit, relevant evidence and omit unclear reasons. Local trust, confidence, and length checks reject some candidates, but they cannot prove that a paraphrase is supported. Incorrect or overgeneralized notes remain possible, so review them before publishing. When evidence is missing, ambiguous, unrelated, or rejected by validation, the note is omitted.

WHY is only considered for `Added`, `Changed`, `Fixed`, and `Breaking` entries. Bot-authored and dependency-update PRs are filtered heuristically. `--no-ai` skips WHY extraction. Provider errors omit WHY by default; `--fail-on-llm-error` makes them fail the run.

The default `llm` engine uses the selected provider. `--why-engine jev` is experimental and requires `TYPESAFE_API_KEY`; its integration and confidence thresholds may change. It is not a general-purpose provider option.
