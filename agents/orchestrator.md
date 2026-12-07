# Agent Orchestrator

> v1.0 (Phase 3). This defines **when** each skill runs, what each agent may touch, how work is handed over, the budgets and the stop conditions. The execution orchestrator and the RCA agent are implemented in [`.github/workflows/playwright.yml`](../.github/workflows/playwright.yml) and [`tools/rca/`](../tools/rca/). The AI step runs only when `AI_API_KEY` is set (Claude by default; Gemini or Azure OpenAI via `RCA_AI_PROVIDER`) and `RCA_AI` is not `off`; otherwise the deterministic rules produce every record. The test-design, authoring, repair and reporting agents are run by a person with an AI assistant, and their decisions are logged in `docs/ai-evidence/`.

## 1. Agents and responsibilities

| Agent                  | Skill(s)                     | Trigger                                                                                          | Inputs                                            | Outputs                                                                                         | Human checkpoint                                  |
| ---------------------- | ---------------------------- | ------------------------------------------------------------------------------------------------ | ------------------------------------------------- | ----------------------------------------------------------------------------------------------- | ------------------------------------------------- |
| Test design            | `test-design.md`             | New or changed scenario; a live-defence change request                                           | Brief, risk matrix, assumptions log, traceability | Proposed traceability rows, plus missing-oracle questions                                       | Reviewer approves coverage and priorities         |
| Automation authoring   | `playwright.md`, `review.md` | An approved test-design row                                                                      | Approved row, page objects, fixtures              | A patch on a feature branch                                                                     | PR review plus the CI gate before acceptance      |
| Execution orchestrator | — (deterministic)            | PR, a daily 00:00 UTC (05:00 PKT) schedule, manual dispatch                                      | Repo at the commit SHA                            | JSON/JUnit/HTML reports, trace paths, exit status                                               | None needed. It cannot change the site or code    |
| RCA                    | `rca.md`, `review.md` §2     | Any run with failures; `if: always()` after tests                                                | Failure bundle (`reports/rca/bundle.json`)        | `rca-report.json`, `rca-report.md`, audit log entries                                           | Reviewer verifies the evidence and classification |
| Repair proposal        | `playwright.md`, `review.md` | An RCA record with confidence ≥ 0.75 and category `TEST_SCRIPT_DEFECT` or `LOCATOR_OR_UI_CHANGE` | RCA record, the relevant files                    | A minimal patch on a `repair/*` branch, plus a local or CI test result                          | Reviewer sign-off; no autonomous merge            |
| Quality reporting      | —                            | End of every run                                                                                 | Reports, RCA records, history                     | Run summary: pass rate, flaky rate, duration, RCA categories, AI confidence, recommended action | A person owns the release go/no-go decision       |

## 2. Execution flow

```
trigger (PR | schedule | dispatch)
  └─▶ Execution orchestrator: npm ci → playwright test → reports
        └─(always)─▶ RCA collect (deterministic, no AI) → bundle.json
              └─(always)─▶ RCA analyze
                    ├─ AI_API_KEY present AND trusted event ─▶ sanitise → model → schema-validate
                    └─ otherwise ─────────────────────────────▶ rule-based classification
              └─▶ Quality report + artifact upload
        └─▶ final step re-asserts the original test outcome (AI and reporting can never hide a failure)
  Human: review RCA → (optional) request Repair proposal → PR review → merge by a human
```

## 3. Tool allowlist

| Agent                  | Allowed                                                                                                                            | Forbidden                                                                                                                  |
| ---------------------- | ---------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| Test design            | Read repo docs; read public site pages                                                                                             | Writing code, running shell commands                                                                                       |
| Automation authoring   | Read and write `src/`, `tests/`, `docs/traceability.md` on a feature branch; run `npm run verify` and `npx playwright test <file>` | `.github/`, secrets, `main`, deleting files outside its scope                                                              |
| Execution orchestrator | `npm ci`, `npx playwright install`, `npx playwright test`, `npm run rca:*`                                                         | Any change to code or the site                                                                                             |
| RCA                    | Read `reports/`, `test-results/`, `git diff`, `git log`; call the model with a sanitised bundle                                    | Editing files outside `reports/rca/`, shell commands built from artifact text, network calls other than the model endpoint |
| Repair proposal        | Create `repair/<scenario>-<sha>` branches; edit the files named in the RCA record; run the isolated test                           | Merging, force-pushing, touching CI, removing assertions, raising timeouts                                                 |
| Quality reporting      | Read reports; write `reports/summary.*`                                                                                            | Anything else                                                                                                              |

## 4. Budgets and limits

| Limit               | Value                                                                                                                                                                                                                                                                                                                                                                        |
| ------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Model calls per run | ≤ 10 (one per failed test, top 10 by priority, then a summary)                                                                                                                                                                                                                                                                                                               |
| Prompt size         | ≤ about 8,000 tokens per call, sanitised snippets only                                                                                                                                                                                                                                                                                                                       |
| Model timeout       | 60 s per attempt; up to 3 attempts on 429/5xx/timeout (backoff 3 s, 8 s, or `Retry-After` ≤ 20 s); then the next fallback model (same retries) while the 240 s budget allows; then fall back to deterministic. A fallback that answers becomes the starting model for the rest of the run. Calls go first to failures the diff explains, then hard failures, then flaky ones |
| RCA stage wall time | ≤ 5 min (AI calls stop after 240 s; remaining records keep the deterministic result)                                                                                                                                                                                                                                                                                         |
| Repair attempts     | ≤ 2 patch proposals per RCA record; after that, escalate to a human                                                                                                                                                                                                                                                                                                          |
| Test retries        | CI 1, local 0 (restrained traffic)                                                                                                                                                                                                                                                                                                                                           |
| Workers             | 2                                                                                                                                                                                                                                                                                                                                                                            |

## 5. Exit and stop conditions

- **Stop and escalate** when:
  - evidence is missing, so confidence is below 0.50 (`UNKNOWN`)
  - a prompt-injection attempt is detected
  - the schema validation of model output fails twice
  - the budget is exhausted
  - the proposed fix would need forbidden actions
- **Exit normally** when every failure has an RCA record, whether AI-generated or deterministic, and the reports have been uploaded.
- **Never** set the pipeline result from AI output. The test step's own exit status is final.

## 6. Security of execution context

- AI secrets are exposed only to `schedule` and `workflow_dispatch` runs on the default branch, and to `pull_request` runs from the same repository. Fork PRs never receive secrets (`pull_request`, not `pull_request_target`).
- The workflow token uses least privilege (`contents: read`).

## 7. Audit log

Every agent action is appended to `reports/rca/audit-log.jsonl`:

```json
{
  "ts": "ISO-8601",
  "run_id": "…",
  "agent": "rca",
  "action": "rule_classify|model_call|fallback|skip|escalate",
  "input_hash": "sha256",
  "model": "claude:<model>|gemini:<model>|azure:<deployment>|none",
  "tokens_in": 0,
  "tokens_out": 0,
  "latency_ms": 0,
  "output_ref": "reports/rca/rca-report.json#/0",
  "decision": "pending_review"
}
```

Human decisions, such as accepting or rejecting an RCA or a patch, are recorded in `docs/ai-evidence/` (see `skills/review.md` §4).

Prompts are not stored, only their `input_hash`. `npm run rca:prompt` rebuilds each prompt from `bundle.json` and checks it against the hash.
