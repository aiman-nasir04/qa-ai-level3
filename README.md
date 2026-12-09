# qa-ai-level3 — Playwright + Agentic RCA for AutomationExercise

AI Level-3 QA capstone. This repo contains a risk-based Playwright (TypeScript) test suite for <https://automationexercise.com>, covering the UI, the API and an integration check. It also includes an agentic root-cause-analysis (RCA) pipeline, with a human reviewer in the loop.

> [![Playwright QA](https://github.com/aiman-nasir04/qa-ai-level3/actions/workflows/playwright.yml/badge.svg)](https://github.com/aiman-nasir04/qa-ai-level3/actions/workflows/playwright.yml)

> Repository owner: [aiman-nasir04](https://github.com/aiman-nasir04). CI run links: [CI evidence](docs/evidence/ci-runs.md).

## Status

| Phase | Scope                                                                                       | State                                                                                                       |
| ----- | ------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| 1     | Discovery audit, framework, smoke tests, strategy/risk/traceability, skill and agent drafts | Done                                                                                                        |
| 2     | 24 scenarios (41 tests), API suite, integration test, GitHub Actions workflow               | Done; first CI run green ([run 1](https://github.com/aiman-nasir04/qa-ai-level3/actions/runs/47337679197))  |
| 3     | RCA tooling, fault injection, stability evidence, scorecard, defense                        | RCA tool, 2 fault injections with repairs, CI stability, scorecard done; human sign-off and defense pending |

## Prerequisites

- Node.js ≥ 22 (developed on Node 24)
- Git

## Setup

```powershell
npm ci
npx playwright install chromium
Copy-Item .env.example .env   # optional; defaults work for local runs
```

**npm registry:** the project `.npmrc` points at the public registry (`https://registry.npmjs.org/`), so installs work off the corporate VPN.

**Browser fallback:** if the Playwright Chromium download is blocked, set `PW_CHANNEL=msedge` to use the locally installed Microsoft Edge.

## Commands

| Command                                             | Purpose                                         |
| --------------------------------------------------- | ----------------------------------------------- |
| `npm test`                                          | Run all projects (api, ui, integration)         |
| `npm run test:smoke`                                | Tests tagged `@smoke`                           |
| `npm run test:p0`                                   | Tests tagged `@P0`                              |
| `npm run test:ui` / `test:api` / `test:integration` | A single project                                |
| `npm run report`                                    | Open the last HTML report                       |
| `npm run verify`                                    | Type check, lint and format check (the CI gate) |
| `npm run audit:site`                                | Read-only discovery audit of the live site      |
| `npm run rca`                                       | Collect failure evidence and classify it (RCA)  |
| `npm run test:rca`                                  | Unit tests for the RCA tool                     |
| `npm run rca:schema`                                | Regenerate `docs/rca-schema.json`               |
| `npm run rca:prompt -- [dir] [AE-xx]`               | Show the exact AI prompt for each RCA record    |

Filter by tag with `npx playwright test --grep "@AE-07"`.

## Environment variables

| Variable                                                                                             | Default                          | Purpose                                                                                                                                                                                                                                                                                                                                                                                             |
| ---------------------------------------------------------------------------------------------------- | -------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `BASE_URL`                                                                                           | `https://automationexercise.com` | Target site                                                                                                                                                                                                                                                                                                                                                                                         |
| `PW_WORKERS`                                                                                         | `2`                              | Parallel workers (kept low out of respect for the public site)                                                                                                                                                                                                                                                                                                                                      |
| `PW_CHANNEL`                                                                                         | —                                | Optional browser channel, for example `msedge`                                                                                                                                                                                                                                                                                                                                                      |
| `BLOCK_ADS`                                                                                          | `true`                           | Block third-party ad and consent hosts                                                                                                                                                                                                                                                                                                                                                              |
| `QA_RUN_ID`                                                                                          | CI run ID or a timestamp         | Prefix for unique test data                                                                                                                                                                                                                                                                                                                                                                         |
| `AI_API_KEY` (secret), `RCA_AI_PROVIDER`, `RCA_AI_MODEL`, `ANTHROPIC_WORKSPACE_ID`, `AZURE_OPENAI_*` | —                                | AI RCA. Provider `claude` (default, `claude-sonnet-5-5`), `gemini` (`gemini-3.8-flash`) or `azure`. `RCA_AI_MODEL` takes a comma-separated list: the primary model, then fallbacks used if it is overloaded. Without a key, the deterministic rules are used. On the Gemini free tier, Google may use prompts to improve its products; RCA sends only sanitized evidence from this public demo site |

See [.env.example](.env.example). Never commit `.env`.

## Root-cause analysis (RCA)

After every CI test run, `npm run rca` reads `reports/results.json` and the failure artifacts (trace, `error-context.md` snapshot, `git diff`), and writes one record per failed or flaky test to `reports/rca/`: `rca-report.json` (validated against [docs/rca-schema.json](docs/rca-schema.json)), `rca-report.md` (also shown in the job summary) and `audit-log.jsonl`. Each record is a hypothesis with cited evidence, ranked alternatives and a confidence score, and always needs human approval. RCA never changes the job result.

Run it locally after a test run with `npm run rca`. Set `RCA_AI=off` to force the deterministic rules even when the AI variables are set. Point it at another report with `RCA_RESULTS=<path>`. The rules and rubric are in [skills/rca.md](skills/rca.md).

The audit log stores only a SHA-256 hash of each AI prompt. `npm run rca:prompt -- <reports/rca folder> [AE-xx]` rebuilds the prompts from `bundle.json` and checks them against those hashes, so you can see exactly what the model was sent, for example from a downloaded CI artifact.

## Structure

```
config/        environment settings and shared run ID
src/api/       typed client for the 14 published APIs, Zod schemas, assertion helper
src/pages/     page objects and components
src/fixtures/  test/expect with ad blocking, user factory, guaranteed account cleanup
src/data/      deterministic test-data factory
tests/ui|api|integration/
tools/audit/   discovery script;  tools/rca/  RCA pipeline (Phase 3)
.github/       workflows/playwright.yml: PR, manual and nightly runs, artefact upload
skills/        test-design, playwright, rca, review skill contracts
agents/        orchestrator: agents, tool allowlist, budgets, stop conditions
docs/          strategy, risk matrix, assumptions, traceability, evidence
```

## Tags

`@smoke @P0 @P1 @P2 @AE-xx @API-xx @negative` plus one area tag: `@auth @catalog @cart @checkout @ancillary @api @integration`; `@journey` marks the AE-15 end-to-end flow.

## Test data and cleanup

All accounts use generated `@example.test` addresses. Each account is tracked **before** it is created and deleted through API 12 in teardown, even when a test fails. The outcome is recorded as a `cleanup` annotation. Transient errors (such as the site's HTTP 503 heavy-load page) are retried up to 3 times, and any account still not removed is annotated `LEAKED`. Only the documented dummy test card is used.

## Known limitations

- The public site is shared and unauthenticated. Its data and ads can change without notice (see [docs/risk-matrix.md](docs/risk-matrix.md)).
- The APIs return HTTP 200 for most outcomes; the real result is the body's `responseCode` (see [docs/assumptions-log.md](docs/assumptions-log.md)).
- Every page logs "Mixed Content" console errors. These are treated as known noise.
- The site intermittently returns HTTP 5xx, including a "heavy load (queue full)" page, mostly in daytime (0 in 3 nightly runs). CI keeps one retry. By decision (assumption A22, [AI evidence](docs/ai-evidence/README.md) row 14), the tests add no 503 recovery, so the flaky rate stays honest. Remaining failures are classified `ENVIRONMENT_OR_NETWORK` with the 5xx as evidence, and the job is re-run on the same commit. Rates are in the [quality scorecard](docs/quality-scorecard.md).
- AI RCA runs on the Gemini free tier, so it is subject to provider overloads (fallback models, 240 s budget; records without an AI verdict keep the deterministic result). The AI wording sometimes has fewer alternatives than the rules, and for site 503s it suggests checking backend logs, which the QA team cannot do (row 17). See [AI evidence, limitations](docs/ai-evidence/README.md).

## Documentation

- [Architecture](docs/architecture.md)
- [Test strategy](docs/test-strategy.md)
- [Risk matrix](docs/risk-matrix.md)
- [Assumptions log](docs/assumptions-log.md)
- [Traceability](docs/traceability.md)
- [Site audit](docs/discovery/site-audit-report.md)
- [Phase 1 smoke stability evidence](docs/evidence/phase1-smoke-stability.md)
- [Phase 2 full-suite evidence](docs/evidence/phase2-local-run.md)
- [CI run evidence and three-run stability gate](docs/evidence/ci-runs.md)
- Fault injections: [FI-01 script fault](docs/fault-injections/FI-01.md), [FI-02 network fault](docs/fault-injections/FI-02.md), [FI-03 flaky timing (stretch)](docs/fault-injections/FI-03.md)
- [RCA package](docs/rca-package/README.md)
- [AI evidence: prompts, model choice, cost, decision log](docs/ai-evidence/README.md)
- [Quality scorecard](docs/quality-scorecard.md)
