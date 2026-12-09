# RCA package

Assignment section 14: "JSON schema, 2 injected-failure reports, one normal-run summary, root-cause alternatives and confidence."

The `*-run-*` files are **verbatim copies** of `reports/rca/rca-report.md` and `rca-report.json` from the CI `test-results` artifacts. They are excluded from Prettier so that they stay byte-identical to the artifacts.

| Item                    | File                                                                                                                     | Source                                                                                                                         |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------ |
| JSON schema             | [docs/rca-schema.json](../rca-schema.json)                                                                               | Generated from the Zod schema in `tools/rca/schema.mts` (`npm run rca:schema`); every record is validated                      |
| Injected failure, FI-01 | [FI-01-run-47842243675.md](FI-01-run-47842243675.md) / [.json](FI-01-run-47842243675.json)                               | [Run 47842243675](https://github.com/aiman-nasir04/qa-ai-level3/actions/runs/47842243675), `test-results-47842243675-1`        |
| Injected failure, FI-02 | [FI-02-run-47842264452.md](FI-02-run-47842264452.md) / [.json](FI-02-run-47842264452.json)                               | [Run 47842264452](https://github.com/aiman-nasir04/qa-ai-level3/actions/runs/47842264452), `test-results-47842264452-1`        |
| Stretch, FI-03          | [FI-03-run-48281194036.md](FI-03-run-48281194036.md) / [.json](FI-03-run-48281194036.json)                               | [Run 48281194036](https://github.com/aiman-nasir04/qa-ai-level3/actions/runs/48281194036), `test-results-48281194036-1`        |
| Normal-run summary      | [normal-run-47810484793-attempt1.md](normal-run-47810484793-attempt1.md) / [.json](normal-run-47810484793-attempt1.json) | [Run 47810484793](https://github.com/aiman-nasir04/qa-ai-level3/actions/runs/47810484793) attempt 1 (PR #4, no injected fault) |

Write-ups with the before/after runs, rebuttal and human decision: [FI-01](../fault-injections/FI-01.md), [FI-02](../fault-injections/FI-02.md), [FI-03](../fault-injections/FI-03.md) (stretch).

## Injected failures: classification, alternatives and confidence

| Injection | Test       | Classification                                                   | Confidence (rubric / AI) | Alternatives in the record                                                                              | Owner                    | Correct?                             |
| --------- | ---------- | ---------------------------------------------------------------- | ------------------------ | ------------------------------------------------------------------------------------------------------- | ------------------------ | ------------------------------------ |
| FI-01     | AE-12 N-06 | `TEST_SCRIPT_DEFECT`                                             | 0.90 / 0.95              | `PRODUCT_DEFECT` rejected: "the application correctly computed Rs. 12500"                               | `test`                   | Yes                                  |
| FI-02     | AE-08 N-04 | `ENVIRONMENT_OR_NETWORK`, test-controlled                        | 0.90 / 0.95              | `TEST_SCRIPT_DEFECT` open (the fault is test code); `PRODUCT_DEFECT` rejected                           | `infra` → `test` (PR #5) | Yes                                  |
| FI-03     | AE-11      | `UNKNOWN` (rules `TEST_SCRIPT_DEFECT`, AI `TIMING_OR_FLAKINESS`) | 0.49 / 0.85              | `TEST_SCRIPT_DEFECT` (rules: "locator changed", wrong) and `TIMING_OR_FLAKINESS` (AI, right), both open | `unknown`                | No wrong claim; sent to human review |

FI-03 is the only record where the AI and the rules disagreed. The policy lowered confidence below 0.50 and published `UNKNOWN` with both hypotheses instead of choosing one.

The other records in the FI-01 report (AE-11, AE-12 qty 4, AE-08 N-05, AE-10, AE-15, AE-16), in the FI-02 report (AE-10) and in the FI-03 report (AE-03, AE-14, AE-08 N-04, AE-08 N-05) are site HTTP 503 failures in the same runs. All are classified `ENVIRONMENT_OR_NETWORK` with trace or snapshot evidence, and none is attributed to the injected commit.

## Normal-run summary (run 47810484793, attempt 1)

PR #4 head `3282a82` (merge `efb7612`), no injected fault. **36 passed, 4 flaky, 1 failed.** The AI layer was enabled (`gemini-3.5-flash-lite`, kept after the primary was overloaded).

| Test           | Outcome | Classification           | Confidence (rubric / AI) | Evidence                                                              | Alternatives in the record              |
| -------------- | ------- | ------------------------ | ------------------------ | --------------------------------------------------------------------- | --------------------------------------- |
| AE-10          | failed  | `ENVIRONMENT_OR_NETWORK` | 0.80 / 0.90              | `503 GET /brand_products/Madame`; both attempts failed                | `PRODUCT_DEFECT`, `TEST_SCRIPT_DEFECT`  |
| API-01 (AE-06) | flaky   | `ENVIRONMENT_OR_NETWORK` | 0.75 / 0.90              | `503 GET /api/productsList`; passed on retry                          | `THIRD_PARTY_DEPENDENCY`                |
| AE-21          | flaky   | `ENVIRONMENT_OR_NETWORK` | 0.75 / 0.90              | `503 GET /api/productsList`; passed on retry                          | `PRODUCT_DEFECT`                        |
| AE-08 (N-04)   | flaky   | `ENVIRONMENT_OR_NETWORK` | 0.75 / 0.80              | `503 GET /products`; passed on retry                                  | `PRODUCT_DEFECT`, `TIMING_OR_FLAKINESS` |
| AE-08 (N-05)   | flaky   | `ENVIRONMENT_OR_NETWORK` | 0.75 / 0.90              | `503 GET /products`; heavy-load page in the snapshot; passed on retry | `TIMING_OR_FLAKINESS`                   |

Attempt 2 on the same commit: 40 passed, 1 flaky (AE-17, 503), 0 failed. The failure was transient site load (assumption A22), not a product or test defect.

## Confidence policy (from `skills/rca.md`)

- The rubric (`score()` in `tools/rca/classify.mts`) starts from the verdict's base (0.80 for an evidence-backed verdict), adds 0.10 when the verdict is validated, and subtracts 0.15 for a flaky outcome, 0.20 with no trace, 0.10 with no UI screenshot and 0.30 for `PRODUCT_DEFECT`. It is capped at 0.95, and anything below 0.50 is published as `UNKNOWN`. Example values: 0.90 for the injected faults, 0.80 for a hard failure with a site 5xx, 0.75 for a flaky test with a 5xx.
- The AI can lower confidence or disagree, which sends the record to review. It can never raise the rubric score, which is why every record above keeps its rubric confidence although the AI reported higher values (0.80–0.95).
- Every record has `requires_human_approval: true` and status `HYPOTHESIS_PENDING_REVIEW`. The test result is decided by the test step, never by the RCA.
