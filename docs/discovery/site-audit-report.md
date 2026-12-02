# Site Audit and Discovery Report — Automation Exercise

| Field             | Value                                                                                                                                                                  |
| ----------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| System under test | https://automationexercise.com (third-party public practice site)                                                                                                      |
| Audit date        | 2026-11-20                                                                                                                                                             |
| Method            | Read-only UI discovery with headless Playwright (Chromium 157), using [`tools/audit/site-audit.mjs`](../../tools/audit/site-audit.mjs). The API was checked with curl. |
| Test data         | One disposable API account (`qa_audit_<epoch>@example.test`), created and **deleted** during the audit; deletion was verified with API 14.                             |
| Traffic           | Single session, sequential requests, and no load.                                                                                                                      |

> The VS Code integrated browser connected for the home page only and then disconnected. The rest of the audit used headless Playwright, which uses the same engine as the test suite.

---

## 1. Navigation and functional areas

The top menu contains Home `/`, Products `/products`, Cart `/view_cart`, Signup / Login `/login`, Test Cases `/test_cases`, API Testing `/api_list`, Video Tutorials (external YouTube link), and Contact us `/contact_us`.

| Area      | Page(s)                                               | Observed                                                                                            |
| --------- | ----------------------------------------------------- | --------------------------------------------------------------------------------------------------- |
| Auth      | `/login`                                              | The login and signup forms are on the same page.                                                    |
| Catalog   | `/products`, `/product_details/{id}`                  | 34 products. The sidebar has categories Women, Men, and Kids, and 8 brands.                         |
| Search    | `/products?search=top`                                | Returns 14 cards with the heading "Searched Products".                                              |
| Category  | `/category_products/1`                                | "Women - Dress Products" shows 3 cards.                                                             |
| Brand     | `/brand_products/Polo`                                | "Brand - Polo Products" shows 6 cards. The sidebar count is also 6.                                 |
| Cart      | `/view_cart`                                          | Table `#cart_info_table`. A new session starts with an empty cart.                                  |
| Checkout  | `/checkout`                                           | Contains Address Details, delivery and billing addresses, Review Your Order, and Total Amount.      |
| Ancillary | `/contact_us`, footer subscription, recommended items | The contact form includes a file upload. The subscription form appears in the footer on every page. |

Sidebar brand counts: Polo 6, H&M 5, Madame 5, Mast & Harbour 3, Babyhug 4, Allen Solly Junior 3, Kookie Kids 3, Biba 5.

## 2. Locator inventory (for the locator policy)

| Page            | Stable hooks found                                                                                         |
| --------------- | ---------------------------------------------------------------------------------------------------------- |
| Login           | `data-qa`: `login-email`, `login-password`, `login-button`, `signup-name`, `signup-email`, `signup-button` |
| Contact         | `data-qa`: `name`, `email`, `subject`, `message`, `submit-button`                                          |
| Checkout        | `data-qa`: `checkout-info`                                                                                 |
| Products        | `#search_product`, `#submit_search`                                                                        |
| Product details | `#quantity`, `#product_id`; review form fields `#name`, `#email`, `#review`, `#button-review`              |
| Footer          | `#susbscribe_email` (sic — the id contains a typo), `#subscribe`                                           |
| Modals          | `#cartModal` (shows "Added!", View Cart, and Continue Shopping), `#checkoutModal`                          |

**Accessibility finding:** nearly every input lacks a `<label>` or `aria-label`. For example, the login page has 5 unlabelled inputs and the contact page has 7. This means `getByLabel` will not work.

**Locator strategy:**

1. `getByRole`, using button or link names and headings.
2. `data-qa` attributes, mapped with `testIdAttribute: 'data-qa'` so tests can call `getByTestId`.
3. Element ids.
4. Scoped CSS, as a documented exception.

Any CSS exceptions will be listed in `skills/playwright.md`.

## 3. Cart and checkout behavior

| Check                                                      | Result                                                                                                                                                                                                                             |
| ---------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Add Blue Top with quantity 4 from the product details page | The `#cartModal` modal appears with the text "Your product has been added to cart."                                                                                                                                                |
| Cart line after adding                                     | Blue Top, Rs. 500, quantity 4, line total **Rs. 2000** (500 × 4). The arithmetic is correct.                                                                                                                                       |
| Anonymous user clicks Proceed To Checkout                  | The `#checkoutModal` modal says "Register / Login account to proceed on checkout."                                                                                                                                                 |
| Anonymous direct request to `/checkout`                    | Returns HTTP 200 and still renders the Address Details and Total Amount sections. There is **no redirect** to login. This is recorded as an observation, not a defect. The oracle for AE-15 will use the modal flow from the cart. |

## 4. API behavior (all 14 published endpoints)

**Key oracle rule:** the HTTP status is almost always **200**. The real outcome is the `responseCode` field in the JSON body. Tests must assert **both** values.

| API | Request                                                       | HTTP | Body `responseCode` / message                                                                 |
| --- | ------------------------------------------------------------- | ---- | --------------------------------------------------------------------------------------------- |
| 1   | `GET /api/productsList`                                       | 200  | 200; 34 products                                                                              |
| 2   | `POST /api/productsList`                                      | 200  | 405 "This request method is not supported."                                                   |
| 3   | `GET /api/brandsList`                                         | 200  | 200; 34 entries (one per product; brands repeat)                                              |
| 4   | `PUT /api/brandsList`                                         | 200  | 405 "This request method is not supported."                                                   |
| 5   | `POST /api/searchProduct` with `search_product=top`           | 200  | 200; 14 products, matching the UI                                                             |
| 6   | `POST /api/searchProduct` with no parameter                   | 200  | 400 "Bad request, search_product parameter is missing in POST request."                       |
| —   | Search with no matching results (`zzqxnotexist`)              | 200  | 200; `products: []`                                                                           |
| 7   | `POST /api/verifyLogin` with an unknown user                  | 200  | 404 "User not found!"                                                                         |
| 8   | `POST /api/verifyLogin` without `email`                       | 200  | 400 "Bad request, email or password parameter is missing in POST request."                    |
| 9   | `DELETE /api/verifyLogin`                                     | 200  | 405 "This request method is not supported."                                                   |
| 10  | `POST /api/verifyLogin` with valid credentials                | 200  | 200 "User exists!"                                                                            |
| 10b | `POST /api/verifyLogin` with a valid email and wrong password | 200  | 404 "User not found!" (same response as an unknown user)                                      |
| 11  | `POST /api/createAccount`                                     | 200  | **201** "User created!"                                                                       |
| 11b | Repeat `createAccount` with the same email                    | 200  | 400 "Email already exists!"                                                                   |
| 12  | `DELETE /api/deleteAccount`                                   | 200  | 200 "Account deleted!"                                                                        |
| 13  | `PUT /api/updateAccount`                                      | 200  | 200 "User updated!"                                                                           |
| 14  | `GET /api/getUserDetailByEmail?email=`                        | 200  | 200 with a `user` object; 404 for unknown or deleted users; 400 when the parameter is missing |

**Data formats:**

- POST and PUT requests take **form-encoded** parameters. A JSON body produced **HTTP 400**. That check was sent from PowerShell, which may have mangled the quotes, so it needs to be re-verified with a typed client.
- Prices are strings such as `"Rs. 500"`, so tests need a parser that turns them into numbers.
- In API 14, `user` fields use snake_case (`first_name`, `birth_day`). The create request uses `firstname` and `birth_date`, so the field names do not match.
- **Search behavior:** results for "top" include _Little Girls Mr. Panda Shirt_ and _Colour Blocked Shirt – Sky Blue_. Their names do not contain "top", so the match probably comes from the category (Tops). The oracle must be "name **or** category matches", not "name contains".

## 5. Non-functional observations and test risks

| #   | Observation                                                                                                                                                                                                  | Impact on automation                                          | Mitigation                                                                                                                                      |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| R1  | Google AdSense, DoubleClick, Funding Choices (consent), and the reCAPTCHA iframe load on most pages; 0–3 ad slots and 0–3 iframes per page. Ad iframes can be added to the page or stop loading at any time. | Overlays or vignettes can intercept clicks; network noise     | Block ad domains in a test fixture (`page.route`) and document this. Do not use `force: true`.                                                  |
| R2  | Every page logs 3–4 "Mixed Content" console errors (`http://fonts.googleapis.com`).                                                                                                                          | Third-party noise in console evidence                         | The RCA classifier must treat these as a known baseline, not as failure evidence.                                                               |
| R3  | Failed requests to `fonts.googleapis.com`, `pagead2.googlesyndication.com`, and occasionally some `automationexercise.com` resources.                                                                        | Can lead to a false `ENVIRONMENT_OR_NETWORK` classification   | Keep a list of known-noise hosts; flag failed requests to the site's own domain separately.                                                     |
| R4  | Load time was usually 0.7–1.7 s, but the home and contact pages took 3.9–5.9 s. `curl` to the home page took 3.8 s.                                                                                          | Timeout risk on slow runs                                     | Use web-first assertions with default timeouts. Never use fixed sleeps.                                                                         |
| R5  | Login and signup share a page; modals appear after add-to-cart and checkout.                                                                                                                                 | Strict-mode locator collisions                                | Scope locators to the relevant form or modal.                                                                                                   |
| R6  | `/checkout` renders without authentication.                                                                                                                                                                  | Oracle ambiguity                                              | Document it in the assumptions log, test the user-facing flow, and do not raise a defect.                                                       |
| R7  | Public shared site: user and data volumes are unknown, and other testers may change the catalog.                                                                                                             | Data drift                                                    | Make assertions relative to the API catalog (AE-24), use unique accounts, and avoid hard-coding counts unless they are checked against the API. |
| R8  | Wrong password and unknown user return the same 404.                                                                                                                                                         | No user enumeration (good), but cases cannot be distinguished | The invalid-login oracle is "404 User not found!" for both cases.                                                                               |

## 6. Assumptions to carry into the test strategy

- A1: The site is a **practice** environment. Payment is simulated, and only dummy card data will be used.
- A2: The catalog, brands, and prices may change. The live API is the source of truth for expected values.
- A3: API outcome = `responseCode` in the body. A 200 HTTP status alone is not a pass.
- A4: A search match includes category matches (for example, "Tops" matches shirts filed under Tops).
- A5: Cart line total = unit price × quantity. There is no tax or shipping, because none is displayed. This must be confirmed again at checkout.
- A6: Ad and consent domains are third-party dependencies. Blocking them in tests is a test-environment control, not a change to the product.
- A7: An account is created through the API (API 11) for tests that need a pre-existing user. The UI signup is tested in AE-01 only. Every account is deleted in fixture teardown.

## 7. Coverage feasibility (preliminary)

All AE-01 to AE-24 scenarios look automatable. The required API checks are well covered: the 14 endpoints above provide more than 8 distinct positive and negative assertions. Invoice download (AE-17), review (AE-18), contact upload (AE-19), and full checkout (AE-15/16) need an authenticated session. They will be verified in Phase 2; this audit did not submit any forms with personal data.

## 8. Not yet verified (next steps)

- Invoice download format and content after placing an order.
- The contact-form upload with its `alert()` confirm dialog.
- Recommended-items carousel behavior.
- Whether ad vignettes appear in headless mode in CI.
- JSON request bodies, which need to be tested again with a typed client.
