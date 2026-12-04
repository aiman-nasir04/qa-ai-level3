import { readFile } from 'node:fs/promises';
import type { Page } from '@playwright/test';
import { test, expect } from '../../src/fixtures';
import { expectApiCode } from '../../src/api/assertions';
import { ProductsResponseSchema, UserDetailResponseSchema, type Product } from '../../src/api/schemas';
import { dummyPaymentCard } from '../../src/data/dataFactory';
import type { UserAccount } from '../../src/data/types';
import { expectedUserDetail } from '../../src/data/userDetail';
import { CartPage, type CartLine } from '../../src/pages/CartPage';
import { CheckoutPage, expectedAddressLines } from '../../src/pages/CheckoutPage';
import { OrderPlacedPage, PaymentPage } from '../../src/pages/PaymentPage';
import { ProductDetailPage } from '../../src/pages/ProductDetailPage';
import { ProductsPage } from '../../src/pages/ProductsPage';
import { AccountStatusPage, SignupPage } from '../../src/pages/SignupPage';
import { LoginPage } from '../../src/pages/LoginPage';
import { formatRupees, lineTotal, parseRupees } from '../../src/utils/price';

const SEARCH_TERM = 'top';

function expectedLine(product: Product, quantity: number): CartLine {
  return {
    name: product.name,
    price: product.price,
    quantity: String(quantity),
    total: formatRupees(lineTotal(parseRupees(product.price), quantity)),
  };
}

/** Sum of line totals in rupees (A5: no tax or shipping). */
const orderTotal = (lines: CartLine[]) => lines.reduce((sum, line) => sum + parseRupees(line.total), 0);

const byName = (a: CartLine, b: CartLine) => a.name.localeCompare(b.name);

/** Products whose name is unique in the catalogue, so a listing card can be addressed by name. */
function uniquelyNamed(products: Product[]): Product[] {
  return products.filter((p) => products.filter((q) => q.name === p.name).length === 1);
}

/** From the cart: checkout, review lines/total, comment, place order and pay. Returns the order total. */
async function checkoutAndPay(page: Page, user: UserAccount, expectedLines: CartLine[], id: string): Promise<number> {
  const cartPage = new CartPage(page);
  await cartPage.proceedToCheckout();

  const checkoutPage = new CheckoutPage(page);
  await expect(checkoutPage.addressDetailsHeading, `[${id}][P0] checkout page is shown`).toBeVisible();
  const lines = (await checkoutPage.readLines()).sort(byName);
  expect(lines, `[${id}][P0] order review matches the cart`).toEqual([...expectedLines].sort(byName));
  const total = orderTotal(lines);
  await expect(checkoutPage.totalAmount, `[${id}][P0] Total Amount = sum of line totals`).toHaveText(
    formatRupees(total),
  );

  await checkoutPage.commentInput.fill(`Automated order ${id} - please ignore`);
  await checkoutPage.placeOrderButton.click();

  const paymentPage = new PaymentPage(page);
  await expect(page, `[${id}][P0] payment page opens`).toHaveURL(/\/payment$/);
  await paymentPage.pay(dummyPaymentCard(user));

  const orderPlaced = new OrderPlacedPage(page);
  await expect(orderPlaced.heading, `[${id}][P0] order confirmation`).toHaveText('Order Placed!');
  await expect(orderPlaced.confirmation, `[${id}][P0] confirmation message`).toBeVisible();
  await expect(page, `[${id}][P0] confirmation URL carries the order total (A19)`).toHaveURL(
    new RegExp(`/payment_done/${total}$`),
  );
  return total;
}

test.describe('Checkout', () => {
  let catalogue: Product[];

  test.beforeEach(async ({ api }) => {
    catalogue = uniquelyNamed((await api.getProductsList()).as(ProductsResponseSchema).products);
  });

  test(
    'AE-15 anonymous search, quantity, cart, signup at checkout and order placement end to end',
    { tag: ['@P0', '@AE-15', '@checkout', '@journey'] },
    async ({ page, api, userFactory, cleanup }) => {
      const results = (await api.searchProduct(SEARCH_TERM)).as(ProductsResponseSchema).products;
      const productA = results.find((r) => catalogue.some((c) => c.id === r.id));
      expect(productA, `[AE-15][P0] API search "${SEARCH_TERM}" returns a uniquely named product`).toBeDefined();
      const productB = catalogue.find((p) => p.id !== productA!.id)!;
      const user = userFactory.build();
      cleanup.trackAccount(user);

      const productsPage = new ProductsPage(page);
      await productsPage.goto();
      await productsPage.search(SEARCH_TERM);
      await expect(productsPage.heading, '[AE-15][P0] search results are shown').toHaveText('Searched Products');
      await productsPage.openProduct(productA!.name);

      const detailPage = new ProductDetailPage(page, productA!.id);
      await expect(page, '[AE-15][P0] details page of the searched product').toHaveURL(
        new RegExp(`/product_details/${productA!.id}$`),
      );
      await detailPage.addToCart(4);
      await detailPage.cartModal.continueShoppingButton.click();

      await productsPage.goto();
      await productsPage.addToCart(productB.name);
      await productsPage.cartModal.viewCartLink.click();

      const cartPage = new CartPage(page);
      const expectedLines = [expectedLine(productA!, 4), expectedLine(productB, 1)];
      expect((await cartPage.readLines()).sort(byName), '[AE-15][P0] cart lines and totals').toEqual(
        [...expectedLines].sort(byName),
      );

      await cartPage.proceedToCheckout();
      await expect(
        cartPage.checkoutModal,
        '[AE-15][P0] anonymous checkout asks to register or log in (A8)',
      ).toBeVisible();
      await cartPage.checkoutModalRegisterLoginLink.click();

      const loginPage = new LoginPage(page);
      await loginPage.startSignup(user.name, user.email);
      const signupPage = new SignupPage(page);
      await signupPage.fillAccountInformation(user);
      await signupPage.createAccount();
      const status = new AccountStatusPage(page);
      await expect(status.accountCreatedHeading, '[AE-15][P0] account created at checkout').toHaveText(
        'Account Created!',
      );
      await status.continueButton.click();
      await expect(loginPage.header.loggedInUserName, '[AE-15][P0] new user is logged in').toHaveText(user.name);

      await loginPage.header.cartLink.click();
      expect((await cartPage.readLines()).sort(byName), '[AE-15][P0] cart survives signup').toEqual(
        [...expectedLines].sort(byName),
      );
      await checkoutAndPay(page, user, expectedLines, 'AE-15');
    },
  );

  test(
    'AE-16 checkout shows delivery and billing addresses matching the registered profile',
    { tag: ['@P0', '@AE-16', '@checkout'] },
    async ({ loggedInPage: page, registeredUser, api }) => {
      const product = catalogue[0]!;
      const productsPage = new ProductsPage(page);
      await productsPage.goto();
      await productsPage.addToCart(product.name);
      await productsPage.cartModal.viewCartLink.click();
      await new CartPage(page).proceedToCheckout();

      const checkoutPage = new CheckoutPage(page);
      const expected = expectedAddressLines(registeredUser);
      await expect(
        checkoutPage.addressLines(checkoutPage.deliveryAddress),
        '[AE-16][P0] delivery address matches the profile (A18)',
      ).toHaveText(expected);
      await expect(
        checkoutPage.addressLines(checkoutPage.billingAddress),
        '[AE-16][P0] billing address matches the profile (A18)',
      ).toHaveText(expected);

      const detail = await api.getUserDetailByEmail(registeredUser.email);
      expectApiCode(detail, { code: 200 }, '[AE-16][P0][API-14]');
      expect(detail.as(UserDetailResponseSchema).user, '[AE-16][P0] API 14 holds the same profile').toMatchObject(
        expectedUserDetail(registeredUser),
      );
    },
  );

  test(
    'AE-17 the invoice downloads after payment and states the customer and order total',
    { tag: ['@P1', '@AE-17', '@checkout'] },
    async ({ loggedInPage: page, registeredUser }) => {
      const product = catalogue[0]!;
      const detailPage = new ProductDetailPage(page, product.id);
      await detailPage.goto();
      await detailPage.addToCart(2);
      await detailPage.cartModal.viewCartLink.click();

      const total = await checkoutAndPay(page, registeredUser, [expectedLine(product, 2)], 'AE-17');

      const downloadPromise = page.waitForEvent('download');
      await new OrderPlacedPage(page).downloadInvoiceLink.click();
      const download = await downloadPromise;
      expect(download.suggestedFilename(), '[AE-17][P1] invoice file name (A19)').toBe('invoice.txt');
      const content = await readFile(await download.path(), 'utf8');
      expect(content.trim(), '[AE-17][P1] invoice names the customer and the order total (A19)').toBe(
        `Hi ${registeredUser.firstName} ${registeredUser.lastName}, Your total purchase amount is ${total}. Thank you`,
      );
    },
  );
});
