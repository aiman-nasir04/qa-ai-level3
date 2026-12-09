import { test, expect } from '../../src/fixtures';
import { ProductsResponseSchema, type Product } from '../../src/api/schemas';
import { CartPage, type CartLine } from '../../src/pages/CartPage';
import { LoginPage } from '../../src/pages/LoginPage';
import { ProductDetailPage } from '../../src/pages/ProductDetailPage';
import { ProductsPage } from '../../src/pages/ProductsPage';
import { formatRupees, lineTotal, parseRupees } from '../../src/utils/price';

/** The cart line the site should show for a product and quantity (A5: no tax or shipping). */
function expectedLine(product: Product, quantity: number): CartLine {
  return {
    name: product.name,
    price: product.price,
    quantity: String(quantity),
    total: formatRupees(lineTotal(parseRupees(product.price), quantity)),
  };
}

const byName = (a: CartLine, b: CartLine) => a.name.localeCompare(b.name);

test.describe('Cart', () => {
  let first: Product;
  let second: Product;

  test.beforeEach(async ({ api }) => {
    const catalogue = (await api.getProductsList()).as(ProductsResponseSchema).products;
    [first, second] = [catalogue[0]!, catalogue[1]!];
  });

  /** Adds both products from the listing and opens the cart. */
  async function addTwoProductsAndOpenCart(productsPage: ProductsPage): Promise<CartPage> {
    await productsPage.goto();
    await productsPage.addToCart(first.name);
    await productsPage.cartModal.continueShoppingButton.click();
    await productsPage.addToCart(second.name);
    await productsPage.cartModal.viewCartLink.click();
    return new CartPage(productsPage.page);
  }

  test(
    'AE-11 adding two products shows exactly those products with API prices and quantity 1',
    { tag: ['@P0', '@AE-11', '@cart'] },
    async ({ page }, testInfo) => {
      // FI-03 fault injection: delay this test's add-to-cart responses (test-local route, never the real site).
      // The first attempt is delayed beyond the 15 s cart-modal wait; the retry is not delayed.
      const delayMs = testInfo.retry === 0 ? Number(process.env.FI03_DELAY_MS ?? 17_000) : 0;
      await page.route(/\/add_to_cart\/\d+/, async (route) => {
        await new Promise((resolve) => setTimeout(resolve, delayMs));
        await route.continue().catch(() => undefined);
      });
      const cartPage = await addTwoProductsAndOpenCart(new ProductsPage(page));

      await expect(page, '[AE-11][P0] cart page opens').toHaveURL(/\/view_cart$/);
      await expect(cartPage.rows, '[AE-11][P0] exactly two cart lines').toHaveCount(2);
      expect((await cartPage.readLines()).sort(byName), '[AE-11][P0] lines match the API products').toEqual(
        [expectedLine(first, 1), expectedLine(second, 1)].sort(byName),
      );
    },
  );

  for (const { quantity, negativeId } of [
    { quantity: 4, negativeId: '' },
    { quantity: 25, negativeId: 'N-06 ' },
  ]) {
    test(
      `AE-12 ${negativeId}quantity ${quantity} on the details page gives a line total of unit price × ${quantity}`,
      { tag: ['@P0', '@AE-12', '@cart', ...(negativeId ? ['@negative'] : [])] },
      async ({ page }) => {
        const detailPage = new ProductDetailPage(page, first.id);
        await detailPage.goto();
        await detailPage.addToCart(quantity);
        await detailPage.cartModal.viewCartLink.click();

        const cartPage = new CartPage(page);
        await expect(cartPage.rows, '[AE-12][P0] a single cart line').toHaveCount(1);
        expect(await cartPage.readLines(), `[AE-12][P0] quantity ${quantity} and total = price × quantity`).toEqual([
          expectedLine(first, quantity),
        ]);
      },
    );
  }

  test(
    'AE-13 N-07 removing lines updates the cart and removing the last shows the empty state',
    { tag: ['@P0', '@AE-13', '@negative', '@cart'] },
    async ({ page }) => {
      const cartPage = await addTwoProductsAndOpenCart(new ProductsPage(page));
      await expect(cartPage.rows, '[AE-13][P0] cart starts with two lines').toHaveCount(2);

      await cartPage.removeLine(first.name);
      await expect(cartPage.row(first.name), '[AE-13][P0] removed line disappears').toHaveCount(0);
      await expect(cartPage.rows, '[AE-13][P0] one line remains').toHaveCount(1);
      expect(await cartPage.readLines(), '[AE-13][P0] remaining line is unchanged').toEqual([expectedLine(second, 1)]);

      await cartPage.removeLine(second.name);
      await expect(cartPage.rows, '[AE-13][P0] no lines remain').toHaveCount(0);
      await expect(cartPage.emptyCartMessage, '[AE-13][P0] empty-cart state is shown').toBeVisible();

      await cartPage.goto();
      await expect(cartPage.emptyCartMessage, '[AE-13][P0] cart is still empty after reload').toBeVisible();
    },
  );

  test(
    'AE-14 items added before login are still in the cart after login',
    { tag: ['@P0', '@AE-14', '@cart'] },
    async ({ page, registeredUser }) => {
      const cartPage = await addTwoProductsAndOpenCart(new ProductsPage(page));
      const before = (await cartPage.readLines()).sort(byName);
      expect(before, '[AE-14][P0] anonymous cart holds both products').toEqual(
        [expectedLine(first, 1), expectedLine(second, 1)].sort(byName),
      );

      await cartPage.header.signupLoginLink.click();
      const loginPage = new LoginPage(page);
      await loginPage.login(registeredUser.email, registeredUser.password);
      await expect(loginPage.header.loggedInUserName, '[AE-14][P0] user is logged in').toHaveText(registeredUser.name);

      await loginPage.header.cartLink.click();
      await expect(cartPage.rows, '[AE-14][P0] both lines survive login').toHaveCount(2);
      expect((await cartPage.readLines()).sort(byName), '[AE-14][P0] same products and quantities after login').toEqual(
        before,
      );
    },
  );
});
