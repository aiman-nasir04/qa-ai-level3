import { test as base, expect, type Page } from '@playwright/test';
import { env } from '../../config/env';
import { AutomationExerciseApi } from '../api/AutomationExerciseApi';
import { buildUser } from '../data/dataFactory';
import type { UserAccount } from '../data/types';
import { LoginPage } from '../pages/LoginPage';
import { blockThirdPartyAds } from './adBlock';

/** Per-worker sequence so each generated user in a worker is distinct. */
let userSequence = 0;
const CLEANUP_ATTEMPTS = 3;

export interface UserFactory {
  /** Builds unique, unregistered user data. Call `cleanup.trackAccount` if the test registers it. */
  build(overrides?: Partial<UserAccount>): UserAccount;
}

export interface AccountCleanup {
  /** Registers an account for deletion in teardown, including when the test fails. */
  trackAccount(user: Pick<UserAccount, 'email' | 'password'>): void;
}

interface Fixtures {
  api: AutomationExerciseApi;
  userFactory: UserFactory;
  cleanup: AccountCleanup;
  /** A fresh account created via API 11 and deleted via API 12 after the test. */
  registeredUser: UserAccount;
  /** A page already logged in as `registeredUser`. */
  loggedInPage: Page;
}

export const test = base.extend<Fixtures>({
  context: async ({ context }, use) => {
    if (env.blockAds) await blockThirdPartyAds(context);
    await use(context);
  },

  api: async ({ request }, use) => {
    await use(new AutomationExerciseApi(request));
  },

  userFactory: async ({}, use, testInfo) => {
    await use({
      build: (overrides) => buildUser(env.runId ?? 'local', testInfo.workerIndex, ++userSequence, overrides),
    });
  },

  cleanup: async ({ api }, use, testInfo) => {
    const accounts: Array<Pick<UserAccount, 'email' | 'password'>> = [];
    await use({ trackAccount: (user) => accounts.push({ email: user.email, password: user.password }) });

    for (const account of accounts) {
      let status = 'not attempted';
      // Teardown retries only transient failures (heavy-load 503 page, network), never business codes (A22).
      for (let attempt = 1; attempt <= CLEANUP_ATTEMPTS; attempt++) {
        try {
          const response = await api.deleteAccount(account.email, account.password);
          if (response.responseCode === 200) status = 'deleted';
          else if (response.responseCode === 404) status = 'already-absent';
          else status = `unexpected responseCode ${response.responseCode}: ${response.message ?? ''}`;
          break;
        } catch (error) {
          status = `error after ${attempt} attempt(s): ${(error as Error).message}`;
          if (attempt < CLEANUP_ATTEMPTS) await new Promise((resolve) => setTimeout(resolve, attempt * 2_000));
        }
      }
      if (status !== 'deleted' && status !== 'already-absent') status = `LEAKED - ${status}`;
      // Logged as an annotation so cleanup evidence is visible in HTML/JSON reports. No passwords are logged.
      testInfo.annotations.push({ type: 'cleanup', description: `${account.email} -> ${status}` });
    }
  },

  registeredUser: async ({ api, userFactory, cleanup }, use) => {
    const user = userFactory.build();
    // Tracked before creation so a partially successful create is still cleaned up.
    cleanup.trackAccount(user);
    const response = await api.createAccount(user);
    expect(response.responseCode, `[fixture] createAccount for ${user.email}: ${response.message}`).toBe(201);
    await use(user);
  },

  loggedInPage: async ({ page, registeredUser }, use) => {
    const loginPage = new LoginPage(page);
    await loginPage.goto();
    await loginPage.login(registeredUser.email, registeredUser.password);
    await expect(loginPage.header.loggedInUserName, '[fixture] login succeeded').toHaveText(registeredUser.name);
    await use(page);
  },
});

export { expect };
