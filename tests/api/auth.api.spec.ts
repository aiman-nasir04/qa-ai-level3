import { test } from '../../src/fixtures';
import { expectApiCode } from '../../src/api/assertions';

const NOT_FOUND = { code: 404, message: 'User not found!' };

test.describe('Login verification API (AE-05)', () => {
  test(
    'API-10 POST verifyLogin with valid credentials confirms the user exists',
    { tag: ['@P1', '@AE-05', '@API-10', '@api'] },
    async ({ api, registeredUser }) => {
      expectApiCode(
        await api.verifyLogin({ email: registeredUser.email, password: registeredUser.password }),
        { code: 200, message: 'User exists!' },
        '[AE-05][P1][API-10]',
      );
    },
  );

  test(
    'API-07 POST verifyLogin with an unknown user is not found',
    { tag: ['@P1', '@AE-05', '@API-07', '@negative', '@api'] },
    async ({ api, userFactory }) => {
      const unknown = userFactory.build();
      expectApiCode(
        await api.verifyLogin({ email: unknown.email, password: unknown.password }),
        NOT_FOUND,
        '[AE-05][P1][API-07]',
      );
    },
  );

  test(
    'API-07 POST verifyLogin with a wrong password is not found',
    { tag: ['@P1', '@AE-05', '@API-07', '@negative', '@api'] },
    async ({ api, registeredUser }) => {
      expectApiCode(
        await api.verifyLogin({ email: registeredUser.email, password: `${registeredUser.password}-wrong` }),
        NOT_FOUND,
        '[AE-05][P1][API-07] wrong password',
      );
    },
  );

  test(
    'API-08 POST verifyLogin without the email is a bad request',
    { tag: ['@P1', '@AE-05', '@API-08', '@negative', '@api'] },
    async ({ api }) => {
      expectApiCode(
        await api.verifyLogin({ password: 'any-password' }),
        { code: 400, message: 'Bad request, email or password parameter is missing in POST request.' },
        '[AE-05][P1][API-08]',
      );
    },
  );

  test(
    'API-09 DELETE verifyLogin is rejected as an unsupported method',
    { tag: ['@P1', '@AE-05', '@API-09', '@negative', '@api'] },
    async ({ api }) => {
      expectApiCode(
        await api.deleteVerifyLogin(),
        { code: 405, message: 'This request method is not supported.' },
        '[AE-05][P1][API-09]',
      );
    },
  );
});
