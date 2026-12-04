import type { Locator, Page } from '@playwright/test';
import { BasePage } from './BasePage';

export interface CartLine {
  name: string;
  price: string;
  quantity: string;
  total: string;
}

/** Reads product rows (`tr#product-{id}`) of the cart table, shared by the cart and checkout pages. */
export async function readCartLines(productRows: Locator): Promise<CartLine[]> {
  const lines: CartLine[] = [];
  for (const row of await productRows.all()) {
    lines.push({
      name: (await row.locator('.cart_description h4').innerText()).trim(),
      price: (await row.locator('.cart_price').innerText()).trim(),
      quantity: (await row.locator('.cart_quantity').innerText()).trim(),
      total: (await row.locator('.cart_total').innerText()).trim(),
    });
  }
  return lines;
}

/** `/view_cart` */
export class CartPage extends BasePage {
  readonly table: Locator;
  readonly rows: Locator;
  readonly emptyCartMessage: Locator;
  readonly proceedToCheckoutButton: Locator;
  readonly checkoutModal: Locator;
  readonly checkoutModalRegisterLoginLink: Locator;

  constructor(page: Page) {
    super(page, '/view_cart');
    this.table = page.locator('#cart_info_table');
    this.rows = this.table.locator('tbody tr[id^="product-"]');
    this.emptyCartMessage = page.locator('#empty_cart').getByText('Cart is empty!');
    this.proceedToCheckoutButton = page.getByText('Proceed To Checkout');
    // Shown instead of navigating when an anonymous user proceeds to checkout (A8).
    this.checkoutModal = page.locator('#checkoutModal');
    this.checkoutModalRegisterLoginLink = this.checkoutModal.getByRole('link', { name: 'Register / Login' });
  }

  row(productName: string): Locator {
    return this.rows.filter({ has: this.page.getByRole('link', { name: productName, exact: true }) });
  }

  rowById(productId: number): Locator {
    return this.table.locator(`tr#product-${productId}`);
  }

  async readLines(): Promise<CartLine[]> {
    return readCartLines(this.rows);
  }

  async proceedToCheckout(): Promise<void> {
    await this.waitForPageScripts();
    await this.proceedToCheckoutButton.click();
  }

  async removeLine(productName: string): Promise<void> {
    await this.waitForPageScripts();
    await this.row(productName).locator('.cart_quantity_delete').click();
  }
}
