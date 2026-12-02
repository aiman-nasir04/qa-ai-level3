import type { DummyPaymentCard, SiteCountry, UserAccount } from './types';

const FIRST_NAMES = ['Ayla', 'Bilal', 'Cora', 'Danyal', 'Esha', 'Faris', 'Gia', 'Hamza'];
const LAST_NAMES = ['Testwell', 'Fixture', 'Sandbox', 'Probe', 'Harness', 'Mockley'];
const ADDRESSES: ReadonlyArray<{ country: SiteCountry; state: string; city: string; zipcode: string }> = [
  { country: 'Canada', state: 'Ontario', city: 'Toronto', zipcode: 'M5V 2T6' },
  { country: 'Australia', state: 'Victoria', city: 'Melbourne', zipcode: '3000' },
  { country: 'New Zealand', state: 'Auckland', city: 'Auckland', zipcode: '1010' },
  { country: 'Singapore', state: 'Central', city: 'Singapore', zipcode: '018956' },
];

function pick<T>(list: ReadonlyArray<T>, index: number): T {
  const value = list[index % list.length];
  if (value === undefined) throw new Error('pick() called with an empty list');
  return value;
}

function slug(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '')
    .slice(0, 20);
}

/**
 * Deterministic, collision-free user data.
 * Given the same (runId, workerIndex, sequence) the output is identical, which makes failures reproducible,
 * while the run/worker/sequence triple keeps emails unique across parallel workers and retries.
 */
export function buildUser(
  runId: string,
  workerIndex: number,
  sequence: number,
  overrides: Partial<UserAccount> = {},
): UserAccount {
  const seed = workerIndex * 1000 + sequence;
  const firstName = pick(FIRST_NAMES, seed);
  const lastName = pick(LAST_NAMES, seed + 3);
  const address = pick(ADDRESSES, seed);
  const unique = `${slug(runId)}w${workerIndex}n${sequence}`;
  return {
    name: `${firstName} ${lastName}`,
    email: `qa.${unique}@example.test`,
    password: `Qa-${unique}-Pw1!`,
    title: seed % 2 === 0 ? 'Mr' : 'Mrs',
    birthDay: (seed % 28) + 1,
    birthMonth: (seed % 12) + 1,
    birthYear: 1980 + (seed % 20),
    firstName,
    lastName,
    company: 'QA Sandbox Ltd',
    address1: `${100 + (seed % 800)} Fixture Street`,
    address2: `Unit ${(seed % 40) + 1}`,
    ...address,
    mobileNumber: `0300${String(1000000 + seed).slice(-7)}`,
    ...overrides,
  };
}

/** Well-known public test card pattern; the site's checkout is simulated and accepts any value. */
export function dummyPaymentCard(user: Pick<UserAccount, 'name'>): DummyPaymentCard {
  return {
    nameOnCard: user.name,
    cardNumber: '4111111111111111',
    cvc: '123',
    expiryMonth: '12',
    expiryYear: '2030',
  };
}
