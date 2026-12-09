# AI evidence pack

Assignment sections 9 and 14 ("AI artifacts"): prompts and skill files, model/tool choice, sanitized transcripts, human interventions, cost and latency.

Everything here comes from real CI artifacts (`reports/rca/` in the `test-results-<run>-<attempt>` artifact) or from the project history. No output was edited, apart from the redaction the RCA tool applies before anything leaves the runner.

## 1. Agent design, prompts and skills

| Artifact                                                                                                                                             | Purpose                                                                                 |
| ---------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------- |
| [agents/orchestrator.md](../../agents/orchestrator.md)                                                                                               | Agent roles, tools, guardrails, decision thresholds and the audit log                   |
| [skills/rca.md](../../skills/rca.md)                                                                                                                 | RCA skill: taxonomy, evidence rubric, confidence policy, output schema                  |
| [skills/test-design.md](../../skills/test-design.md), [skills/playwright.md](../../skills/playwright.md), [skills/review.md](../../skills/review.md) | Test design, automation authoring and review skills                                     |
| [prompts/system-prompt.txt](prompts/system-prompt.txt)                                                                                               | The exact system prompt sent with every RCA call (`SYSTEM_RULES` in `tools/rca/ai.mts`) |
| [docs/rca-schema.json](../rca-schema.json)                                                                                                           | Output contract; generated from the Zod schema that validates every record              |

## 2. Model and tool choice

| Decision        | Choice and reason                                                                                                                                                                                                   |
| --------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Provider in CI  | Google Gemini, free tier (`RCA_AI_PROVIDER=gemini`, secret `AI_API_KEY`). Claude and Azure OpenAI are supported but not used, because no paid key was available (row 9).                                            |
| Models          | `gemini-3.8-flash`, then fallback `gemini-3.6-flash`, then `gemini-3.5-flash-lite` (row 12). A fallback that answers is kept for the rest of the run (row 13).                                                      |
| Model-free path | The deterministic rubric always runs first and produces a complete record. The AI can only rephrase and add notes; it cannot raise confidence, and disagreement sends the record to human review.                   |
| Data sent       | Redacted error, stack location, network summary, page-snapshot excerpt (truncated), changed files and commit subjects. No secrets, cookies, emails or passwords: values are replaced with `<redacted>` / `<token>`. |
| Untrusted input | Everything copied from logs or pages is wrapped in `<artifact>` tags, and the system prompt tells the model never to follow instructions inside them.                                                               |

## 3. Cost and latency

From the audit logs of seven CI runs (47807722544, 47807727747, 47810484793 attempt 1, 47842243675, 47842264452, and the FI-03 runs 48281194036 and 48282424221):

| Metric                      | Value                                                                                                            |
| --------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| Successful model calls      | 26 (20 `gemini-3.6-flash`, 5 `gemini-3.5-flash-lite`, 1 `gemini-3.8-flash`)                                      |
| Calls given up (`fallback`) | 1 (primary returned HTTP 503 three times; deterministic record kept)                                             |
| Records skipped             | 10 (240 s AI wall-time budget exhausted; deterministic record kept)                                              |
| Latency                     | min 1.3 s, median 4.3 s, max 148.7 s (the provider was overloaded at the same time as the site)                  |
| Tokens                      | 24,746 in / 8,991 out in total; about 950 in / 345 out per call                                                  |
| Cost                        | **0**: Gemini free tier. AI calls added at most the 240 s budget to a CI job; they never changed the test result |

## 4. Prompt and output pairs

Each prompt file is the exact user message the model received. It was rebuilt from `bundle.json` with `npm run rca:prompt` and matches the SHA-256 `input_hash` in the run's `audit-log.jsonl` (all 11 rebuilt prompts across the checked artifacts match).

### P1 — FI-01, AE-12 N-06 (script fault)

- Prompt: [P1-FI-01-AE-12-N-06-run-47842243675.txt](prompts/P1-FI-01-AE-12-N-06-run-47842243675.txt), run [47842243675](https://github.com/aiman-nasir04/qa-ai-level3/actions/runs/47842243675), `gemini-3.6-flash`, 14.3 s
- Output: `TEST_SCRIPT_DEFECT` 0.95. Symptom: "the expected line total in the test was hardcoded to unit price (`first.price`) instead of calculating unit price × quantity (`Rs. 12500`)". Action: "fix the expected assertion object in `tests/ui/cart.spec.ts` line 70 to expect `Rs. 12500` (or `first.price * quantity`)". One alternative (`PRODUCT_DEFECT`, rejected).
- **Review:** classification and location **accepted**. Patch wording **modified**: no hard-coded `Rs. 12500`; the repair restores the API-price oracle `expectedLine(first, quantity)`. Confidence capped to 0.90. Missing second alternative logged as an AI limitation. See [FI-01](../fault-injections/FI-01.md).

### P2 — FI-02, AE-08 N-04 (network fault)

- Prompt: [P2-FI-02-AE-08-N-04-run-47842264452.txt](prompts/P2-FI-02-AE-08-N-04-run-47842264452.txt), run [47842264452](https://github.com/aiman-nasir04/qa-ai-level3/actions/runs/47842264452), `gemini-3.6-flash`, 16.6 s
- Output: `ENVIRONMENT_OR_NETWORK` 0.95; "aborted `GET /products`", "page navigated to chrome-error://chromewebdata/"; `TEST_SCRIPT_DEFECT` open, `PRODUCT_DEFECT` rejected; action "revert or adjust the `page.route` interceptor".
- **Review:** **accepted**. The record's owner (`infra`) was **challenged** and fixed in PR #5 (`test`). Confidence capped to 0.90. See [FI-02](../fault-injections/FI-02.md).

### P3 — AE-03 N-02, flaky on a site 503 (normal run)

- Prompt: [P3-AE-03-flaky-503-run-47807722544.txt](prompts/P3-AE-03-flaky-503-run-47807722544.txt), run [47807722544](https://github.com/aiman-nasir04/qa-ai-level3/actions/runs/47807722544), `gemini-3.6-flash`, 91.0 s
- Output: `ENVIRONMENT_OR_NETWORK` 0.90 from `503 POST /login`; both alternatives rejected with reasons. Action: "investigate backend environment stability and ensure the authentication API / service container is healthy"; validation: "check backend service logs and server health metrics".
- **Review:** classification **accepted**. Action and validation **rejected**: we have no access to the public site's backend, logs or containers. The correct action is the one in assumption A22: no code change, re-run when the site recovers, and track the site's availability.

### P4 — AE-10, failed on a site 503 (normal run)

- Prompt: [P4-AE-10-failed-503-run-47810484793.txt](prompts/P4-AE-10-failed-503-run-47810484793.txt), run [47810484793](https://github.com/aiman-nasir04/qa-ai-level3/actions/runs/47810484793) attempt 1, `gemini-3.5-flash-lite` (sticky fallback), 146.6 s
- Output: `ENVIRONMENT_OR_NETWORK` 0.90 from `503 GET /brand_products/Madame`; action "investigate backend service stability … and re-run the test"; validation "check server logs for the `/brand_products/Madame` endpoint".
- **Review:** classification **accepted**; record confidence stays at the rubric 0.80. "Re-run" **accepted**; "check server logs" **rejected** (no access, as for P3). The re-run (attempt 2, same commit) passed, which confirms a transient site failure.

### P5 — FI-02, AE-08 N-04, not sent to the model

- Prompt: [P5-FI-02-AE-08-N-04-run-47807727747.txt](prompts/P5-FI-02-AE-08-N-04-run-47807727747.txt), run [47807727747](https://github.com/aiman-nasir04/qa-ai-level3/actions/runs/47807727747)
- Output: none. The 240 s budget was spent on two flaky 503 tests first, so the deterministic record was published. That record had the right classification but the wrong action ("re-run when the site is healthy").
- **Review:** the prompt has the **same SHA-256** as P2, so the evidence was identical and only the call order differed. **Modified** in PR #4: AI calls go to diff-explained failures first; injected routes recommend removing the interception.

### P6 — FI-03, AE-11 (flaky timing, stretch)

- Prompt: [P6-FI-03-AE-11-run-48281194036.txt](prompts/P6-FI-03-AE-11-run-48281194036.txt), run [48281194036](https://github.com/aiman-nasir04/qa-ai-level3/actions/runs/48281194036), `gemini-3.6-flash`, 138.3 s
- Output: `TIMING_OR_FLAKINESS` 0.85: "Recent commit 896ec3c … introduced artificial network delays via page.route, pushing the modal display time past the 15-second timeout on initial attempt". The rules said `TEST_SCRIPT_DEFECT` 0.75 ("the locator code changed in this diff"). The record was published as `UNKNOWN` 0.49 with both hypotheses, owner `unknown`, for human review.
- **Proposed review (pending human sign-off, section 7):** AI classification and explanation **accepted**: backed by the diff, a 5 of 5 local reproduction and a delay sweep. Rules symptom and validation **rejected**: no locator changed. See [FI-03](../fault-injections/FI-03.md).

### Other AI suggestions seen in the reports

| Run, test                                               | AI suggestion                                                            | Review                                                                                                     |
| ------------------------------------------------------- | ------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------- |
| 47842264452, AE-10 (flaky, `503 GET /api/productsList`) | "Implement retry logic/backoff for API requests when encountering 503 …" | **Rejected**, the same proposal as row 14: extra retries would hide site behaviour and the real flaky rate |

## 5. Human interventions (decision log)

Every AI proposal that was challenged during the project. "AI" is the AI assistant that wrote the code or the RCA output; decisions were made by the human reviewer or with their approval.

| #   | Date       | Artifact                              | AI proposal                                                                             | Challenge (evidence)                                                                                                                                  | Decision                                                                                                           | Validation                                                                             |
| --- | ---------- | ------------------------------------- | --------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------- |
| 1   | 2026-12-04 | `src/pages/SignupPage.ts`             | Title radio located by exact name "Mr"/"Mrs"                                            | First real AE-01 run timed out; the failure snapshot shows "Mr." / "Mrs."                                                                             | Modified: locator uses `${title}.`; API value stays without the full stop                                          | AE-01 passed; API 14 fields matched                                                    |
| 2   | 2026-12-04 | Site-audit probe (Phase 2)            | Raw Node probe used `getByTestId`                                                       | Timed out: raw scripts default to `data-testid`, not the project's `data-qa`                                                                          | Modified: `[data-qa]` selectors                                                                                    | Probe captured contact, cart, checkout and invoice evidence                            |
| 3   | 2026-12-04 | Assumption A14                        | JSON bodies unsupported, based on a curl check possibly distorted by PowerShell quoting | Reviewer flagged the evidence as weak                                                                                                                 | Accepted after a re-test with Node `fetch`: JSON gives 400, form data gives 200                                    | A14 marked confirmed                                                                   |
| 4   | 2026-12-04 | `Sidebar.openCategory`                | `toPass` retry loop re-clicking the accordion                                           | Still failed 3/3 and could double-toggle; masked the cause. Debug logging: one click after the `load` event expands in about 600 ms                   | Rejected the retry loop; wait for `load`, one click, web-first assertion                                           | AE-09 `--repeat-each=3`: 3 passed                                                      |
| 5   | 2026-12-04 | Cart / products / detail page objects | Click as soon as the element is visible                                                 | AE-13 delete lost; AE-14 modal timeout 1 in 10. jQuery handlers not yet attached                                                                      | Modified: `BasePage.waitForPageScripts()` before script-driven clicks (A25); no retries or sleeps                  | `cart.spec` `--repeat-each=3`                                                          |
| 6   | 2026-12-04 | AE-19 dialog handling                 | `waitForEvent('dialog')`, await click, then accept                                      | Deadlock: a native confirm blocks the click. Success locator matched 2 elements                                                                       | Modified: `page.once('dialog')` handler accepts; locator scoped to `#contact-page .status`                         | AE-19 3/3 passed                                                                       |
| 7   | 2026-12-04 | Cleanup fixture                       | Single `deleteAccount` call, errors only annotated                                      | API 14 check found a leaked account: its cleanup hit a 503 page                                                                                       | Modified: up to 3 attempts on thrown errors, `LEAKED` annotation; leaked account deleted manually and verified 404 | Run 3 cleanup annotations + API 14 re-check                                            |
| 8   | 2026-12-04 | `tools/rca/collect.mts`               | Every site request with status -1 counts as a network failure                           | Real run 47337679197: image requests cancelled on navigation (`net::ERR_ABORTED`) were listed as failures, which would push FI-01 towards environment | Modified: only document/xhr/fetch count; `ERR_ABORTED` without a route abort ignored                               | Regression unit test with the real trace lines                                         |
| 9   | 2026-12-04 | AI provider                           | GitHub Models as a free, keyless provider                                               | GitHub docs: retired on 2026-07-30; the old URL returns plain-text "OK"                                                                               | Rejected; the user chose Claude, with Gemini and Azure as alternatives (Gemini used in CI)                         | Retirement notice; endpoint probe                                                      |
| 10  | 2026-12-04 | Claude request                        | `temperature: 0` on every provider                                                      | Claude API 2026-10-21 rejects `temperature` with HTTP 400                                                                                             | Modified: omitted for Claude; Bearer auth                                                                          | Unit test asserts `temperature` is absent                                              |
| 11  | 2026-12-04 | AI retry policy                       | 1 immediate retry, then fall back                                                       | Run 47379764232: Gemini 503 on both attempts; the audit log had no provider text                                                                      | Modified: 3 attempts with 3 s / 8 s backoff (or `Retry-After`), provider error text logged, 240 s budget           | Unit tests; run 47381113442                                                            |
| 12  | 2026-12-04 | AI model fallback                     | Retry one model 3 times                                                                 | Run 47381113442: 3 attempts over 36 s, all 503 "high demand"                                                                                          | Modified: fallback chain of free-tier models within the budget; model used is recorded                             | Unit tests; run 47382542013 produced the first AI verdict                              |
| 13  | 2026-12-07 | AI call order                         | Calls in report order, each starting from the primary model                             | FI-02 run 47807727747: budget spent on flaky AE-01 and AE-11; the injected failure got no AI hypothesis and the wrong action (P5)                     | Modified (PR #4): diff-explained failures first, sticky fallback model, injected-route action                      | Run 47810484793: the failed test analysed first; later calls about 1.5 s each          |
| 14  | 2026-12-07 | Site HTTP 503 handling (A22)          | Targeted recovery: retry `goto` and GET API calls up to 2 times on the 503 page         | Human reviewer: the assignment requires restrained retries (s.4), no repairs without evidence (s.13) and an honest flaky/retry rate (s.14)            | **Rejected by the human.** No test change; 503s stay visible, CI keeps 1 retry, RCA classifies them                | Run 47810484793: attempt 1 failed on a 503 (RCA 0.80), attempt 2 passed                |
| 15  | 2026-12-07 | RCA owner for injected routes         | Injected route fault owned by `infra` (from the category)                               | FI-02 run 47842264452 would route a test-code fault to the infrastructure team                                                                        | Modified (PR #5): owner `test`                                                                                     | Unit test; 37/37                                                                       |
| 16  | 2026-12-07 | FI-01 repair wording (P1)             | Expect the observed `Rs. 12500`                                                         | Hard-coding the observed value removes the oracle and would hide a real pricing bug                                                                   | Modified: restore `expectedLine(first, quantity)` (API price × quantity)                                           | Run 47844414229: both AE-12 tests passed on the first attempt                          |
| 17  | 2026-12-07 | RCA actions for site 503s (P3, P4)    | "Check backend/server logs", "ensure the service container is healthy"                  | The public site's backend is not accessible to the QA team                                                                                            | Rejected; the action that applies is A22 (re-run, track availability). Not yet enforced in code (see limitations)  | Re-runs of the same commit passed (47810484793, 47844414229, 47844433644, 47844475517) |
| 18  | 2026-12-09 | FI-03 RCA record (P6)                 | Rules: `TEST_SCRIPT_DEFECT`, "the locator code changed"; AI: `TIMING_OR_FLAKINESS`      | No locator changed; the diff adds a delaying route. Local 5 of 5 flaky; the failure starts at a 12–14 s delay against the 15 s wait                   | Proposed: accept the AI hypothesis; repair removes the delay, no timeout raised (pending sign-off, section 7)      | Run 48282424221: AE-11 passed on the first attempt                                     |

## 6. Known AI limitations observed

- The model sometimes gives one alternative although the system prompt requires at least two (P1; AE-06, AE-21 and one AE-08 record in the normal run). The AI alternatives replace the deterministic ones, which always list two or more, so these published records show only one. Possible follow-up: keep the deterministic alternatives when the AI returns fewer than two.
- The model reports higher confidence than the rubric (0.95 against 0.90 / 0.75). The policy caps it, so this has no effect on the record.
- For site 503s the model recommends backend actions the team cannot take (row 17). The AI wording replaces the deterministic action in the record, so a reviewer must read it critically. Possible follow-up: keep the deterministic action for `ENVIRONMENT_OR_NETWORK`.
- Provider latency follows the provider's own load and reached 148.7 s per call during overloads. The 240 s budget and the call order (row 13) limit the impact.
- The deterministic rules have no case for a route that **delays** a response (FI-03). They matched "element wait timed out + test code changed" and wrote a wrong locator symptom. The AI was right, and because they disagreed the record went to review as `UNKNOWN` instead of publishing the wrong text. Possible follow-up: classify "delaying route + wait timeout" as `TIMING_OR_FLAKINESS`.
- Redaction is deliberately aggressive: CI runner paths are shown as `/<token>.spec.ts`. This is safe, and the repo-relative path is still given on the "error location" line.

## 7. Human sign-off

| Item                                   | Reviewer         | Decision                      | Date       |
| -------------------------------------- | ---------------- | ----------------------------- | ---------- |
| Review decisions for P1–P5 (section 4) | Aiman Nasir (QA) | Approved: reviewed and agreed | 2026-12-08 |
| Decision log rows 15–17 (section 5)    | Aiman Nasir (QA) | Approved: reviewed and agreed | 2026-12-08 |
| P6 review and decision log row 18      |                  |                               |            |
