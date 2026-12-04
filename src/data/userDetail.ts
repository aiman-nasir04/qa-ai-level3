import type { UserDetail } from '../api/schemas';
import type { UserAccount } from './types';

/** The API 14 profile expected for an account, mapping camelCase fields to the API's snake_case (A10). */
export function expectedUserDetail(user: UserAccount): Omit<UserDetail, 'id'> {
  return {
    name: user.name,
    email: user.email,
    title: user.title,
    birth_day: String(user.birthDay),
    birth_month: String(user.birthMonth),
    birth_year: String(user.birthYear),
    first_name: user.firstName,
    last_name: user.lastName,
    company: user.company,
    address1: user.address1,
    address2: user.address2,
    country: user.country,
    state: user.state,
    city: user.city,
    zipcode: user.zipcode,
  };
}
