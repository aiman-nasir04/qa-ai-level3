export type Title = 'Mr' | 'Mrs';

export type SiteCountry = 'India' | 'United States' | 'Canada' | 'Australia' | 'Israel' | 'New Zealand' | 'Singapore';

/** Disposable test account. All values are invented dummy data; never real personal data. */
export interface UserAccount {
  name: string;
  email: string;
  password: string;
  title: Title;
  birthDay: number;
  birthMonth: number;
  birthYear: number;
  firstName: string;
  lastName: string;
  company: string;
  address1: string;
  address2: string;
  country: SiteCountry;
  state: string;
  city: string;
  zipcode: string;
  mobileNumber: string;
}

/** Invented payment details for the site's simulated checkout only. Not a real card number. */
export interface DummyPaymentCard {
  nameOnCard: string;
  cardNumber: string;
  cvc: string;
  expiryMonth: string;
  expiryYear: string;
}
