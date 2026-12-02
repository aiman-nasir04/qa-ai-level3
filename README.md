# qa-ai-level3 — Playwright + Agentic RCA for AutomationExercise

AI Level-3 QA capstone. This repo contains a risk-based Playwright (TypeScript) test suite for <https://automationexercise.com>, covering the UI, the API and an integration check. It also includes an agentic root-cause-analysis (RCA) pipeline, with a human reviewer in the loop.

> Repository owner: `<github-owner>` (to be confirmed). CI badge and run links will be added after the first push.

## Status

| Phase | Scope                                                                                       | State   |
| ----- | ------------------------------------------------------------------------------------------- | ------- |
| 1     | Discovery audit, framework, smoke tests, strategy/risk/traceability, skill and agent drafts | Done    |
| 2     | 24 scenarios, API suite, integration test, GitHub Actions CI                                | Planned |
| 3     | RCA tooling, fault injection, stability evidence, scorecard, defense                        | Planned |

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

Filter by tag with `npx playwright test --grep "@AE-07"`.

## Environment variables

| Variable                                                                                     | Default                          | Purpose                                                          |
| -------------------------------------------------------------------------------------------- | -------------------------------- | ---------------------------------------------------------------- |
| `BASE_URL`                                                                                   | `https://automationexercise.com` | Target site                                                      |
| `PW_WORKERS`                                                                                 | `2`                              | Parallel workers (kept low out of respect for the public site)   |
| `PW_CHANNEL`                                                                                 | —                                | Optional browser channel, for example `msedge`                   |
| `BLOCK_ADS`                                                                                  | `true`                           | Block third-party ad and consent hosts                           |
| `QA_RUN_ID`                                                                                  | CI run ID or a timestamp         | Prefix for unique test data                                      |
| `AI_API_KEY`, `AZURE_OPENAI_ENDPOINT`, `AZURE_OPENAI_DEPLOYMENT`, `AZURE_OPENAI_API_VERSION` | —                                | Phase 3 AI RCA; without them, the deterministic fallback is used |

See [.env.example](.env.example). Never commit `.env`.

## Structure

```
config/        environment settings and shared run ID
src/api/       typed client for the 14 published APIs, Zod schemas, assertion helper
src/pages/     page objects and components
src/fixtures/  test/expect with ad blocking, user factory, guaranteed account cleanup
src/data/      deterministic test-data factory
tests/ui|api|integration/
tools/audit/   discovery script;  tools/rca/  RCA pipeline (Phase 3)
skills/        test-design, playwright, rca, review skill contracts
agents/        orchestrator: agents, tool allowlist, budgets, stop conditions
docs/          strategy, risk matrix, assumptions, traceability, evidence
```

## Tags

`@smoke @P0 @P1 @P2 @AE-xx @API-xx @negative` plus one area tag: `@auth @catalog @cart @checkout @ancillary @api`.

## Test data and cleanup

All accounts use generated `@example.test` addresses. Each account is tracked **before** it is created and deleted through API 12 in teardown, even when a test fails. The outcome is recorded as a `cleanup` annotation. Only the documented dummy test card is used.

## Known limitations

- The public site is shared and unauthenticated. Its data and ads can change without notice (see [docs/risk-matrix.md](docs/risk-matrix.md)).
- The APIs return HTTP 200 for most outcomes; the real result is the body's `responseCode` (see [docs/assumptions-log.md](docs/assumptions-log.md)).
- Every page logs "Mixed Content" console errors. These are treated as known noise.

## Documentation

- [Test strategy](docs/test-strategy.md)
- [Risk matrix](docs/risk-matrix.md)
- [Assumptions log](docs/assumptions-log.md)
- [Traceability](docs/traceability.md)
- [Site audit](docs/discovery/site-audit-report.md)
- [Phase 1 smoke stability evidence](docs/evidence/phase1-smoke-stability.md)
