# Evidence — Phase 1 local smoke stability

| Field       | Value                                                                                                                                         |
| ----------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| Date        | 2026-12-02                                                                                                                                    |
| Environment | Local Windows workstation, Node 24.14.1, `@playwright/test` 1.65.1, bundled Chromium 159 (build 1255), 2 workers, retries 0, `BLOCK_ADS=true` |
| Command     | `npm run test:smoke` (`--grep @smoke`)                                                                                                        |
| Suite       | API-01 (`tests/api/products.api.spec.ts`), AE-02 (`tests/ui/auth.spec.ts`), AE-06 and AE-07 (`tests/ui/catalog.spec.ts`)                      |

## Results: three consecutive runs

| Run | Passed | Failed | Flaky | Wall time | Disposable account cleanup                                               |
| --- | ------ | ------ | ----- | --------- | ------------------------------------------------------------------------ |
| 1   | 4      | 0      | 0     | 26.1 s    | Deleted. The list reporter was used, so no JSON annotation was captured. |
| 2   | 4      | 0      | 0     | 20.2 s    | `qa.lmx664v42w1n1@example.test` deleted                                  |
| 3   | 4      | 0      | 0     | 28.5 s    | `qa.lmx665bpfw1n1@example.test` deleted                                  |

The cleanup status for runs 2 and 3 came from the `cleanup` annotations in `reports/results.json`. Both accounts were then checked independently with API 14 (`getUserDetailByEmail`), which returned `responseCode 404, "Account not found with this email, try another email!"`.

**Unexplained failures:** none.

**Observation:** the slowest test was AE-02 at 14.5–19.6 s. Account creation, login and logout each make a full round trip to the public site. This is within the 90 s test timeout and needs no action.

> This is local evidence only. The mandatory three-run repeatability gate is evidenced in CI in [ci-runs.md](ci-runs.md#three-run-stability-gate-assignment-section-2).
