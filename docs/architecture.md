# Architecture

How the test framework, the CI pipeline and the agentic RCA stage fit together. The AI is advisory only: humans approve every repair and every merge.

## Pipeline

```mermaid
flowchart TD
    trig["Trigger: pull_request, nightly schedule (00:00 UTC), workflow_dispatch (optional --grep)"] --> verify
    verify["Job verify: npm run verify<br/>tsc, eslint, prettier, RCA unit tests"] --> tests

    subgraph job["Job test (ubuntu, Chromium, 2 workers, retries: 1)"]
        tests["npx playwright test<br/>projects: api, ui, integration<br/>(continue-on-error)"]
        tests -->|"reports/results.json<br/>trace.zip, screenshot, error-context.md"| collect
        collect["rca:collect (collect.mts)<br/>failing + flaky tests, trace network log,<br/>git diff vs base, route interceptions"]
        collect -->|reports/rca/bundle.json| rules
        rules["classify.mts: deterministic rules<br/>classification, evidence, alternatives,<br/>confidence score(), owner, severity"]
        rules --> gate{"AI_API_KEY set and<br/>RCA_AI != off?"}
        gate -->|no| report
        gate -->|yes| order["Order: diff-explained, then failed, then flaky<br/>budget: 240 s wall time, 10 calls, 8k prompt tokens"]
        order --> guard["sanitize.mts: redact emails, passwords, tokens, card data,<br/>URL queries, names; truncate; prompt-injection check (escalate, no call)"]
        guard --> llm["ai.mts: Gemini / Claude / Azure OpenAI<br/>retry with backoff, model fallback chain"]
        llm --> merge["Schema-validate (zod). Merge with the rules:<br/>disagreement or PRODUCT_DEFECT on an injected fault becomes UNKNOWN;<br/>requires_human_approval forced true"]
        llm -->|error or invalid output| report
        merge --> report["report.mts<br/>rca-report.json + .md, audit-log.jsonl"]
    end

    report --> art["Artifacts: test-results-&lt;run&gt;-&lt;attempt&gt;,<br/>playwright-report-&lt;run&gt;-&lt;attempt&gt;"]
    tests -->|outcome| failstep["Fail the job if tests failed"]
    art --> human["Human reviewer: reads RCA, checks the cited evidence,<br/>accepts / modifies / rejects, writes the repair"]
    human --> pr["Repair PR, CI re-run, human merge<br/>(no autonomous merge)"]
```

The RCA steps use `if: always()` and `continue-on-error`, so a broken RCA stage never hides the test result. The final step fails the job on test failures. RCA never changes code, never re-runs tests and never merges.

## Components

| Layer           | Location                                                                                           | Responsibility                                                                                             |
| --------------- | -------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| Tests           | [tests/api](../tests/api), [tests/ui](../tests/ui), [tests/integration](../tests/integration)      | 41 scenarios, tagged by priority (`@P0`…) and `@smoke`; traceability in [traceability.md](traceability.md) |
| Page objects    | [src/pages](../src/pages)                                                                          | Locators and flows; `BasePage.waitForPageScripts()` before script-driven widgets (A25)                     |
| API client      | [src/api](../src/api)                                                                              | Typed calls to the site's form-encoded API (A14); used as the oracle for UI checks                         |
| Fixtures / data | [src/fixtures](../src/fixtures), [src/data](../src/data)                                           | Unique test users, cleanup with retries and `LEAKED` annotation, ad blocking                               |
| CI              | [.github/workflows/playwright.yml](../.github/workflows/playwright.yml)                            | verify job, then tests, RCA and artifact upload; per-ref concurrency with cancel-in-progress               |
| RCA: collect    | [tools/rca/collect.mts](../tools/rca/collect.mts)                                                  | Builds the evidence bundle from `results.json`, traces and `git diff`                                      |
| RCA: rules      | [tools/rca/classify.mts](../tools/rca/classify.mts)                                                | Deterministic classification and confidence; works with no AI                                              |
| RCA: AI         | [tools/rca/ai.mts](../tools/rca/ai.mts), [tools/rca/sanitize.mts](../tools/rca/sanitize.mts)       | Provider config, prompt, redaction, injection detection, validation, merge policy                          |
| RCA: run        | [tools/rca/analyze.mts](../tools/rca/analyze.mts), [tools/rca/report.mts](../tools/rca/report.mts) | Call order, budgets, audit log, JSON + Markdown report                                                     |
| RCA: schema     | [tools/rca/schema.mts](../tools/rca/schema.mts)                                                    | zod schema for records and AI verdicts (`npm run rca:schema` exports JSON Schema)                          |
| Prompt replay   | [tools/rca/prompt.mts](../tools/rca/prompt.mts)                                                    | `npm run rca:prompt` rebuilds the exact prompt for a record from the bundle (sha256 matches the audit log) |
| Agent contracts | [agents/orchestrator.md](../agents/orchestrator.md), [skills/](../skills)                          | Orchestrator rules, budgets and escalation; skills for test design, Playwright, RCA and review             |

## Classifications

`PRODUCT_DEFECT`, `TEST_SCRIPT_DEFECT`, `LOCATOR_OR_UI_CHANGE`, `TEST_DATA_OR_STATE`, `ENVIRONMENT_OR_NETWORK`, `TIMING_OR_FLAKINESS`, `THIRD_PARTY_DEPENDENCY`, `UNKNOWN` (`CATEGORIES` in `schema.mts`). Confidence comes from `score()` in `classify.mts`, and any value below 0.5 becomes `UNKNOWN`. The policy is in [rca-package/README.md](rca-package/README.md#confidence-policy-from-skillsrcamd).

## Human control points

1. **Repair:** a human reads the RCA record and its cited evidence, then writes or approves the fix ([FI-01](fault-injections/FI-01.md), [FI-02](fault-injections/FI-02.md), [FI-03](fault-injections/FI-03.md)).
2. **AI suggestions:** each one is accepted, modified or rejected in the [AI evidence decision log](ai-evidence/README.md).
3. **Merge:** only the repository owner merges. Fault-injection PRs are never merged.

## Evidence trail

Every RCA call writes one `audit-log.jsonl` line: action, scenario, input sha256, model, tokens, latency, output reference. All of these are uploaded with the run artifacts. Copies of selected reports are in [rca-package/](rca-package/README.md).
