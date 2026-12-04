import type { Locator, Page } from '@playwright/test';
import type { DummyPaymentCard } from '../data/types';
import { BasePage } from './BasePage';

/** `/payment`: simulated card form. Only the documented dummy card is ever entered. */
export class PaymentPage extends BasePage {
  readonly heading: Locator;
  readonly payButton: Locator;

  constructor(page: Page) {
    super(page, '/payment');
    this.heading = page.getByRole('heading', { name: 'Payment' });
    this.payButton = page.getByTestId('pay-button');
  }

  async pay(card: DummyPaymentCard): Promise<void> {
    await this.page.getByTestId('name-on-card').fill(card.nameOnCard);
    await this.page.getByTestId('card-number').fill(card.cardNumber);
    await this.page.getByTestId('cvc').fill(card.cvc);
    await this.page.getByTestId('expiry-month').fill(card.expiryMonth);
    await this.page.getByTestId('expiry-year').fill(card.expiryYear);
    await this.payButton.click();
  }
}

/** `/payment_done/{total}` confirmation (A19). */
export class OrderPlacedPage {
  readonly heading: Locator;
  readonly confirmation: Locator;
  readonly downloadInvoiceLink: Locator;
  readonly continueButton: Locator;

  constructor(readonly page: Page) {
    this.heading = page.getByTestId('order-placed');
    this.confirmation = page.getByText('Congratulations! Your order has been confirmed!');
    this.downloadInvoiceLink = page.getByRole('link', { name: 'Download Invoice' });
    this.continueButton = page.getByTestId('continue-button');
  }
}
