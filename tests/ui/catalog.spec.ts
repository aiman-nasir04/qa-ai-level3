import { test, expect } from '../../src/fixtures';
import { ProductsResponseSchema, type Product } from '../../src/api/schemas';
import { ProductsPage } from '../../src/pages/ProductsPage';
import { ProductDetailPage } from '../../src/pages/ProductDetailPage';

const SEARCH_TERM = 'top';
const NONSENSE_TERM = 'zzqx-no-such-item';
const CATEGORIES = [
  { usertype: 'Women', category: 'Dress' },
  { usertype: 'Men', category: 'Tshirts' },
] as const;

const listingKey = (p: { name: string; price: string }) => `${p.name} | ${p.price}`;

function matchesSearch(product: Product, term: string): boolean {
  const needle = term.toLowerCase();
  // Discovery (site-audit-report.md §4, A4): the site matches on product name OR category.
  return product.name.toLowerCase().includes(needle) || product.category.category.toLowerCase().includes(needle);
}

test.describe('Catalogue and search', () => {
  test(
    'AE-06 product catalogue lists every API product and details match the API record',
    { tag: ['@smoke', '@P0', '@AE-06', '@catalog'] },
    async ({ page, api }) => {
      const catalogue = (await api.getProductsList()).as(ProductsResponseSchema).products;
      expect(catalogue.length, '[AE-06][P0] API catalogue is not empty').toBeGreaterThan(0);

      const productsPage = new ProductsPage(page);
      await productsPage.goto();
      await expect(productsPage.heading, '[AE-06][P0] listing heading').toHaveText('All Products');
      await expect(productsPage.cards, '[AE-06][P0] UI lists the same number of products as the API').toHaveCount(
        catalogue.length,
      );

      const target = catalogue[0]!;
      await productsPage.openProduct(target.name);
      await expect(page, '[AE-06][P0] opens the selected product').toHaveURL(
        new RegExp(`/product_details/${target.id}$`),
      );

      const details = await new ProductDetailPage(page).readDetails();
      expect(details, '[AE-06][P0] product detail fields match the API record').toEqual({
        name: target.name,
        category: `${target.category.usertype.usertype} > ${target.category.category}`,
        price: target.price,
        brand: target.brand,
        availability: expect.stringMatching(/\S/),
        condition: expect.stringMatching(/\S/),
      });
    },
  );

  test(
    `AE-07 search for "${SEARCH_TERM}" returns exactly the relevant API results`,
    { tag: ['@smoke', '@P0', '@AE-07', '@catalog'] },
    async ({ page, api }) => {
      const apiResults = (await api.searchProduct(SEARCH_TERM)).as(ProductsResponseSchema).products;
      expect(apiResults.length, '[AE-07][P0] search oracle has results').toBeGreaterThan(0);
      const irrelevant = apiResults.filter((p) => !matchesSearch(p, SEARCH_TERM)).map((p) => p.name);
      expect(irrelevant, '[AE-07][P0] every API result matches the term by name or category').toEqual([]);

      const productsPage = new ProductsPage(page);
      await productsPage.goto();
      await productsPage.search(SEARCH_TERM);

      await expect(productsPage.heading, '[AE-07][P0] results heading').toHaveText('Searched Products');
      await expect(productsPage.cards, '[AE-07][P0] UI result count equals API result count').toHaveCount(
        apiResults.length,
      );
      const uiResults = await productsPage.readListedProducts();
      expect(uiResults.map(listingKey).sort(), '[AE-07][P0] UI results (name and price) equal API results').toEqual(
        apiResults.map(listingKey).sort(),
      );
    },
  );

  test(
    'AE-08 N-04 a search with no matches shows no products and no error',
    { tag: ['@P1', '@AE-08', '@negative', '@catalog'] },
    async ({ page, api }) => {
      const apiResults = (await api.searchProduct(NONSENSE_TERM)).as(ProductsResponseSchema).products;
      expect(apiResults, '[AE-08][P1] API oracle returns no products for the nonsense term').toEqual([]);

      // FI-02 fault injection: block the search request in this test's page only (never the real site).
      await page.route(/\/products\?search=/, (route) => route.abort('failed'));
      const productsPage = new ProductsPage(page);
      await productsPage.goto();
      await productsPage.search(NONSENSE_TERM);

      await expect(page, '[AE-08][P1] search is submitted').toHaveURL(/\/products\?search=zzqx-no-such-item$/);
      await expect(productsPage.heading, '[AE-08][P1] results heading is still shown (A16)').toHaveText(
        'Searched Products',
      );
      await expect(productsPage.cards, '[AE-08][P1] no product cards are listed').toHaveCount(0);
      await expect(productsPage.searchInput, '[AE-08][P1] search box remains usable').toBeEditable();
    },
  );

  test(
    'AE-08 N-05 an empty search falls back to the full catalogue without error',
    { tag: ['@P1', '@AE-08', '@negative', '@catalog'] },
    async ({ page, api }) => {
      const catalogue = (await api.getProductsList()).as(ProductsResponseSchema).products;
      const productsPage = new ProductsPage(page);
      await productsPage.goto();
      await productsPage.search('');

      // Observed behaviour (A15), not a documented requirement: an empty term lists everything.
      await expect(page, '[AE-08][P1] empty search is submitted').toHaveURL(/\/products\?search=$/);
      await expect(productsPage.heading, '[AE-08][P1] full listing heading (A15)').toHaveText('All Products');
      await expect(productsPage.cards, '[AE-08][P1] the whole API catalogue is listed').toHaveCount(catalogue.length);
    },
  );

  test(
    'AE-09 category filtering lists exactly the API products of that category',
    { tag: ['@P1', '@AE-09', '@catalog'] },
    async ({ page, api }) => {
      const catalogue = (await api.getProductsList()).as(ProductsResponseSchema).products;
      const productsPage = new ProductsPage(page);
      await productsPage.goto();

      for (const { usertype, category } of CATEGORIES) {
        await test.step(`${usertype} > ${category}`, async () => {
          const expected = catalogue.filter(
            (p) => p.category.usertype.usertype === usertype && p.category.category === category,
          );
          expect(expected.length, `[AE-09][P1] API has ${usertype} > ${category} products`).toBeGreaterThan(0);

          await productsPage.sidebar.openCategory(usertype, category);

          await expect(page, '[AE-09][P1] category page opens').toHaveURL(/\/category_products\/\d+$/);
          await expect(productsPage.heading, '[AE-09][P1] heading names the category').toHaveText(
            new RegExp(`^${usertype} - ${category} Products$`, 'i'),
          );
          await expect(productsPage.cards, '[AE-09][P1] card count equals API count').toHaveCount(expected.length);
          const listed = await productsPage.readListedProducts();
          expect(listed.map(listingKey).sort(), '[AE-09][P1] listed products equal the API category').toEqual(
            expected.map(listingKey).sort(),
          );
        });
      }
    },
  );

  test(
    'AE-10 brand filtering lists exactly the API products of each brand',
    { tag: ['@P1', '@AE-10', '@catalog'] },
    async ({ page, api }) => {
      const catalogue = (await api.getProductsList()).as(ProductsResponseSchema).products;
      const productsPage = new ProductsPage(page);
      await productsPage.goto();
      const brands = await productsPage.sidebar.readBrands();
      expect(brands.length, '[AE-10][P1] sidebar lists brands').toBeGreaterThan(0);

      for (const brand of brands) {
        await test.step(brand.name, async () => {
          const expected = catalogue.filter((p) => p.brand === brand.name);

          await productsPage.sidebar.brandLink(brand.name).click();

          await expect(productsPage.heading, '[AE-10][P1] heading names the brand').toHaveText(
            `Brand - ${brand.name} Products`,
            { ignoreCase: true },
          );
          await expect(productsPage.cards, '[AE-10][P1] card count equals the sidebar count').toHaveCount(brand.count);
          expect(brand.count, `[AE-10][P1] sidebar count for ${brand.name} equals API product count`).toBe(
            expected.length,
          );
          const listed = await productsPage.readListedProducts();
          expect(listed.map(listingKey).sort(), '[AE-10][P1] listed products equal the API brand').toEqual(
            expected.map(listingKey).sort(),
          );
        });
      }
    },
  );
});
