import type { Locator, Page } from '@playwright/test';
import type { UserAccount } from '../data/types';
import { BasePage } from './BasePage';
import { readCartLines, type CartLine } from './CartPage';

/** `/checkout`: address details, order review, comment and "Place Order". */
export class CheckoutPage extends BasePage {
  readonly addressDetailsHeading: Locator;
  readonly deliveryAddress: Locator;
  readonly billingAddress: Locator;
  readonly productRows: Locator;
  readonly totalAmount: Locator;
  readonly commentInput: Locator;
  readonly placeOrderButton: Locator;

  constructor(page: Page) {
    super(page, '/checkout');
    this.addressDetailsHeading = page.getByRole('heading', { name: 'Address Details' });
    this.deliveryAddress = page.locator('#address_delivery');
    this.billingAddress = page.locator('#address_invoice');
    const orderTable = page.locator('#cart_info');
    this.productRows = orderTable.locator('tbody tr[id^="product-"]');
    this.totalAmount = orderTable.locator('tr', { hasText: 'Total Amount' }).locator('.cart_total_price');
    this.commentInput = page.locator('#ordermsg textarea');
    this.placeOrderButton = page.getByRole('link', { name: 'Place Order' });
  }

  /** Address lines below the block title, in display order. */
  addressLines(block: Locator): Locator {
    return block.locator('li:not(.address_title)');
  }

  async readLines(): Promise<CartLine[]> {
    return readCartLines(this.productRows);
  }
}

/** The address block lines the site renders for an account (A18). */
export function expectedAddressLines(user: UserAccount): string[] {
  return [
    `${user.title}. ${user.firstName} ${user.lastName}`,
    user.company,
    user.address1,
    user.address2,
    `${user.city} ${user.state} ${user.zipcode}`,
    user.country,
    user.mobileNumber,
  ];
}
