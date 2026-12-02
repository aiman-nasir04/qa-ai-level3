import type { Locator, Page } from '@playwright/test';
import { BasePage } from './BasePage';

export interface CartLine {
  name: string;
  price: string;
  quantity: string;
  total: string;
}

/** `/view_cart` */
export class CartPage extends BasePage {
  readonly table: Locator;
  readonly rows: Locator;
  readonly emptyCartMessage: Locator;
  readonly proceedToCheckoutButton: Locator;

  constructor(page: Page) {
    super(page, '/view_cart');
    this.table = page.locator('#cart_info_table');
    this.rows = this.table.locator('tbody tr');
    this.emptyCartMessage = page.locator('#empty_cart');
    this.proceedToCheckoutButton = page.getByText('Proceed To Checkout');
  }

  row(productName: string): Locator {
    return this.rows.filter({ has: this.page.getByRole('link', { name: productName, exact: true }) });
  }

  async readLines(): Promise<CartLine[]> {
    const lines: CartLine[] = [];
    for (const row of await this.rows.all()) {
      lines.push({
        name: (await row.locator('.cart_description h4').innerText()).trim(),
        price: (await row.locator('.cart_price').innerText()).trim(),
        quantity: (await row.locator('.cart_quantity').innerText()).trim(),
        total: (await row.locator('.cart_total').innerText()).trim(),
      });
    }
    return lines;
  }

  async removeLine(productName: string): Promise<void> {
    await this.row(productName).locator('.cart_quantity_delete').click();
  }
}
