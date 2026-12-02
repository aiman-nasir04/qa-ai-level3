import type { Locator, Page } from '@playwright/test';

/** Top navigation bar. Scoped to `.shop-menu` because several page sections reuse the same link names. */
export class Header {
  readonly menu: Locator;
  readonly homeLink: Locator;
  readonly productsLink: Locator;
  readonly cartLink: Locator;
  readonly signupLoginLink: Locator;
  readonly logoutLink: Locator;
  readonly deleteAccountLink: Locator;
  readonly contactUsLink: Locator;
  readonly loggedInAs: Locator;
  readonly loggedInUserName: Locator;

  constructor(readonly page: Page) {
    this.menu = page.locator('.shop-menu');
    this.homeLink = this.menu.getByRole('link', { name: 'Home' });
    this.productsLink = this.menu.getByRole('link', { name: /Products/ });
    this.cartLink = this.menu.getByRole('link', { name: 'Cart' });
    this.signupLoginLink = this.menu.getByRole('link', { name: 'Signup / Login' });
    this.logoutLink = this.menu.getByRole('link', { name: 'Logout' });
    this.deleteAccountLink = this.menu.getByRole('link', { name: 'Delete Account' });
    this.contactUsLink = this.menu.getByRole('link', { name: 'Contact us' });
    this.loggedInAs = this.menu.getByText('Logged in as');
    this.loggedInUserName = this.loggedInAs.locator('b');
  }

  async logout(): Promise<void> {
    await this.logoutLink.click();
  }
}
