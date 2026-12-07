# Quality scorecard

Assignment section 14: execution pass rate, flaky/retry rate, duration, RCA classification accuracy on known injections, time-to-triage and maintenance effort.

**Data:** every GitHub Actions run of the `Playwright QA` workflow from 2026-12-04 to 2026-12-07 (runs 1–20 in [ci-runs.md](evidence/ci-runs.md), including every re-run attempt). Counts come from `reports/results.json` and `reports/rca/rca-report.json` in each run's `test-results` artifact. Run 4 (`47382510808`) was cancelled by the workflow's concurrency rule when a newer commit was pushed 10 s later, and is excluded.

## 1. Execution pass rate and flaky/retry rate

A "test execution" is one test in one job attempt. "First-attempt pass" means it passed without the CI retry (`retries: 1`).

| Population                                                           | Job attempts | Green jobs   | Test executions | First-attempt pass | Flaky (passed on retry) | Failed (both attempts) | Final pass rate |
| -------------------------------------------------------------------- | ------------ | ------------ | --------------- | ------------------ | ----------------------- | ---------------------- | --------------- |
| **Full suite, no injected fault** (main, PRs #1, #4, #5, FI repairs) | 17           | 12           | 697             | 667 (**95.7%**)    | 24 (**3.4%**)           | 6 (**0.9%**)           | **99.1%**       |
| … of which nightly scheduled (05:00 PKT)                             | 3            | 3            | 123             | 123 (100%)         | 0                       | 0                      | 100%            |
| … of which daytime (PR and manual)                                   | 14           | 9            | 574             | 544 (94.8%)        | 24 (4.2%)               | 6 (1.0%)               | 99.0%           |
| Smoke subset `@smoke`, 3 consecutive runs on `main`                  | 3            | 3            | 12              | 11 (91.7%)         | 1 (8.3%)                | 0                      | 100%            |
| Fault-injection runs (FI-01 / FI-02 before the repair)               | 4            | 0 (expected) | 164             | 140 (85.4%)        | 10 (6.1%)               | 14 (8.5%)              | 91.5%           |

- **Retry rate (no injected fault):** 30 retries in 697 executions (**4.3%**): 24 flaky tests plus 6 failed tests that used their retry.
- **Every** flaky or failed execution without an injected fault that has an RCA record is classified `ENVIRONMENT_OR_NETWORK`, with a site HTTP 5xx or the "heavy load (queue full)" page in the trace or snapshot. Assumption A22 describes this behaviour of the public site. Run 1 predates the RCA stage; its 2 flaky tests were analysed by hand with the same finding ([ci-runs.md, run 1](evidence/ci-runs.md#run-1--flaky-test-analysis)).
- The nightly runs had no failures or flaky tests; the daytime runs had all of them. This is consistent with the site's load rather than the code: `tests/` and `src/` were identical across these runs.
- **Decision (row 14 in the AI evidence log):** no extra retries or 503 recovery were added, so these numbers are the honest rate. Red jobs caused by a site 503 are re-run on the same commit. Four runs were re-run (5 re-run attempts). In every re-run attempt the previously failed tests passed. Three runs were green on attempt 2; PR #5 hit a new 503 on attempt 2 (AE-16) and was green on attempt 3.

## 2. Duration

| Measure                                                                       | Min  | Median | Max   |
| ----------------------------------------------------------------------------- | ---- | ------ | ----- |
| Full-suite test time (41 tests, 2 workers; `results.json` `duration`)         | 39 s | 79 s   | 177 s |
| Nightly full suite                                                            | 39 s | 43 s   | 50 s  |
| Smoke subset (4 tests)                                                        | 6 s  | 7 s    | 20 s  |
| RCA stage (`collect` + `classify`, AI enabled), 16 job attempts with failures | 15 s | 32 s   | 259 s |
| RCA stage after PR #4 merged (9 job attempts with failures)                   | 15 s | 25 s   | 76 s  |

Daytime suite times are longer because of the 503 retries. The three RCA stages over 150 s were the injected runs 10 and 11 (259 s and 245 s, the 240 s AI budget spent on slow provider calls; see AI-evidence row 13) and PR #4's own attempt 1 (153 s, 5 failures). Step times come from the GitHub Actions jobs API. With no failures the RCA stage takes 0–1 s.

## 3. RCA classification accuracy

### Known injections

| Injection | Run         | Injected test | Expected                                            | Published classification                                                   | Correct |
| --------- | ----------- | ------------- | --------------------------------------------------- | -------------------------------------------------------------------------- | ------- |
| FI-01     | 47807722544 | AE-12 qty 4   | `TEST_SCRIPT_DEFECT`                                | `TEST_SCRIPT_DEFECT` 0.90, cites `325172d`                                 | ✅      |
| FI-01     | 47807722544 | AE-12 N-06    | `TEST_SCRIPT_DEFECT`                                | `TEST_SCRIPT_DEFECT` 0.90, cites `325172d`                                 | ✅      |
| FI-01     | 47842243675 | AE-12 N-06    | `TEST_SCRIPT_DEFECT`                                | `TEST_SCRIPT_DEFECT` 0.90, AI agreed                                       | ✅      |
| FI-01     | 47842243675 | AE-12 qty 4   | (failed on a site 503 before the assertion)         | `ENVIRONMENT_OR_NETWORK` 0.80, `503 GET /product_details/1`                | ✅      |
| FI-02     | 47807727747 | AE-08 N-04    | Test-controlled network fault, not a product defect | `ENVIRONMENT_OR_NETWORK` 0.90, aborted `GET /products`, route in `4a4aba6` | ✅      |
| FI-02     | 47842264452 | AE-08 N-04    | Test-controlled network fault, not a product defect | Same, AI agreed                                                            | ✅      |

**Accuracy on known injections: 6 of 6 records (100%), and 2 of 2 injections. No false product-defect claim.** Two weaknesses were found and fixed: the injected FI-02 failure got no AI hypothesis and the wrong action (PR #4), and it was routed to owner `infra` (PR #5).

### All records

| Measure                                                                                | Value                                                     |
| -------------------------------------------------------------------------------------- | --------------------------------------------------------- |
| RCA records published (16 job attempts with failures)                                  | 53: 50 `ENVIRONMENT_OR_NETWORK`, 3 `TEST_SCRIPT_DEFECT`   |
| `ENVIRONMENT_OR_NETWORK` records with site 5xx / heavy-load / aborted-request evidence | 50 of 50                                                  |
| `PRODUCT_DEFECT` claims                                                                | 0                                                         |
| Records with an AI hypothesis; AI agreed with the rules                                | 40; 40 of 40                                              |
| Re-runs on the same commit confirming "transient environment"                          | 5 of 5 re-run attempts passed the previously failed tests |

Limitation: apart from the injections there is no independent ground truth. The 503 records were checked against their trace or snapshot evidence and against the re-run on the same commit, not against the site's server logs.

## 4. Time-to-triage

| Step                                      | FI-01        | FI-02        |
| ----------------------------------------- | ------------ | ------------ |
| RCA stage (automated, after the tests)    | 37 s         | 24 s         |
| RCA report generated                      | 14:31:57 UTC | 14:36:29 UTC |
| Repair commit pushed (repair run created) | 14:39:00 UTC | 14:39:07 UTC |
| **Report to repair pushed**               | **7.0 min**  | **2.6 min**  |

For site 503s, triage is reading one RCA row: classification, the 5xx request and the retry outcome are on the record. No manual trace download is needed. The comparable manual analysis of CI run 1 (before the RCA tool) needed the `trace.zip` network log and `error-context.md` for each test ([ci-runs.md, run 1](evidence/ci-runs.md#run-1--flaky-test-analysis)).

## 5. Maintenance effort

| Measure                                                                                                      | Value                                                                                                                                                          |
| ------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Changes to `tests/`, `src/` or `playwright.config.ts` on `main` after Phase 2 (commit `17e69a0`, 2026-12-04) | **0** across 20 CI runs                                                                                                                                        |
| Test changes made because of site 503s                                                                       | 0 (decision A22 / AI-evidence row 14)                                                                                                                          |
| Fault-injection repairs                                                                                      | FI-01: 1 line (`21137d3`); FI-02: 2 lines (`686ce66`)                                                                                                          |
| Fixes during Phase 2 development (before `main`)                                                             | 3 framework findings (F-1 cleanup retries, F-2 wait for page scripts, F-3 dialog handling) and 5 AI-written locator/flow corrections (AI-evidence rows 1, 4–7) |
| RCA tool changes driven by real CI evidence                                                                  | 5 (AI-evidence rows 8, 11, 12, 13, 15)                                                                                                                         |

## Summary

| Metric                                    | Result                                                            |
| ----------------------------------------- | ----------------------------------------------------------------- |
| Execution pass rate (final, no injection) | 99.1% (first attempt 95.7%)                                       |
| Flaky / retry rate                        | 3.4% flaky, 4.3% retries; all site HTTP 5xx; 0% at night          |
| Duration                                  | Suite median 79 s; RCA stage median 32 s (25 s after PR #4)       |
| RCA accuracy on known injections          | 6 / 6 records, 2 / 2 injections, 0 false product-defect claims    |
| Time-to-triage                            | 2.6–7.0 min from RCA report to repair pushed                      |
| Maintenance effort                        | 0 test-code changes on `main` since Phase 2; repairs of 1–2 lines |
