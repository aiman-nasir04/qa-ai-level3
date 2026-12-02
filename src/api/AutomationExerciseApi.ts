import type { APIRequestContext } from '@playwright/test';
import { z } from 'zod';
import type { UserAccount } from '../data/types';

/**
 * Wraps one API call. The site usually returns HTTP 200 and reports the real outcome in the JSON
 * `responseCode` (see docs/discovery/site-audit-report.md §4), so both are exposed.
 */
export class ApiResponse {
  constructor(
    readonly endpoint: string,
    readonly httpStatus: number,
    readonly json: Record<string, unknown>,
  ) {}

  get responseCode(): number | undefined {
    return typeof this.json.responseCode === 'number' ? this.json.responseCode : undefined;
  }

  get message(): string | undefined {
    return typeof this.json.message === 'string' ? this.json.message : undefined;
  }

  /** Validates the body against a schema and returns the typed value, failing with a readable diff. */
  as<S extends z.ZodType>(schema: S): z.infer<S> {
    const result = schema.safeParse(this.json);
    if (!result.success) {
      throw new Error(`Schema mismatch for ${this.endpoint}:\n${z.prettifyError(result.error)}`);
    }
    return result.data;
  }
}

type Method = 'GET' | 'POST' | 'PUT' | 'DELETE';
type Form = Record<string, string>;

/** Typed client for the 14 published Automation Exercise APIs (https://automationexercise.com/api_list). */
export class AutomationExerciseApi {
  constructor(private readonly request: APIRequestContext) {}

  private async call(method: Method, path: string, options: { form?: Form; params?: Form } = {}): Promise<ApiResponse> {
    const response = await this.request.fetch(`/api/${path}`, {
      method,
      form: options.form,
      params: options.params,
      failOnStatusCode: false,
    });
    const text = await response.text();
    let json: Record<string, unknown>;
    try {
      json = JSON.parse(text) as Record<string, unknown>;
    } catch {
      throw new Error(`${method} /api/${path} returned non-JSON (HTTP ${response.status()}): ${text.slice(0, 200)}`);
    }
    return new ApiResponse(`${method} /api/${path}`, response.status(), json);
  }

  /** API 1 */
  getProductsList(): Promise<ApiResponse> {
    return this.call('GET', 'productsList');
  }

  /** API 2 (negative: unsupported method) */
  postProductsList(): Promise<ApiResponse> {
    return this.call('POST', 'productsList');
  }

  /** API 3 */
  getBrandsList(): Promise<ApiResponse> {
    return this.call('GET', 'brandsList');
  }

  /** API 4 (negative: unsupported method) */
  putBrandsList(): Promise<ApiResponse> {
    return this.call('PUT', 'brandsList');
  }

  /** API 5 / API 6 (omit the term to send no parameter) */
  searchProduct(term?: string): Promise<ApiResponse> {
    return this.call('POST', 'searchProduct', { form: term === undefined ? {} : { search_product: term } });
  }

  /** API 7, 8, 10 (omit fields to test missing-parameter handling) */
  verifyLogin(credentials: { email?: string; password?: string }): Promise<ApiResponse> {
    const form: Form = {};
    if (credentials.email !== undefined) form.email = credentials.email;
    if (credentials.password !== undefined) form.password = credentials.password;
    return this.call('POST', 'verifyLogin', { form });
  }

  /** API 9 (negative: unsupported method) */
  deleteVerifyLogin(): Promise<ApiResponse> {
    return this.call('DELETE', 'verifyLogin');
  }

  /** API 11 */
  createAccount(user: UserAccount): Promise<ApiResponse> {
    return this.call('POST', 'createAccount', { form: toAccountForm(user) });
  }

  /** API 12 */
  deleteAccount(email: string, password: string): Promise<ApiResponse> {
    return this.call('DELETE', 'deleteAccount', { form: { email, password } });
  }

  /** API 13 */
  updateAccount(user: UserAccount): Promise<ApiResponse> {
    return this.call('PUT', 'updateAccount', { form: toAccountForm(user) });
  }

  /** API 14 (omit the email to test missing-parameter handling) */
  getUserDetailByEmail(email?: string): Promise<ApiResponse> {
    return this.call('GET', 'getUserDetailByEmail', { params: email === undefined ? {} : { email } });
  }
}

function toAccountForm(user: UserAccount): Form {
  return {
    name: user.name,
    email: user.email,
    password: user.password,
    title: user.title,
    birth_date: String(user.birthDay),
    birth_month: String(user.birthMonth),
    birth_year: String(user.birthYear),
    firstname: user.firstName,
    lastname: user.lastName,
    company: user.company,
    address1: user.address1,
    address2: user.address2,
    country: user.country,
    zipcode: user.zipcode,
    state: user.state,
    city: user.city,
    mobile_number: user.mobileNumber,
  };
}
