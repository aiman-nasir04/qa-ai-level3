import type { Locator, Page } from '@playwright/test';

/** "Added!" modal shown after adding a product to the cart. */
export class CartModal {
  readonly root: Locator;
  readonly viewCartLink: Locator;
  readonly continueShoppingButton: Locator;

  constructor(readonly page: Page) {
    this.root = page.locator('#cartModal');
    this.viewCartLink = this.root.getByRole('link', { name: 'View Cart' });
    this.continueShoppingButton = this.root.getByRole('button', { name: 'Continue Shopping' });
  }
}
