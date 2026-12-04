import type { Locator, Page } from '@playwright/test';
import { BasePage } from './BasePage';

export interface ContactMessage {
  name: string;
  email: string;
  subject: string;
  message: string;
}

/** `/contact_us`. Submitting raises a native confirm dialog (A20). */
export class ContactPage extends BasePage {
  readonly heading: Locator;
  readonly fileInput: Locator;
  readonly submitButton: Locator;
  readonly successMessage: Locator;
  readonly homeButton: Locator;

  constructor(page: Page) {
    super(page, '/contact_us');
    this.heading = page.getByRole('heading', { name: 'Get In Touch' });
    this.fileInput = page.locator('#contact-us-form input[name="upload_file"]');
    this.submitButton = page.getByTestId('submit-button');
    this.successMessage = page
      .locator('#contact-page .status')
      .getByText('Success! Your details have been submitted successfully.');
    this.homeButton = page.locator('#form-section').getByRole('link', { name: 'Home' });
  }

  async fillForm(message: ContactMessage): Promise<void> {
    await this.page.getByTestId('name').fill(message.name);
    await this.page.getByTestId('email').fill(message.email);
    await this.page.getByTestId('subject').fill(message.subject);
    await this.page.getByTestId('message').fill(message.message);
  }
}
