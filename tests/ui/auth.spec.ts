import { test, expect } from '../../src/fixtures';
import { expectApiCode } from '../../src/api/assertions';
import { UserDetailResponseSchema } from '../../src/api/schemas';
import { expectedUserDetail } from '../../src/data/userDetail';
import { LoginPage } from '../../src/pages/LoginPage';
import { AccountStatusPage, SignupPage } from '../../src/pages/SignupPage';

test.describe('Authentication', () => {
  test(
    'AE-01 a new user registers through the UI, the profile is persisted, and the account can be deleted',
    { tag: ['@P0', '@AE-01', '@auth'] },
    async ({ page, api, userFactory, cleanup }) => {
      const user = userFactory.build();
      // Tracked before the UI creates it, so teardown removes it even if a later step fails.
      cleanup.trackAccount(user);
      const loginPage = new LoginPage(page);
      const { header } = loginPage;
      const status = new AccountStatusPage(page);

      await loginPage.goto();
      await loginPage.startSignup(user.name, user.email);

      const signupPage = new SignupPage(page);
      await expect(signupPage.accountInfoHeading, '[AE-01][P0] account information step is shown').toBeVisible();
      await signupPage.fillAccountInformation(user);
      await signupPage.createAccount();

      await expect(status.accountCreatedHeading, '[AE-01][P0] account creation is confirmed').toHaveText(
        'Account Created!',
      );
      await status.continueButton.click();
      await expect(header.loggedInUserName, '[AE-01][P0] the new user is logged in').toHaveText(user.name);

      const detail = await api.getUserDetailByEmail(user.email);
      expectApiCode(detail, { code: 200 }, '[AE-01][P0][API-14]');
      expect(detail.as(UserDetailResponseSchema).user, '[AE-01][P0] API 14 stores every submitted field').toMatchObject(
        expectedUserDetail(user),
      );

      await header.deleteAccountLink.click();
      await expect(status.accountDeletedHeading, '[AE-01][P0] account deletion is confirmed').toHaveText(
        'Account Deleted!',
      );
      expectApiCode(await api.getUserDetailByEmail(user.email), { code: 404 }, '[AE-01][P0] deleted account is gone');
    },
  );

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

  test(
    'AE-03 N-01 an unknown email is rejected and no session is created',
    { tag: ['@P0', '@AE-03', '@negative', '@auth'] },
    async ({ page, api, userFactory }) => {
      const stranger = userFactory.build();
      const loginPage = new LoginPage(page);

      await loginPage.goto();
      await loginPage.login(stranger.email, stranger.password);

      await expect(loginPage.loginError, '[AE-03][P0] invalid-credentials error is shown').toBeVisible();
      await expect(page, '[AE-03][P0] user stays on the login page').toHaveURL(/\/login$/);
      await expect(loginPage.header.loggedInAs, '[AE-03][P0] no session is created').toBeHidden();
      expectApiCode(
        await api.verifyLogin({ email: stranger.email, password: stranger.password }),
        { code: 404, message: 'User not found!' },
        '[AE-03][P0][API-07] API agrees the user does not exist',
      );
    },
  );

  test(
    'AE-03 N-02 a valid email with the wrong password is rejected and no session is created',
    { tag: ['@P0', '@AE-03', '@negative', '@auth'] },
    async ({ page, api, registeredUser }) => {
      const wrongPassword = `${registeredUser.password}-wrong`;
      const loginPage = new LoginPage(page);

      await loginPage.goto();
      await loginPage.login(registeredUser.email, wrongPassword);

      await expect(loginPage.loginError, '[AE-03][P0] invalid-credentials error is shown').toBeVisible();
      await expect(loginPage.header.loggedInAs, '[AE-03][P0] no session is created').toBeHidden();
      expectApiCode(
        await api.verifyLogin({ email: registeredUser.email, password: wrongPassword }),
        { code: 404, message: 'User not found!' },
        '[AE-03][P0] API rejects the wrong password (A9)',
      );
    },
  );

  test(
    'AE-04 N-03 signing up with an existing email is refused and the existing account is unchanged',
    { tag: ['@P1', '@AE-04', '@negative', '@auth'] },
    async ({ page, api, registeredUser }) => {
      const loginPage = new LoginPage(page);

      await loginPage.goto();
      await loginPage.startSignup('Duplicate Attempt', registeredUser.email);

      await expect(loginPage.signupError, '[AE-04][P1] duplicate-email error is shown').toBeVisible();
      await expect(
        new SignupPage(page).accountInfoHeading,
        '[AE-04][P1] user never reaches the account information step',
      ).toBeHidden();
      await expect(loginPage.header.loggedInAs, '[AE-04][P1] no session is created').toBeHidden();

      const detail = (await api.getUserDetailByEmail(registeredUser.email)).as(UserDetailResponseSchema).user;
      expect(detail.name, '[AE-04][P1] the existing account was not overwritten').toBe(registeredUser.name);
    },
  );
});
