# Evidence — GitHub Actions CI runs

Workflow: [`.github/workflows/playwright.yml`](../../.github/workflows/playwright.yml) (`Playwright QA`). Runner `ubuntu-latest`, Chromium, 2 workers, `CI=true` (one retry).

## Run log

| #   | Run                                                                                   | Date (UTC)       | Trigger                        | Commit    | Verify job | Tests                        | Conclusion |
| --- | ------------------------------------------------------------------------------------- | ---------------- | ------------------------------ | --------- | ---------- | ---------------------------- | ---------- |
| 1   | [47337679197](https://github.com/aiman-nasir04/qa-ai-level3/actions/runs/47337679197) | 2026-12-04 12:48 | `workflow_dispatch`, no filter | `0bc757b` | ✅         | 39 passed, 2 flaky, 0 failed | ✅ success |

## Run 1 — flaky test analysis

Both tests failed on attempt 1 and passed on retry. Both first attempts ran at the same time (about 12:49:40 UTC) and hit the site's overload response.

| Test                                 | Attempt 1 error                                                   | Evidence (from the `test-results-47337679197-1` artifact)                                 | Classification           |
| ------------------------------------ | ----------------------------------------------------------------- | ----------------------------------------------------------------------------------------- | ------------------------ |
| AE-02 valid login and logout         | `toHaveURL(/\/login$/)` timed out; URL stayed on `/logout`        | `trace.zip` network log: `GET /logout` → **HTTP 503**                                     | `ENVIRONMENT_OR_NETWORK` |
| AE-03 N-01 unknown email is rejected | `locator.fill` timed out waiting for `getByTestId('login-email')` | `error-context.md` page snapshot: heading "This website is under heavy load (queue full)" | `ENVIRONMENT_OR_NETWORK` |

This matches assumption A22 (the site serves intermittent HTTP 503 "heavy load" pages). No product or test-script defect was found, and no test code was changed.
