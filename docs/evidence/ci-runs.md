# Evidence — GitHub Actions CI runs

Workflow: [`.github/workflows/playwright.yml`](../../.github/workflows/playwright.yml) (`Playwright QA`). Runner `ubuntu-latest`, Chromium, 2 workers, `CI=true` (one retry).

## Run log

| #   | Run                                                                                          | Date (UTC)       | Trigger                                | Commit                      | Verify job | Tests                        | Conclusion                            |
| --- | -------------------------------------------------------------------------------------------- | ---------------- | -------------------------------------- | --------------------------- | ---------- | ---------------------------- | ------------------------------------- |
| 1   | [47337679197](https://github.com/aiman-nasir04/qa-ai-level3/actions/runs/47337679197)        | 2026-12-04 12:48 | `workflow_dispatch`, no filter         | `0bc757b`                   | ✅         | 39 passed, 2 flaky, 0 failed | ✅ success                            |
| 2   | [47379764232](https://github.com/aiman-nasir04/qa-ai-level3/actions/runs/47379764232)        | 2026-12-04 16:46 | `pull_request` #1 (`feat/phase3-rca`)  | `40442f9` (merge `be4d6ab`) | ✅         | 40 passed, 1 flaky, 0 failed | ✅ success                            |
| 3   | [47381113442](https://github.com/aiman-nasir04/qa-ai-level3/actions/runs/47381113442)        | 2026-12-04 16:53 | `pull_request` #1 (`feat/phase3-rca`)  | `c913ec1` (merge `f160993`) | ✅         | 40 passed, 1 flaky, 0 failed | ✅ success                            |
| 5   | [47382542013](https://github.com/aiman-nasir04/qa-ai-level3/actions/runs/47382542013)        | 2026-12-04 17:02 | `pull_request` #1 (`feat/phase3-rca`)  | `5b174dc` (merge `aac786d`) | ✅         | 40 passed, 1 flaky, 0 failed | ✅ success                            |
| 6   | [47383350082](https://github.com/aiman-nasir04/qa-ai-level3/actions/runs/47383350082)        | 2026-12-04 17:06 | `pull_request` #1 (`feat/phase3-rca`)  | `b82fd85`                   | ✅         | 41 passed, 0 flaky, 0 failed | ✅ success                            |
| 7   | [47457280452](https://github.com/aiman-nasir04/qa-ai-level3/actions/runs/47457280452)        | 2026-12-05 00:50 | `schedule` (05:00 PKT)                 | `3163453`                   | ✅         | 41 passed, 0 flaky, 0 failed | ✅ success                            |
| 8   | [47588512157](https://github.com/aiman-nasir04/qa-ai-level3/actions/runs/47588512157)        | 2026-12-06 00:34 | `schedule` (05:00 PKT)                 | `3163453`                   | ✅         | 41 passed, 0 flaky, 0 failed | ✅ success                            |
| 9   | [47723314814](https://github.com/aiman-nasir04/qa-ai-level3/actions/runs/47723314814)        | 2026-12-07 00:34 | `schedule` (05:00 PKT)                 | `3163453`                   | ✅         | 41 passed, 0 flaky, 0 failed | ✅ success                            |
| 10  | [47807722544](https://github.com/aiman-nasir04/qa-ai-level3/actions/runs/47807722544)        | 2026-12-07 11:12 | `pull_request` #2 (FI-01 inject)       | `325172d`                   | ✅         | 33 passed, 3 flaky, 5 failed | ❌ failure (expected: injected fault) |
| 11  | [47807727747](https://github.com/aiman-nasir04/qa-ai-level3/actions/runs/47807727747)        | 2026-12-07 11:12 | `pull_request` #3 (FI-02 inject)       | `4a4aba6`                   | ✅         | 34 passed, 4 flaky, 3 failed | ❌ failure (expected: injected fault) |
| 12  | [47810484793](https://github.com/aiman-nasir04/qa-ai-level3/actions/runs/47810484793) att. 1 | 2026-12-07 11:28 | `pull_request` #4                      | `3282a82`                   | ✅         | 36 passed, 4 flaky, 1 failed | ❌ failure (site 503, AE-10)          |
| 12  | [47810484793](https://github.com/aiman-nasir04/qa-ai-level3/actions/runs/47810484793) att. 2 | 2026-12-07       | re-run failed jobs                     | `3282a82`                   | ✅         | 40 passed, 1 flaky, 0 failed | ✅ success                            |
| 13  | [47842243675](https://github.com/aiman-nasir04/qa-ai-level3/actions/runs/47842243675)        | 2026-12-07 14:28 | `pull_request` #2 (FI-01, after PR #4) | `2366e65`                   | ✅         | 34 passed, 2 flaky, 5 failed | ❌ failure (expected: injected fault) |
| 14  | [47842264452](https://github.com/aiman-nasir04/qa-ai-level3/actions/runs/47842264452)        | 2026-12-07 14:28 | `pull_request` #3 (FI-02, after PR #4) | `089de3d`                   | ✅         | 39 passed, 1 flaky, 1 failed | ❌ failure (expected: injected fault) |
| 15  | [47844414229](https://github.com/aiman-nasir04/qa-ai-level3/actions/runs/47844414229) att. 1 | 2026-12-07 14:39 | `pull_request` #2 (FI-01 repair)       | `21137d3`                   | ✅         | 34 passed, 6 flaky, 1 failed | ❌ failure (site 503, AE-14)          |
| 15  | [47844414229](https://github.com/aiman-nasir04/qa-ai-level3/actions/runs/47844414229) att. 2 | 2026-12-07       | re-run failed jobs                     | `21137d3`                   | ✅         | 40 passed, 1 flaky, 0 failed | ✅ success                            |
| 16  | [47844433644](https://github.com/aiman-nasir04/qa-ai-level3/actions/runs/47844433644) att. 1 | 2026-12-07 14:39 | `pull_request` #3 (FI-02 repair)       | `686ce66`                   | ✅         | 38 passed, 2 flaky, 1 failed | ❌ failure (site 503, AE-24)          |
| 16  | [47844433644](https://github.com/aiman-nasir04/qa-ai-level3/actions/runs/47844433644) att. 2 | 2026-12-07       | re-run failed jobs                     | `686ce66`                   | ✅         | 40 passed, 1 flaky, 0 failed | ✅ success                            |
| 17  | [47844475517](https://github.com/aiman-nasir04/qa-ai-level3/actions/runs/47844475517) att. 1 | 2026-12-07 14:39 | `pull_request` #5                      | `a8eba4d`                   | ✅         | 36 passed, 3 flaky, 2 failed | ❌ failure (site 503, AE-01, AE-02)   |
| 17  | [47844475517](https://github.com/aiman-nasir04/qa-ai-level3/actions/runs/47844475517) att. 2 | 2026-12-07       | re-run failed jobs                     | `a8eba4d`                   | ✅         | 39 passed, 1 flaky, 1 failed | ❌ failure (site 503, AE-16)          |
| 17  | [47844475517](https://github.com/aiman-nasir04/qa-ai-level3/actions/runs/47844475517) att. 3 | 2026-12-07       | re-run failed jobs                     | `a8eba4d`                   | ✅         | 41 passed, 0 flaky, 0 failed | ✅ success                            |
| 18  | [47870662979](https://github.com/aiman-nasir04/qa-ai-level3/actions/runs/47870662979)        | 2026-12-07 16:46 | `workflow_dispatch`, `@smoke`          | `644a269`                   | ✅         | 4 passed, 0 flaky, 0 failed  | ✅ success                            |
| 19  | [47870973073](https://github.com/aiman-nasir04/qa-ai-level3/actions/runs/47870973073)        | 2026-12-07 16:48 | `workflow_dispatch`, `@smoke`          | `644a269`                   | ✅         | 3 passed, 1 flaky, 0 failed  | ✅ success                            |
| 20  | [47871347350](https://github.com/aiman-nasir04/qa-ai-level3/actions/runs/47871347350)        | 2026-12-07 16:50 | `workflow_dispatch`, `@smoke`          | `644a269`                   | ✅         | 4 passed, 0 flaky, 0 failed  | ✅ success                            |

"Tests" counts attempt 1 of each test: "flaky" means failed once and passed on the CI retry. A re-run ("att. 2/3") re-executes the whole Playwright job on the same commit. Every failed or flaky test from run 2 on has an RCA record in the run's `test-results` artifact. Apart from the injected FI-01 / FI-02 tests, every one is `ENVIRONMENT_OR_NETWORK` with site HTTP 5xx evidence (assumption A22). Fault-injection details: [FI-01](../fault-injections/FI-01.md), [FI-02](../fault-injections/FI-02.md).

## Three-run stability gate (assignment section 2)

| Evidence                                                                                                | Runs       | Result                                                                                                                                                                                  |
| ------------------------------------------------------------------------------------------------------- | ---------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Smoke subset (`@smoke`: API-01, AE-02, AE-06, AE-07), three consecutive manual runs on `main` `644a269` | 18, 19, 20 | 3 of 3 runs green. 1 flaky attempt (run 19, AE-02: `503 GET /`, RCA `ENVIRONMENT_OR_NETWORK` 0.75 with `gemini-3.5-flash-lite` agreeing), passed on retry. **No unexplained failures.** |
| Full suite (41 tests), three consecutive nightly scheduled runs on `main`                               | 7, 8, 9    | 123 of 123 tests passed on the first attempt, 0 retries, suite 39–50 s                                                                                                                  |

The nightly runs (05:00 PKT) had no site 503s, while daytime PR runs had them. This supports assumption A22: the failures follow the public site's load, not the code.

## Run 1 — flaky test analysis

Both tests failed on attempt 1 and passed on retry. Both first attempts ran at the same time (about 12:49:40 UTC) and hit the site's overload response.

| Test                                 | Attempt 1 error                                                   | Evidence (from the `test-results-47337679197-1` artifact)                                 | Classification           |
| ------------------------------------ | ----------------------------------------------------------------- | ----------------------------------------------------------------------------------------- | ------------------------ |
| AE-02 valid login and logout         | `toHaveURL(/\/login$/)` timed out; URL stayed on `/logout`        | `trace.zip` network log: `GET /logout` → **HTTP 503**                                     | `ENVIRONMENT_OR_NETWORK` |
| AE-03 N-01 unknown email is rejected | `locator.fill` timed out waiting for `getByTestId('login-email')` | `error-context.md` page snapshot: heading "This website is under heavy load (queue full)" | `ENVIRONMENT_OR_NETWORK` |

This matches assumption A22 (the site serves intermittent HTTP 503 "heavy load" pages). No product or test-script defect was found, and no test code was changed.

## Run 2 — first run with the RCA stage

First CI run of `tools/rca` (PR #1), with the AI layer set to Gemini (`RCA_AI_PROVIDER=gemini`).

| Test                               | Attempt 1 error                                                              | RCA output (`reports/rca/` in the `test-results-47379764232-1` artifact)                                                          |
| ---------------------------------- | ---------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| AE-01 register, persist and delete | `[AE-01][P0] account information step is shown` (`tests/ui/auth.spec.ts:24`) | `ENVIRONMENT_OR_NETWORK`, confidence 0.75. Evidence: trace network `POST /signup` → **HTTP 503**; retry passed on the same commit |

**AI layer:** `fallback`. The audit log records `gemini:gemini-3.8-flash`, `HTTP 503` on both attempts (17.2 s), deterministic record kept. The provider was overloaded; the guardrail worked as designed and the job result was not affected. Follow-up: the client now makes 3 attempts with backoff (3 s, 8 s, or `Retry-After` up to 20 s), keeps the provider's error text in the audit log, and stops AI calls after a 240 s wall-time budget.

## Run 3 — retry with backoff

| Test                                  | Attempt 1 error                                                                              | RCA output (`reports/rca/` in the `test-results-47381113442-1` artifact)                                                                                                                |
| ------------------------------------- | -------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| AE-17 invoice downloads after payment | `TimeoutError: locator.fill: Timeout 15000ms exceeded` (`src/pages/ProductDetailPage.ts:64`) | `ENVIRONMENT_OR_NETWORK`, confidence 0.75. Evidence: trace network `GET /product_details/1` → **HTTP 503**; page snapshot "This website is under heavy load (queue full)"; retry passed |

**AI layer:** `fallback` again. The audit log records 3 attempts over 36.0 s, all `HTTP 503` with the provider message "This model is currently experiencing high demand. Spikes in demand are usually temporary." Retrying the same model did not help, because the overload lasted longer than the backoff. Follow-up: when a model is still overloaded after its retries, the client now moves to a fallback model (`gemini-3.6-flash`, then `gemini-3.5-flash-lite`, both on the free tier), unless the 240 s AI wall-time budget has passed. The model that produced the verdict is recorded in `generated_by` and in the audit log.

Run 4 (`5fb5bc5`) was superseded by a force-push that only fixed the commit message; it is not part of the evidence.

## Run 5 — model fallback, first AI verdict in CI

| Test                                         | Attempt 1 error                                                                                   | RCA output (`reports/rca/` in the `test-results-47382542013-1` artifact)                                                                                                                                      |
| -------------------------------------------- | ------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| AE-06 catalogue details match the API record | `TimeoutError: locator.innerText: Timeout 15000ms exceeded` (`src/pages/ProductDetailPage.ts:53`) | `ENVIRONMENT_OR_NETWORK`, confidence 0.75, `generated_by: ai:gemini:gemini-3.6-flash`. Evidence: trace network `GET /product_details/1` → **HTTP 503**; page snapshot "heavy load (queue full)"; retry passed |

**AI layer:** `enabled`. The audit log has a `model_call` entry for `gemini:gemini-3.6-flash` (1,348 tokens in, 344 out, 17.1 s): "AI ENVIRONMENT_OR_NETWORK vs rules ENVIRONMENT_OR_NETWORK". The verdict came from the first fallback model, so the primary `gemini-3.8-flash` failed with a transient error first. The AI agreed with the rules and reported 0.95 confidence, but the record keeps the rubric score of 0.75, as the policy requires: the model cannot raise confidence. Its notes are shown as "AI notes (unverified)" for the human reviewer.
