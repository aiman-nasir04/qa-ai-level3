# Risk Matrix

**Scales:** likelihood (L) and impact (I) are each rated 1–3, and **Risk = L × I**.

- Priority: **P0** for a risk of 6–9, or any journey that blocks revenue or account access. **P1** for 3–4. **P2** for 1–2.
- Impact is the business impact if the feature were broken in a real store.
- Likelihood reflects how complex and changeable the feature is, plus what the [site audit](discovery/site-audit-report.md) observed.

| Area                   | Risk description                                                       | L   | I   | Score | Priority | Scenarios                  | Mitigation in tests                                                               |
| ---------------------- | ---------------------------------------------------------------------- | --- | --- | ----- | -------- | -------------------------- | --------------------------------------------------------------------------------- |
| Checkout and order     | Order cannot be placed; totals or addresses wrong; invoice missing     | 3   | 3   | 9     | P0       | AE-15, AE-16, AE-17        | End-to-end journey; arithmetic and field-level address oracle; invoice file check |
| Cart                   | Wrong quantity or total; lost items; removal fails; cart lost on login | 3   | 3   | 9     | P0       | AE-11, AE-12, AE-13, AE-14 | Calculation oracle; check cart state after each transition                        |
| Authentication         | Valid users cannot log in; session not ended on logout                 | 2   | 3   | 6     | P0       | AE-02, AE-03               | Session-indicator assertions before and after; negative credentials               |
| Registration           | New customers cannot register                                          | 2   | 3   | 6     | P0       | AE-01                      | Full UI signup, then verify the account through API 14                            |
| Catalogue and search   | Products missing or wrong; search returns irrelevant or missing items  | 2   | 3   | 6     | P0       | AE-06, AE-07, AE-24        | Compare the UI with the API                                                       |
| Registration integrity | Duplicate email accepted                                               | 2   | 2   | 4     | P1       | AE-04                      | Negative UI test                                                                  |
| Search robustness      | Empty or garbage search breaks the page                                | 2   | 2   | 4     | P1       | AE-08                      | Zero-result and missing-parameter cases (UI and API)                              |
| Filtering              | Category or brand filters show the wrong products                      | 2   | 2   | 4     | P1       | AE-09, AE-10               | Compare filtered results with the API catalogue grouped by brand or category      |
| Account API            | Create, read, update or delete inconsistent                            | 2   | 2   | 4     | P1       | AE-05, AE-22, AE-23        | Contract and negative API checks                                                  |
| Engagement             | Review or contact submission fails                                     | 2   | 2   | 4     | P1       | AE-18, AE-19               | Success-message oracle; file upload; dialog handling                              |
| Marketing              | Subscription or recommendations fail                                   | 1   | 2   | 2     | P2       | AE-20, AE-21               | Success message; add-to-cart from the carousel                                    |

## Cross-cutting test risks

These come from the audit, §5.

| ID  | Risk                                                       | L   | I   | Response                                                    |
| --- | ---------------------------------------------------------- | --- | --- | ----------------------------------------------------------- |
| T1  | Ad or consent overlays intercept clicks                    | 3   | 2   | Block ad hosts in the context (A6); never force clicks      |
| T2  | Slow pages (4–6 s) cause timeouts                          | 2   | 2   | Web-first assertions; navigation timeout of 45 s; no sleeps |
| T3  | Shared public data drifts                                  | 2   | 2   | Use the API as the runtime oracle; avoid hard-coded counts  |
| T4  | Parallel tests collide on accounts                         | 2   | 3   | Unique user for each test; cleanup in teardown              |
| T5  | Third-party console and network noise misleads RCA         | 3   | 2   | Known-noise baseline in `skills/rca.md`                     |
| T6  | Leakage of secrets or personal data into traces or prompts | 1   | 3   | Dummy data only; secrets only in CI; sanitisation before AI |
