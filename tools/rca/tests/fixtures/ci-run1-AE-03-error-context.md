# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: ui/auth.spec.ts >> Authentication >> AE-03 N-01 an unknown email is rejected and no session is created
- Location: tests/ui/auth.spec.ts:78:3

# Error details

```
TimeoutError: locator.fill: Timeout 15000ms exceeded.
Call log:
  - waiting for getByTestId('login-email')

```

# Page snapshot

```yaml
- generic [active] [ref=e1]:
    - heading "This website is under heavy load (queue full)" [level=2] [ref=e2]
    - paragraph [ref=e3]: We're sorry, too many people are accessing this website at the same time. We're working on this problem. Please try again later.
```

# Test source

```ts
  1  | import type { Locator, Page } from '@playwright/test';
  2  | import { BasePage } from './BasePage';
  3  |
  4  | /** `/login` hosts both the login form and the first step of signup. */
  5  | export class LoginPage extends BasePage {
  6  |   readonly loginHeading: Locator;
  7  |   readonly loginEmail: Locator;
  8  |   readonly loginPassword: Locator;
  9  |   readonly loginButton: Locator;
  10 |   readonly loginError: Locator;
  11 |   readonly signupHeading: Locator;
  12 |   readonly signupName: Locator;
  13 |   readonly signupEmail: Locator;
  14 |   readonly signupButton: Locator;
  15 |   readonly signupError: Locator;
  16 |
  17 |   constructor(page: Page) {
  18 |     super(page, '/login');
  19 |     this.loginHeading = page.getByRole('heading', { name: 'Login to your account' });
  20 |     this.loginEmail = page.getByTestId('login-email');
  21 |     this.loginPassword = page.getByTestId('login-password');
  22 |     this.loginButton = page.getByTestId('login-button');
  23 |     this.loginError = page.getByText('Your email or password is incorrect!');
  24 |     this.signupHeading = page.getByRole('heading', { name: 'New User Signup!' });
  25 |     this.signupName = page.getByTestId('signup-name');
  26 |     this.signupEmail = page.getByTestId('signup-email');
  27 |     this.signupButton = page.getByTestId('signup-button');
  28 |     this.signupError = page.getByText('Email Address already exist!');
  29 |   }
  30 |
  31 |   async login(email: string, password: string): Promise<void> {
> 32 |     await this.loginEmail.fill(email);
     |                           ^ TimeoutError: locator.fill: Timeout 15000ms exceeded.
  33 |     await this.loginPassword.fill(password);
  34 |     await this.loginButton.click();
  35 |   }
  36 |
  37 |   async startSignup(name: string, email: string): Promise<void> {
  38 |     await this.signupName.fill(name);
  39 |     await this.signupEmail.fill(email);
  40 |     await this.signupButton.click();
  41 |   }
  42 | }
  43 |
```
