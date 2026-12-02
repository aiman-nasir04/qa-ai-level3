# Test Strategy — Automation Exercise (AI Level-3 QA Capstone)

| Field             | Value                                                                                                                                                  |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| System under test | https://automationexercise.com — a public, third-party practice e-commerce site with 14 published APIs                                                 |
| Version           | 0.1 (Phase 1 draft)                                                                                                                                    |
| Owner             | Aiman Nasir (accountable engineer)                                                                                                                     |
| Related           | [Risk matrix](risk-matrix.md) · [Traceability](traceability.md) · [Assumptions log](assumptions-log.md) · [Site audit](discovery/site-audit-report.md) |

## 1. Objectives

1. Show that the critical customer journeys work, with **meaningful oracles**: calculations, cross-checks between UI and API, and field-level comparisons. A visible page alone does not count as a pass.
2. Cover the published API contract, including positive and negative cases. Check both the HTTP status and the body's `responseCode`.
3. Make every test repeatable, isolated and safe to run in parallel against a shared public site.
4. Produce machine-readable evidence (JSON/JUnit, traces and screenshots) that feeds deterministic and AI-assisted RCA. A person keeps decision authority.

## 2. Scope

**In scope**

- Account lifecycle: UI signup, login/logout, duplicate and invalid cases, and API create/read/update/delete.
- Catalogue: listing, product details, search (including zero-result and empty searches), and category and brand filters.
- Cart: multiple items, quantity arithmetic, removal, and cart persistence across login.
- Checkout: address verification, simulated payment with **dummy data only**, order success and invoice download.
- Ancillary features: product review, contact form with file upload, subscription, and recommended items.
- Published APIs 1–14, and UI/API consistency.
- CI on PRs, a daily schedule and manual runs, plus RCA artifacts and controlled fault injection.

**Out of scope**, with reasons

- Security exploitation, load or stress testing, brute force and anti-bot bypass. These are forbidden by the brief and would abuse a public site.
- Real payments, and validation the site doesn't document, such as card-number rules.
- Visual pixel comparison, cross-browser matrices and mobile layouts. The site is third-party and ads make pages unstable. Chromium is the reference browser; this is a documented coverage gap.
- Video Tutorials (an external YouTube link) and the Test Cases and API list pages, which are static reference content.
- Accessibility conformance. Missing labels are recorded as an observation in the audit, §2.

## 3. Test levels and approach

| Layer       | Tooling                                                     | Purpose                                                                    | Location                  |
| ----------- | ----------------------------------------------------------- | -------------------------------------------------------------------------- | ------------------------- |
| API         | Playwright `APIRequestContext` + typed client + Zod schemas | Contract, negative and method validation, and test-data setup and teardown | `tests/api/`, `src/api/`  |
| UI          | Playwright Test, page/component objects                     | User journeys with business-level assertions                               | `tests/ui/`, `src/pages/` |
| Integration | UI + API in one test                                        | Use the API as an independent oracle for what the UI shows (AE-24)         | `tests/integration/`      |

**Test design techniques**

- Risk-based prioritisation, using the [risk matrix](risk-matrix.md).
- Equivalence partitioning and boundary values: quantity, search terms, missing parameters.
- State transitions: logged out → logged in → cart → checkout.
- Error guessing, informed by the discovery audit.

The site publishes 26 UI test cases. These are used as a **reference mapping only**; scenarios are designed independently and extend them.

## 4. Oracles

| Oracle type        | Example                                                                                                                                |
| ------------------ | -------------------------------------------------------------------------------------------------------------------------------------- |
| Independent source | The API product list is the expected value for UI listing, search and details (AE-06, AE-07, AE-24).                                   |
| Calculation        | Line total = unit price × quantity, and the order total is the sum of line totals (AE-12, AE-15).                                      |
| Fixture comparison | Delivery and billing addresses are compared field by field with the generated user (AE-16).                                            |
| Contract           | Zod schema plus `responseCode` and `message` for every API call.                                                                       |
| State              | After logout, the session indicator has gone and stays gone after navigation (AE-02). After an account is deleted, API 14 returns 404. |
| File               | The invoice download exists, is not empty and has plausible content (AE-17).                                                           |

If the site's behaviour isn't documented, the observed behaviour goes in the [assumptions log](assumptions-log.md) and is labelled as **observed**, not required. Unsupported values are not asserted.

## 5. Test data and isolation

- **Generation:** deterministic, using `src/data/dataFactory.ts`. Each user is derived from `(runId, workerIndex, sequence)`, which keeps it unique across parallel workers and retries while staying reproducible.
- **Accounts:** a fresh disposable account for every test that needs one, created through API 11. No account is shared or reused, and accounts are never mutated concurrently.
- **Cleanup:** the `cleanup` fixture deletes every tracked account through API 12 in teardown, **including when the test fails**. The result is recorded as a `cleanup` report annotation, and the evidence is in `docs/evidence/`.
- **Personal data:** only invented dummy data, using `@example.test` emails and a public dummy test card number. No real names, cards or secrets.
- **Catalogue:** read from the live API at runtime. Products, prices and counts are not hard-coded, except search terms that serve as test inputs.

## 6. Environment and execution

- Node 22 LTS in CI, Chromium, 2 workers and 1 retry in CI (none locally), to keep load on the public site low.
- Third-party ad and consent hosts are blocked inside the test browser context ([assumption A6](assumptions-log.md)). The product's own hosts are never intercepted, except during controlled fault-injection exercises.
- Tags: `@smoke`, `@P0`/`@P1`/`@P2`, `@AE-xx`, `@API-xx`, `@negative`, plus a functional area (`@auth`, `@catalog`, `@cart`, `@checkout`, `@ancillary`, `@api`).
- No fixed sleeps, forced clicks or `networkidle` waits. ESLint enforces this.

## 7. Entry and exit criteria

**Entry:** the site is reachable (home page and API 1 respond), and the type check and lint pass.

**Exit:**

- All P0 scenarios pass, or each failure has been triaged with an RCA record.
- At least 18 UI scenarios and at least 8 API assertions pass.
- The smoke subset passes 3 times in a row, or every failure is explained.
- No open `UNKNOWN` RCA records remain without a recorded human decision.

## 8. Defect and failure handling

1. Every failure is classified using the RCA categories in `skills/rca.md`.
2. Nothing on a third-party site is reported as a `PRODUCT_DEFECT` unless reproduction and API or UI evidence rule out test, data, environment and timing causes.
3. Tests are never "repaired" by removing assertions or raising timeouts without evidence.

## 9. Coverage gaps (known)

- Chromium only, and desktop viewport only.
- Payment validation is not tested, because the site doesn't specify any.
- The site is shared: other users may change the catalogue or data at any time, and tests reduce this risk by using the live API as the oracle.
- The ad-blocked test environment may differ from what real users see (ad overlays).
- Recommended items and the invoice format still need confirmation in Phase 2. See the audit, §8.
