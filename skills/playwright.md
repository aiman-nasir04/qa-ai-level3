# Skill: Playwright Engineering

> Draft v0.1 (Phase 1). Used by the **Automation authoring agent** and the **Review skill**. Code is accepted only after PR review and a passing CI gate (type check, lint and tests).

## 1. Locator policy (in order of preference)

1. **Role and name:** `getByRole('button', { name: 'Add to cart' })`, `getByRole('heading', { name: … })`
2. **Test ID:** `getByTestId('login-email')`. The config sets `testIdAttribute: 'data-qa'`, which the site provides on its login, signup, contact and checkout pages.
3. **Visible text:** `getByText('Proceed To Checkout')`, for elements with no role.
4. **Stable id or attribute:** `#search_product`, `#quantity`, `#cartModal`
5. **Scoped CSS:** only as a documented exception (below).

`getByLabel` is **not usable**: most inputs have no `<label>` (A11).

**Approved CSS exceptions**

| Locator                                                       | Reason                                                                                                                            |
| ------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| `.shop-menu`                                                  | Scopes header links; link names are reused elsewhere on the page.                                                                 |
| `.features_items .product-image-wrapper`, `.productinfo p/h2` | Product cards have no role or test ID; each name and price is repeated in a hover overlay, so reads are scoped to `.productinfo`. |
| `.product-information`, `span > span`                         | Product details block; the price has no semantic hook.                                                                            |
| `#cart_info_table tbody tr`, `.cart_*` cells                  | The cart table has no row or cell roles with useful names.                                                                        |

Any new exception must be added to this table with a reason, in the same PR.

## 2. Synchronisation

- Use **web-first assertions** (`await expect(locator).toHaveText(...)`) and auto-waiting actions only.
- **Forbidden:** `waitForTimeout`, `force: true`, `waitUntil: 'networkidle'`, raising timeouts to make a test pass. ESLint enforces all four.
- Use `page.waitForEvent('download')` or `'dialog'` for downloads and dialogs, registered **before** the triggering action.

## 3. Fixtures and isolation

- Import `test` and `expect` from `src/fixtures`, never directly from `@playwright/test`, so ad blocking and cleanup always apply.
- Use `registeredUser` for any test that needs an existing account. It is created through API 11 and deleted through API 12 in teardown.
- Use `userFactory.build()` plus `cleanup.trackAccount(user)` **before** a UI signup, so the account is deleted even if the test fails.
- No module-level mutable state shared between tests. No reliance on test order. The suite runs with `fullyParallel: true`.

## 4. Assertions

- Prefix every assertion message with `[AE-xx][Px]` and a short business statement. This drives traceability and RCA.
- Prefer oracles from the API, fixtures or calculations over hard-coded literals. Literals are allowed for documented UI copy only.
- Assert **both** HTTP status and `responseCode` for APIs, using `expectApiCode`.
- Validate API bodies with Zod (`response.as(Schema)`). A schema mismatch is a test failure with a readable diff.
- Compare collections as sorted arrays or sets, not by position, unless order is part of the requirement.

## 5. API patterns

- Use `AutomationExerciseApi`, which wraps `APIRequestContext` (requests appear in traces), sends form-encoded bodies and doesn't fail on status codes by itself.
- Add each new endpoint as a typed method with a JSDoc reference to its published API number.

## 6. Tracing and evidence

- Config: `trace: 'retain-on-failure'`, `screenshot: 'only-on-failure'`, `video: 'retain-on-failure'`, plus JSON (`reports/results.json`) and JUnit (`reports/junit.xml`) reports.
- Never attach passwords, card data or full page dumps. Cleanup status is attached as a `cleanup` annotation.

## 7. Tags

`@smoke`, `@P0`, `@P1`, `@P2`, `@AE-xx`, `@API-xx`, `@negative`, plus one area tag: `@auth`, `@catalog`, `@cart`, `@checkout`, `@ancillary` or `@api`.

## 8. Code review checklist

- [ ] Uses the locator policy; any new CSS exception is documented.
- [ ] No sleeps, forced actions, `networkidle`, `test.only`, or unexplained `test.skip`.
- [ ] Assertions are stronger than visibility for P0; each message has the scenario ID and priority.
- [ ] Test data is generated and unique; every created account is tracked for cleanup.
- [ ] No secrets, personal data or real card data in code, fixtures or attachments.
- [ ] `npm run verify` passes, and the new test passes locally at least twice.
- [ ] `docs/traceability.md` status and test location are updated.
