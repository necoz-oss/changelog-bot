# DEVELOPER.md

Welcome! This is the developer guide for changelog-bot. It keeps things practical and aligned with how the repo works today. Have fun building! ✨

## Quick Start

- Requirements: Node 22.23.4+, 24.22.1+, or 26.12.1+; pnpm 11
- Recommended: use mise to pin tools and run tasks

```sh
# Clone and install
mise install              # installs Node 24.22.1
mise dev_install          # installs dependencies

# Build and try the CLI
mise build                # compile TS → dist/
mise start                # run compiled JS
```

Using mise tasks:

- Build: `mise build`
- Test: `mise test`
- QA: `mise qa` (lint + test + build + check:dist)

## Project Map

- src/ TypeScript sources (ESM, strict)
  - cli.ts CLI entry wrapper (shebang + process wiring)
  - index.ts CLI implementation (Yargs) reused by the wrapper
  - lib/ git + changelog + PR + GitHub API helpers
  - providers/ LLM providers (OpenAI, Anthropic, Gemini, xAI), experimental TypeSafe Jev WHY extractor, and prompt helpers
  - utils/ helpers (classification, release parsing, PR mapping, HTTP, etc.)
  - schema/ Zod schemas for CLI/env/provider outputs
  - constants/ provider, prompt limits, git, changelog, time, etc.
- tests/ Jest tests (Node, ts-jest ESM preset)
- dist/ Compiled JS — do not edit

Alias: `@/…` → `src/` (see tsconfig.json and jest.config.cjs `moduleNameMapper`).

## Everyday Commands

- `pnpm build` compile TypeScript (`tsc` + `tsc-alias`)
- `pnpm dev` run the CLI from TS (`ts-node-esm`)
- `pnpm start` run compiled CLI (`node dist/cli.js`)
- `pnpm test` run Jest tests (`tests/**/*.test.ts`)
- `pnpm test:coverage` run the tests with coverage and check the floors (what CI runs, see Coverage below)
- `pnpm eval:why` run WHY extraction evaluation
- `pnpm eval:real-repo` run real-repository changelog evaluation baseline

Handy dry-run example:

```sh
node dist/cli.js \
  --release-tag HEAD \
  --release-name 0.1.0 \
  --provider openai \
  --dry-run
```

`--provider` accepts `openai`, `anthropic`, `gemini`, or `xai` and defaults to `openai`. Provider keys are optional: without the selected key or with `--no-ai`, the same command uses deterministic fallback output.

## LLM Integration

- Providers: `src/providers/openai.ts`, `src/providers/anthropic.ts`, `src/providers/gemini.ts`, `src/providers/xai.ts`
  - All return the same output shape; `LLMOutputSchema` normalizes defaults.
  - OpenAI uses the Responses API, Anthropic uses the Messages API, Gemini uses the generateContent REST API, and xAI uses the OpenAI-compatible Chat Completions API.
  - JSON extraction is robust to extra prose via `utils/json-extract.ts#extractJsonObject`.
- Classification (`src/utils/classify.ts`)
  - Uses selected provider to map PR titles → categories.
  - On missing API key or error, falls back to `{ Chore: titles }` deterministically.
- Provider HTTP (`src/utils/http.ts#postProviderJson`)
  - Every provider call goes through `postProviderJson`: a 60s deadline per attempt that covers the body, and one retry for transient failures. `parseOrRetryLLMOutput` runs both generation attempts inside `withProviderDeadline`, so all their requests share one 130s budget. See [Fallback behavior](CONFIGURATION.md#fallback-behavior) for the policy.
  - GitHub calls use `postJson`/`getJson`, which have no deadline or retry. Keep it that way so authentication semantics stay intact.
- Fallback behavior (no AI)
  - Provider credentials are optional. Without the selected provider key or with `--no-ai`, the CLI builds a section from git logs (or GitHub Release Notes if provided) and continues.
  - `--require-provider` fails when the selected provider key is missing; `--fail-on-llm-error` fails on provider API or schema errors instead of falling back.
  - PR body is annotated with: “Generated without LLM. Reason: …”.
- TypeSafe Jev (experimental, opt-in WHY extraction)
  - `src/providers/jev-why.ts` backs `--why --why-engine jev`. Jev is not a `--provider` value and does not generate the changelog itself.
  - Set `TYPESAFE_API_KEY` (`TYPESAFE_MODEL` optional, default `jev-latest`). Missing credentials skip WHY extraction with a diagnostic reason, and `--no-ai` disables this path. See [WHY.md](WHY.md) for the Jev engine details and limitations.

Env vars (see `.env.example`, `src/schema/env.ts`, and [CONFIGURATION.md](CONFIGURATION.md#environment-variables) for the full list):

- Provider keys (all optional): `OPENAI_API_KEY`, `ANTHROPIC_API_KEY`, `GEMINI_API_KEY`, `XAI_API_KEY`. Without the selected key or with `--no-ai`, the CLI uses deterministic fallback output.
- Optional model overrides: `OPENAI_MODEL`, `ANTHROPIC_MODEL`, `GEMINI_MODEL`, `XAI_MODEL`.
- `TYPESAFE_API_KEY` optional; required only with `--why --why-engine jev` (experimental). `TYPESAFE_MODEL` optional.
- GitHub auth for PR creation (not needed for `--dry-run`): `GITHUB_TOKEN`, or GitHub App credentials `CHANGELOG_BOT_APP_ID` and `CHANGELOG_BOT_APP_PRIVATE_KEY` (`CHANGELOG_BOT_APP_INSTALLATION_ID` optional, auto-detected). When both `GITHUB_TOKEN` and App credentials are present, `GITHUB_TOKEN` takes precedence.
- GitHub metadata lookups may still need authentication depending on the repository: private repositories need credentials, and a token makes WHY extraction more reliable because anonymous GitHub API quotas are limited. See [Create a changelog pull request](GITHUB_ACTIONS.md#create-a-changelog-pull-request), [Reusable workflow and outputs](GITHUB_ACTIONS.md#reusable-workflow-and-outputs), and [CONFIGURATION.md](CONFIGURATION.md#environment-variables) for setup details.
- `CHANGELOG_BOT_API_BASE` optional GHES REST API base (for example `https://ghe.example.com/api/v3`); `GITHUB_API_BASE` is the fallback.
- `REPO_FULL_NAME` optional, assists link resolution; when it and `GITHUB_REPOSITORY` are unset, the CLI reads the `origin` remote.

Use placeholder credentials only; never commit real keys or tokens.

## Coding Style

- TypeScript ESM, `strict: true`; prefer pure functions in `utils/`
- Names: files kebab-case; types/classes PascalCase; functions/vars lowerCamelCase
- Indentation: 2 spaces; keep existing style
- Comments: add JSDoc to public exports; add short WHY comments for non-obvious logic
- Imports: prefer `@/…` alias over deep relative paths
- Do not edit `dist/` manually

See AGENTS.md for additional conventions used by this repo.

## TypeScript and test toolchain

Both TypeScript packages stay, along with Jest, because the tools that load the compiler API still reject TypeScript 7. These notes record that split. Pull-request CI checks that lint, the build, and the dist alias check still pass, so a later upgrade is not blocked by a snapshot of versions or script text.

- `@typescript/native` (`npm:typescript@^7`) provides the `tsc` binary (`tsc` 7.0.2). `pnpm build` runs that compiler, then `tsc-alias`, because emitted `@/` aliases are not valid Node imports. `scripts/check-dist-alias.mjs` rejects a `dist/` tree that still contains them. `prepack` builds, and `prepublishOnly` builds and runs `check:dist`.
- `typescript` (`npm:@typescript/typescript6@^6`) is the JavaScript Compiler API (6.0.2). That package exposes `tsc6` rather than `tsc`, so the TypeScript 7 binary stays on `PATH`. `ts-jest@29` peers on `typescript >=4.3 <7`. `typescript-eslint@8` peers on `typescript >=4.8.4 <6.1.0`. `pnpm dev` runs `ts-node-esm`, which loads the same API. `eslint` loads `eslint.config.ts` through `jiti`.
- `pnpm generate:schema` builds, then runs `scripts/generate-config-schema.mjs`.
- `docs/` is a separate app and pins its own TypeScript.

Jest stays on the ESM `ts-jest` preset in `jest.config.cjs`, including the coverage floors and the `@/` mapper. `tests/dependency-security.test.ts` checks the patched `deepmerge` copy inside Jest's tree. A move to Vitest or `node:test` would replace that preset, the floors, and that security test.

`node --experimental-strip-types src/cli.ts` exits 1. Node looks for `src/index.js` and does not rewrite `.js` specifiers or `@/` aliases, so dev and test keep a TypeScript loader.

Measured on 2027-01-01 with Node 24.24.0 and pnpm 11.22.0, using a warm pnpm store:

- `pnpm install --frozen-lockfile`: 2.6s
- `pnpm build`: 1.35s
- `pnpm lint`: 3.85s
- `pnpm test`: Jest reported 26.9s (`--runInBand`, 123 suites)
- `pnpm run check:dist`: 0.83s

Drop the TypeScript 6 package when `ts-jest` and `typescript-eslint` accept TypeScript 7. Replace Jest when the coverage floors and `tests/dependency-security.test.ts` pass on the new runner.

Pull requests run `mise run lint`, `mise run build`, and `pnpm run check:dist` in `.github/workflows/build.yaml`. Coverage stays in `.github/workflows/test.yaml`. Publish repeats lint, test, build, and `check:dist` in `.github/workflows/npm-publish.yaml`.

## Tests

- Runner: Jest (`jest.config.cjs` uses `ts-jest` ESM preset)
- Location: `tests/**/*.test.ts`
- Alias mapping: `@/…` → `src/` is configured in `moduleNameMapper`
- Run: `pnpm test` (or `mise run test`)

Tips:

- Cover normal paths and edge/error cases
- Keep helpers small and unit-testable

### Coverage

Run `pnpm test:coverage` (or `mise run test_coverage`). The Test workflow runs it in place of `pnpm test`, so a PR still runs the suite once.

The floors are the `coverageThreshold` entries in `jest.config.cjs`. Jest checks `./src/utils/` against the files in that directory and leaves those files out of `global`, so the two entries never share a file:

| Entry          | Files                      | Statements | Branches   | Functions  | Lines      |
| -------------- | -------------------------- | ---------- | ---------- | ---------- | ---------- |
| `./src/utils/` | files under `src/utils/`   | 93 (94.74) | 88 (89.60) | 97 (98.51) | 95 (96.29) |
| `global`       | every other file in `src/` | 92 (93.30) | 82 (83.22) | 94 (95.57) | 93 (94.19) |

Each cell is the floor, then the coverage this config measured at `be41031` (Node 24, 104 suites, 1344 tests). Each floor is that value minus one point, rounded down to a whole percent. The `All files` row in Jest's output (94.13 / 87.07 / 97.19 / 95.38) counts both groups together, so it is not what `global` is checked against.

- `roots` lists `src` as well as `tests`. Without it, a source file that no test imports is left out of the report instead of counting as 0%.
- If a change raises coverage far enough that the same rule gives a higher floor, raise it in that PR. Don't lower a floor to get a change through; if a drop is expected (code removed along with its tests, for example), say why in the PR.
- A missed floor fails the run with exit code 1 and a line such as `Jest: Coverage for branches (87.82%) does not meet "./src/utils/" threshold (88%)`. The table above it lists every file under 100%, and `coverage/lcov-report/index.html` shows the uncovered lines.
- The floors are for the whole suite. `pnpm test:coverage <path>` reports them as missed, so use `pnpm test <path>` for a focused run.
- The floors catch a drop of one to two points in a group, not every lost test: a test file whose code other tests also reach can go without tripping them.
- Coverage shows which code ran, not whether a generated changelog is right. It adds to checks like the WHY evaluation below rather than replacing them.
- `src/evaluation/run-*-evaluation.ts` CLI runners are excluded from `collectCoverageFrom`; pure scoring modules in `src/evaluation/` remain gated. Runners are exercised by `pnpm eval:why` / `pnpm eval:real-repo`.
- Cost: about 8 to 9 s for `pnpm test` and 9 to 13 s for `pnpm test:coverage` on the machine that measured the floors.

## Real-repository changelog evaluation

Issue #406 tracks evidence-based changelog correctness against pinned public repository history. This is separate from unit/coverage gates and from the WHY corpus.

- Fixtures and methodology: `evaluations/real-repo/`
- Runner: `pnpm eval:real-repo` (or `mise run eval_real_repo`)
- Useful flags: `--case <id>`, `--skip-clone`, `--no-persist`, `--determinism-runs <n>`, `--output-dir <path>`
- Reports (gitignored): `evaluations/reports/real-repo-eval-*.{json,md}`
- Checked-in baseline snapshot: `evaluations/real-repo/BASELINE.md`

The runner measures missing changes, duplicates, source links, version rendering, audience filtering, Markdown structure, and semantic classification separately. Zero-tolerance gate failures exit non-zero; semantic classification accuracy is reported without requiring 100%.

## WHY Extraction Evaluation

The evaluation suite benchmarks the experimental Jev selection engine against a selected baseline LLM provider on labeled PR descriptions (defaulting to the 50-case benchmark in `tests/fixtures/why-corpus.json`).

### Running Evaluations

`pnpm eval:why` runs Jev alongside one selected baseline provider (`openai`, `anthropic`, or `gemini`, defaulting to OpenAI).

Useful options:

- **Repeated runs**: `pnpm eval:why --runs 3` (or `WHY_EVALUATION_RUNS=3`) measures latency percentiles (`min`, `mean`, `p95`, `max`) and checks consistency across repeated runs.
- **Select baseline provider**: set `WHY_EVALUATION_PROVIDER=anthropic` or `WHY_EVALUATION_PROVIDER=gemini` (defaults to `openai`).
- **Threshold sweep**: `pnpm eval:why --sweep` (or `WHY_EVALUATION_SWEEP=true`) evaluates Jev across fine-grained confidence thresholds (`0.40` through `0.90` in `0.05` increments) to inspect Precision and Recall curves.
- **Custom output directory**: `--output-dir <path>` (or `WHY_EVALUATION_OUTPUT_DIR=<path>`, defaults to `evaluations/reports`).
- **Skip file persistence**: `--no-persist` (or `WHY_EVALUATION_NO_PERSIST=true`) prints benchmark results to stdout without saving report files to disk.
- **Custom corpus**: point `WHY_EVALUATION_CORPUS_PATH` to an alternative labeled dataset.

### Evaluation Artifacts

Unless `--no-persist` is specified, runs save reproducible benchmark artifacts under `evaluations/reports/`:

- Structured report: `evaluations/reports/eval-<timestamp>-<shortSha>.json`
- Human-readable summary: `evaluations/reports/eval-<timestamp>-<shortSha>.md`

The `evaluations/reports/` directory is ignored by git to keep transient run logs out of source control.

### On-Demand CI Workflow

GitHub Actions includes an on-demand workflow (`.github/workflows/why-eval.yaml`) triggered via `workflow_dispatch`. The GitHub Actions UI exposes:

- `runs`: number of repeated evaluation runs per engine (defaults to `3`).
- `provider`: baseline provider to evaluate against Jev (`openai`, `anthropic`, or `gemini`).

Evaluation artifacts are uploaded as workflow run artifacts named `why-evaluation-reports`. (Note: threshold sweeps via `--sweep` are currently available through the CLI runner).

## Contributing Flow

1. Implement in `src/**` with small, focused changes
2. Add/adjust tests under `tests/**` as needed
3. `pnpm build` and `pnpm test:coverage` must pass (CI checks the coverage floors)
4. Follow Conventional Commits (`feat:`, `fix:`, `refactor:`, `docs:`, `test:`, `chore:`)
5. For PRs, include a brief rationale and, if relevant, a dry-run snippet showing `CHANGELOG.md` changes

## Release Notes Generation Tips

- Use `--dry-run` to verify the generated section before writing/PR
- Provide `--release-body` (or tag release notes) to guide the section
- Without provider keys or with `--no-ai`, expect deterministic fallback output and a PR note explaining why

Happy hacking! 🛠✨
