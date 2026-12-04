import type { Locator, Page } from '@playwright/test';

/** Footer subscription widget, present on every page. The input id has a typo on the site (`susbscribe`). */
export class Footer {
  readonly subscriptionHeading: Locator;
  readonly emailInput: Locator;
  readonly subscribeButton: Locator;
  readonly successMessage: Locator;

  constructor(readonly page: Page) {
    const footer = page.locator('footer');
    this.subscriptionHeading = footer.getByRole('heading', { name: 'Subscription' });
    this.emailInput = page.locator('#susbscribe_email');
    this.subscribeButton = page.locator('#subscribe');
    this.successMessage = page.getByText('You have been successfully subscribed!');
  }

  async subscribe(email: string): Promise<void> {
    // Submitted by page script (A25).
    await this.page.waitForLoadState('load');
    await this.emailInput.fill(email);
    await this.subscribeButton.click();
  }
}
