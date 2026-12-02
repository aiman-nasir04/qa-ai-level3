import { test, expect } from '../../src/fixtures';
import { LoginPage } from '../../src/pages/LoginPage';

test.describe('Authentication', () => {
  test(
    'AE-02 valid login shows the account name and logout ends the session',
    { tag: ['@smoke', '@P0', '@AE-02', '@auth'] },
    async ({ page, registeredUser }) => {
      const loginPage = new LoginPage(page);
      const { header } = loginPage;

      await loginPage.goto();
      await expect(loginPage.loginHeading, '[AE-02][P0] login form is shown').toBeVisible();
      await expect(header.loggedInAs, '[AE-02][P0] no session before login').toBeHidden();

      await loginPage.login(registeredUser.email, registeredUser.password);

      await expect(header.loggedInUserName, '[AE-02][P0] header shows the logged-in account name').toHaveText(
        registeredUser.name,
      );
      await expect(header.logoutLink, '[AE-02][P0] logout is offered to an authenticated user').toBeVisible();
      await expect(header.signupLoginLink, '[AE-02][P0] signup/login link is replaced after login').toBeHidden();

      await header.logout();

      await expect(page, '[AE-02][P0] logout returns to the login page').toHaveURL(/\/login$/);
      await expect(header.loggedInAs, '[AE-02][P0] session indicator removed after logout').toBeHidden();
      await expect(header.signupLoginLink, '[AE-02][P0] signup/login link restored after logout').toBeVisible();

      await page.goto('/', { waitUntil: 'domcontentloaded' });
      await expect(header.loggedInAs, '[AE-02][P0] session does not persist after navigation').toBeHidden();
    },
  );
});
