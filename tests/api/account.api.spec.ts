import { test, expect } from '../../src/fixtures';
import { expectApiCode } from '../../src/api/assertions';
import { UserDetailResponseSchema } from '../../src/api/schemas';
import { expectedUserDetail } from '../../src/data/userDetail';

test.describe('Account API (AE-22)', () => {
  test(
    'AE-22 account lifecycle: create, duplicate, read, update, read back, delete, read after delete',
    { tag: ['@P1', '@AE-22', '@API-11', '@API-12', '@API-13', '@API-14', '@api'] },
    async ({ api, userFactory, cleanup }) => {
      const user = userFactory.build();
      cleanup.trackAccount(user);
      const updated = { ...user, company: `${user.company} Updated`, city: 'Vancouver' };

      await test.step('API-11 create', async () => {
        expectApiCode(await api.createAccount(user), { code: 201, message: 'User created!' }, '[AE-22][P1][API-11]');
      });

      await test.step('API-11 duplicate create is rejected', async () => {
        expectApiCode(
          await api.createAccount(user),
          { code: 400, message: 'Email already exists!' },
          '[AE-22][P1][API-11] duplicate',
        );
      });

      await test.step('API-14 read returns every stored field', async () => {
        const detail = await api.getUserDetailByEmail(user.email);
        expectApiCode(detail, { code: 200 }, '[AE-22][P1][API-14]');
        expect(detail.as(UserDetailResponseSchema).user, '[AE-22][P1][API-14] stored fields').toMatchObject(
          expectedUserDetail(user),
        );
      });

      await test.step('API-13 update company and city', async () => {
        expectApiCode(await api.updateAccount(updated), { code: 200, message: 'User updated!' }, '[AE-22][P1][API-13]');
      });

      await test.step('API-14 read reflects the update', async () => {
        const detail = await api.getUserDetailByEmail(user.email);
        expectApiCode(detail, { code: 200 }, '[AE-22][P1][API-14] after update');
        expect(
          detail.as(UserDetailResponseSchema).user,
          '[AE-22][P1][API-13] changed fields are persisted',
        ).toMatchObject(expectedUserDetail(updated));
      });

      await test.step('API-12 delete', async () => {
        expectApiCode(
          await api.deleteAccount(user.email, user.password),
          { code: 200, message: 'Account deleted!' },
          '[AE-22][P1][API-12]',
        );
      });

      await test.step('API-14 read after delete is not found', async () => {
        expectApiCode(
          await api.getUserDetailByEmail(user.email),
          { code: 404, message: 'Account not found with this email, try another email!' },
          '[AE-22][P1][API-14] after delete',
        );
      });
    },
  );

  test(
    'API-14 GET getUserDetailByEmail without the email is a bad request',
    { tag: ['@P1', '@AE-22', '@API-14', '@negative', '@api'] },
    async ({ api }) => {
      expectApiCode(
        await api.getUserDetailByEmail(),
        { code: 400, message: 'Bad request, email parameter is missing in GET request.' },
        '[AE-22][P1][API-14] missing email',
      );
    },
  );
});
