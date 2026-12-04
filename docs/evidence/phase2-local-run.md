# Evidence — Phase 2 local full-suite runs

| Field       | Value                                                                                                                                                          |
| ----------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Date        | 2026-12-04, runs started 09:22, 09:28 and 09:37 UTC                                                                                                            |
| Environment | Local Windows workstation, Node 24.14.1, `@playwright/test` 1.65.1, bundled Chromium (build 1255), 2 workers, `BLOCK_ADS=true`                                 |
| Command     | `npx playwright test` (all projects: `api`, `ui`, `integration`). Run 1 with retries 0; runs 2 and 3 with `CI=true` (retries 1, as in CI)                      |
| Suite       | 41 tests: 15 API (`tests/api`), 25 UI (`tests/ui`; AE-01 to AE-21 except API-only AE-05, plus N-01 to N-08), 1 integration (`tests/integration`, AE-24)        |
| Raw output  | `reports/results.json` from each run, archived with the run logs outside the repository (kept for the defense; not committed, as they are generated artefacts) |

## Results

| Run | Retries | Passed (first attempt) | Flaky (passed on retry) | Failed | Wall time | Accounts created → removed                                        |
| --- | ------- | ---------------------- | ----------------------- | ------ | --------- | ----------------------------------------------------------------- |
| 1   | 0       | 39                     | —                       | 2      | 277.9 s   | 11 → 10 by teardown; 1 leaked (see finding F-1), removed manually |
| 2   | 1       | 38                     | 3                       | 0      | 270.2 s   | 12 → 12 (10 `deleted`, 2 `already-absent`)                        |
| 3   | 1       | 37                     | 3                       | 1      | 299.2 s   | 13 → 13 (10 `deleted`, 3 `already-absent`)                        |

`already-absent` is expected for tests that delete their own account (AE-01 through the UI, AE-22 through API 12). For every run, every account named in the `cleanup` annotations was then checked independently with API 14 and returned `404 "Account not found with this email, try another email!"`.

## Every failed attempt, with its cause

Each failed attempt was checked against its failure snapshot (`error-context.md`) and the network log inside `trace.zip`. **Every one coincides with an HTTP 5xx from the site**; none is an unexplained test failure.

| Run | Test  | Attempt | Symptom in the test                           | Site evidence (trace / snapshot)                                           |
| --- | ----- | ------- | --------------------------------------------- | -------------------------------------------------------------------------- |
| 1   | AE-15 | 1       | `locator.fill` timeout                        | Snapshot is the "This website is under heavy load (queue full)" page (A22) |
| 1   | AE-17 | 1       | Cart modal never shown after add-to-cart      | `GET /add_to_cart/1?quantity=2` → **HTTP 500**                             |
| 2   | AE-22 | 1       | API client error on the duplicate-create step | `POST /api/createAccount` → **HTTP 503** heavy-load page                   |
| 2   | AE-20 | 1       | Subscription widget not found (home page)     | Snapshot is the heavy-load page                                            |
| 2   | AE-07 | 1       | `locator.fill` timeout                        | Snapshot is the heavy-load page                                            |
| 3   | AE-13 | 1       | Removed line still present                    | `GET /delete_cart/1` → **HTTP 503**                                        |
| 3   | AE-09 | 1       | API client error loading the catalogue        | `GET /api/productsList` → **HTTP 503**                                     |
| 3   | AE-17 | 1       | `locator.fill` timeout                        | `GET /product_details/1` → **HTTP 503**                                    |
| 3   | AE-15 | 1       | Cart lines missing after signup               | `GET /view_cart` → **HTTP 503** (and product images 503)                   |
| 3   | AE-15 | 2       | "Searched Products" heading not found         | `GET /products?search=top` → **HTTP 503**                                  |

**Classification for Phase 3 RCA:** all of the above are `ENVIRONMENT_OR_NETWORK` (A22). They are not product defects and not test defects.

## Findings fixed during Phase 2

- **F-1, account leak on transient errors.** In run 1 the teardown `DELETE /api/deleteAccount` for `qa.lmx8rznyyw4n1@example.test` received the HTTP 503 heavy-load page. The account was left on the site (API 14 returned 200). It was deleted through API 12 and verified as 404. The `cleanup` fixture now retries transient (thrown) errors up to 3 times with a 2 s / 4 s backoff, and annotates anything still not removed as `LEAKED`. Runs 2 and 3 removed every account.
- **F-2, clicks lost before page scripts attach (A25).** Accordion, add-to-cart, cart delete and Proceed To Checkout clicks made before the `load` event were silently ignored. Page objects now wait for the `load` event (`BasePage.waitForPageScripts()`) before using script-driven widgets; no fixed sleeps or retries were added.
- **F-3, native confirm dialog deadlock (AE-19).** Awaiting the click before accepting the confirm dialog hangs, because the dialog blocks the click. The dialog is now accepted inside a `page.once('dialog')` handler registered before the click.

## Focused stability runs (before the full runs)

| Command                                               | Result          | Failures                              |
| ----------------------------------------------------- | --------------- | ------------------------------------- |
| `cart.spec.ts` + `catalog.spec.ts`, `--repeat-each=3` | 32 of 33 passed | 1, AE-10: heavy-load page in snapshot |
| `ancillary.spec.ts`, `--repeat-each=3`                | 16 of 18 passed | 2, AE-18 and AE-21: heavy-load page   |
| `tests/api` + `tests/integration`                     | 16 of 16 passed | —                                     |

## Conclusion and residual risk

- The suite has no unexplained failures. Every failed attempt is tied to site-side HTTP 5xx evidence.
- **Residual risk:** the public site's intermittent 5xx responses can defeat one retry (run 3, AE-15, both attempts). The 3-run repeatability gate in CI (Phase 3) may therefore show `ENVIRONMENT_OR_NETWORK` failures. The plan is to report them through RCA, with this evidence, rather than to hide them with more retries.

> This is local evidence. The CI runs and their GitHub Actions links are recorded in [ci-runs.md](ci-runs.md).
