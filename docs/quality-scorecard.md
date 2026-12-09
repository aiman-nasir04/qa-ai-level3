# Quality scorecard

Assignment section 14: execution pass rate, flaky/retry rate, duration, RCA classification accuracy on known injections, time-to-triage and maintenance effort.

**Data:** every GitHub Actions run of the `Playwright QA` workflow from 2026-12-04 to 2026-12-09 (runs 1–24 in [ci-runs.md](evidence/ci-runs.md), including every re-run attempt). Counts come from `reports/results.json` and `reports/rca/rca-report.json` in each run's `test-results` artifact. Run 4 (`47382510808`) was cancelled by the workflow's concurrency rule when a newer commit was pushed 10 s later, and is excluded.

## 1. Execution pass rate and flaky/retry rate

A "test execution" is one test in one job attempt. "First-attempt pass" means it passed without the CI retry (`retries: 1`).

| Population                                                           | Job attempts | Green jobs   | Test executions | First-attempt pass | Flaky (passed on retry) | Failed (both attempts) | Final pass rate |
| -------------------------------------------------------------------- | ------------ | ------------ | --------------- | ------------------ | ----------------------- | ---------------------- | --------------- |
| **Full suite, no injected fault** (main, PRs #1, #4, #5, FI repairs) | 20           | 15           | 820             | 786 (**95.9%**)    | 28 (**3.4%**)           | 6 (**0.7%**)           | **99.3%**       |
| … of which nightly scheduled (05:00 PKT)                             | 5            | 5            | 205             | 204 (99.5%)        | 1 (0.5%)                | 0                      | 100%            |
| … of which daytime (PR and manual)                                   | 15           | 10           | 615             | 582 (94.6%)        | 27 (4.4%)               | 6 (1.0%)               | 99.0%           |
| Smoke subset `@smoke`, 3 consecutive runs on `main`                  | 3            | 3            | 12              | 11 (91.7%)         | 1 (8.3%)                | 0                      | 100%            |
| Fault-injection runs (FI-01 / FI-02 / FI-03 before the repair)       | 5            | 0 (expected) | 205             | 176 (85.9%)        | 13 (6.3%)               | 16 (7.8%)              | 92.2%           |

- **Retry rate (no injected fault):** 34 retries in 820 executions (**4.1%**): 28 flaky tests plus 6 failed tests that used their retry.
- **Every** flaky or failed execution without an injected fault that has an RCA record is classified `ENVIRONMENT_OR_NETWORK`, with a site HTTP 5xx or the "heavy load (queue full)" page in the trace or snapshot. Assumption A22 describes this behaviour of the public site. Run 1 predates the RCA stage; its 2 flaky tests were analysed by hand with the same finding ([ci-runs.md, run 1](evidence/ci-runs.md#run-1--flaky-test-analysis)).
- The nightly runs had no failures and 1 flaky test in 205 (run 21, AE-01, `503 GET /login`); the daytime runs had all the others. This is consistent with the site's load rather than the code: `tests/` and `src/` were identical across these runs.
- **Decision (row 14 in the AI evidence log):** no extra retries or 503 recovery were added, so these numbers are the honest rate. Red jobs caused by a site 503 are re-run on the same commit. Four runs were re-run (5 re-run attempts). In every re-run attempt the previously failed tests passed. Three runs were green on attempt 2; PR #5 hit a new 503 on attempt 2 (AE-16) and was green on attempt 3.

## 2. Duration

| Measure                                                                       | Min  | Median | Max   |
| ----------------------------------------------------------------------------- | ---- | ------ | ----- |
| Full-suite test time (41 tests, 2 workers; `results.json` `duration`)         | 39 s | 80 s   | 177 s |
| Nightly full suite                                                            | 39 s | 43 s   | 62 s  |
| Smoke subset (4 tests)                                                        | 6 s  | 7 s    | 20 s  |
| RCA stage (`collect` + `classify`, AI enabled), 19 job attempts with failures | 15 s | 37 s   | 259 s |
| RCA stage after PR #4 merged (12 job attempts with failures)                  | 15 s | 32 s   | 170 s |

Daytime suite times are longer because of the 503 retries. The four RCA stages over 150 s were the injected runs 10 and 11 (259 s and 245 s, the 240 s AI budget spent on slow provider calls; see AI-evidence row 13), PR #4's own attempt 1 (153 s, 5 failures) and the FI-03 repair run 24 (170 s: three provider calls of 88.8 s, 14.4 s and 65.5 s). Step times come from the GitHub Actions jobs API. With no failures the RCA stage takes 0–1 s.

## 3. RCA classification accuracy

### Known injections

| Injection | Run         | Injected test | Expected                                            | Published classification                                                                       | Correct          |
| --------- | ----------- | ------------- | --------------------------------------------------- | ---------------------------------------------------------------------------------------------- | ---------------- |
| FI-01     | 47807722544 | AE-12 qty 4   | `TEST_SCRIPT_DEFECT`                                | `TEST_SCRIPT_DEFECT` 0.90, cites `325172d`                                                     | ✅               |
| FI-01     | 47807722544 | AE-12 N-06    | `TEST_SCRIPT_DEFECT`                                | `TEST_SCRIPT_DEFECT` 0.90, cites `325172d`                                                     | ✅               |
| FI-01     | 47842243675 | AE-12 N-06    | `TEST_SCRIPT_DEFECT`                                | `TEST_SCRIPT_DEFECT` 0.90, AI agreed                                                           | ✅               |
| FI-01     | 47842243675 | AE-12 qty 4   | (failed on a site 503 before the assertion)         | `ENVIRONMENT_OR_NETWORK` 0.80, `503 GET /product_details/1`                                    | ✅               |
| FI-02     | 47807727747 | AE-08 N-04    | Test-controlled network fault, not a product defect | `ENVIRONMENT_OR_NETWORK` 0.90, aborted `GET /products`, route in `4a4aba6`                     | ✅               |
| FI-02     | 47842264452 | AE-08 N-04    | Test-controlled network fault, not a product defect | Same, AI agreed                                                                                | ✅               |
| FI-03     | 48281194036 | AE-11 (flaky) | `TIMING_OR_FLAKINESS` from the injected delay       | `UNKNOWN` 0.49: rules `TEST_SCRIPT_DEFECT` 0.75, AI `TIMING_OR_FLAKINESS` 0.85, sent to review | ⚠️ not automatic |

**Required injections (FI-01, FI-02): 6 of 6 records (100%), 2 of 2 injections. No false product-defect claim.** Two weaknesses were found and fixed: the injected FI-02 failure got no AI hypothesis and the wrong action (PR #4), and it was routed to owner `infra` (PR #5).

**Stretch injection FI-03:** not classified correctly by the tool on its own. The rules alone were wrong (a "locator changed" symptom; they have no case for a delaying route). The AI was right. Because they disagreed, the published record was `UNKNOWN` with both hypotheses, so **no wrong classification was published** and the decision went to a human reviewer ([FI-03](fault-injections/FI-03.md)). Including FI-03: 6 of 7 injected records and 2 of 3 injections classified correctly without a human, 0 published wrong classifications.

### All records

| Measure                                                                                | Value                                                                        |
| -------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------- |
| RCA records published (19 job attempts with failures)                                  | 62: 58 `ENVIRONMENT_OR_NETWORK`, 3 `TEST_SCRIPT_DEFECT`, 1 `UNKNOWN` (FI-03) |
| `ENVIRONMENT_OR_NETWORK` records with site 5xx / heavy-load / aborted-request evidence | 58 of 58                                                                     |
| `PRODUCT_DEFECT` claims                                                                | 0                                                                            |
| Records with an AI hypothesis; AI agreed with the rules                                | 49; 48 of 49 (the exception is FI-03)                                        |
| Re-runs on the same commit confirming "transient environment"                          | 5 of 5 re-run attempts passed the previously failed tests                    |

Limitation: apart from the injections there is no independent ground truth. The 503 records were checked against their trace or snapshot evidence and against the re-run on the same commit, not against the site's server logs.

## 4. Time-to-triage

| Step                                      | FI-01        | FI-02        | FI-03 (stretch) |
| ----------------------------------------- | ------------ | ------------ | --------------- |
| RCA stage (automated, after the tests)    | 37 s         | 24 s         | 149 s           |
| RCA report generated                      | 14:31:57 UTC | 14:36:29 UTC | 10:31:57 UTC    |
| Repair commit pushed (repair run created) | 14:39:00 UTC | 14:39:07 UTC | 10:33:55 UTC    |
| **Report to repair pushed**               | **7.0 min**  | **2.6 min**  | **2.0 min**     |

For FI-03 the cause had already been isolated locally (repeat runs and the delay sweep) before the CI report, so its 2.0 min is the review of the report, not the investigation.

For site 503s, triage is reading one RCA row: classification, the 5xx request and the retry outcome are on the record. No manual trace download is needed. The comparable manual analysis of CI run 1 (before the RCA tool) needed the `trace.zip` network log and `error-context.md` for each test ([ci-runs.md, run 1](evidence/ci-runs.md#run-1--flaky-test-analysis)).

## 5. Maintenance effort

| Measure                                                                                                      | Value                                                                                                                                                          |
| ------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Changes to `tests/`, `src/` or `playwright.config.ts` on `main` after Phase 2 (commit `17e69a0`, 2026-12-04) | **0** across 24 CI runs                                                                                                                                        |
| Test changes made because of site 503s                                                                       | 0 (decision A22 / AI-evidence row 14)                                                                                                                          |
| Fault-injection repairs                                                                                      | FI-01: 1 line (`21137d3`); FI-02: 2 lines (`686ce66`); FI-03: 7 injected lines removed and the original test signature restored (`7ad6628`)                    |
| Fixes during Phase 2 development (before `main`)                                                             | 3 framework findings (F-1 cleanup retries, F-2 wait for page scripts, F-3 dialog handling) and 5 AI-written locator/flow corrections (AI-evidence rows 1, 4–7) |
| RCA tool changes driven by real CI evidence                                                                  | 5 (AI-evidence rows 8, 11, 12, 13, 15)                                                                                                                         |

## Summary

| Metric                                    | Result                                                                                                                                |
| ----------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| Execution pass rate (final, no injection) | 99.3% (first attempt 95.9%)                                                                                                           |
| Flaky / retry rate                        | 3.4% flaky, 4.1% retries; all site HTTP 5xx; 0.5% at night                                                                            |
| Duration                                  | Suite median 80 s; RCA stage median 37 s (32 s after PR #4)                                                                           |
| RCA accuracy on known injections          | 6 / 6 records, 2 / 2 required injections, 0 false product-defect claims; stretch FI-03 escalated as `UNKNOWN` (rules wrong, AI right) |
| Time-to-triage                            | 2.0–7.0 min from RCA report to repair pushed                                                                                          |
| Maintenance effort                        | 0 test-code changes on `main` since Phase 2; repairs of 1–8 lines                                                                     |
