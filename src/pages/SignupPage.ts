import type { Locator, Page } from '@playwright/test';
import type { UserAccount } from '../data/types';
import { BasePage } from './BasePage';

/** `/signup` account-information form (step 2 of registration). */
export class SignupPage extends BasePage {
  readonly accountInfoHeading: Locator;
  readonly createAccountButton: Locator;

  constructor(page: Page) {
    super(page, '/signup');
    this.accountInfoHeading = page.getByRole('heading', { name: 'Enter Account Information' });
    this.createAccountButton = page.getByTestId('create-account');
  }

  async fillAccountInformation(user: UserAccount): Promise<void> {
    // Radio labels are "Mr." / "Mrs."; the API stores the title without the full stop.
    await this.page.getByRole('radio', { name: `${user.title}.`, exact: true }).check();
    await this.page.getByTestId('password').fill(user.password);
    await this.page.getByTestId('days').selectOption(String(user.birthDay));
    await this.page.getByTestId('months').selectOption(String(user.birthMonth));
    await this.page.getByTestId('years').selectOption(String(user.birthYear));
    await this.page.getByTestId('first_name').fill(user.firstName);
    await this.page.getByTestId('last_name').fill(user.lastName);
    await this.page.getByTestId('company').fill(user.company);
    await this.page.getByTestId('address').fill(user.address1);
    await this.page.getByTestId('address2').fill(user.address2);
    await this.page.getByTestId('country').selectOption(user.country);
    await this.page.getByTestId('state').fill(user.state);
    await this.page.getByTestId('city').fill(user.city);
    await this.page.getByTestId('zipcode').fill(user.zipcode);
    await this.page.getByTestId('mobile_number').fill(user.mobileNumber);
  }

  async createAccount(): Promise<void> {
    await this.createAccountButton.click();
  }
}

/** Confirmation pages shown after account creation and deletion. */
export class AccountStatusPage {
  readonly accountCreatedHeading: Locator;
  readonly accountDeletedHeading: Locator;
  readonly continueButton: Locator;

  constructor(readonly page: Page) {
    this.accountCreatedHeading = page.getByTestId('account-created');
    this.accountDeletedHeading = page.getByTestId('account-deleted');
    this.continueButton = page.getByTestId('continue-button');
  }
}
