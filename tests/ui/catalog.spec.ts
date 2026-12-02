import { test, expect } from '../../src/fixtures';
import { ProductsResponseSchema, type Product } from '../../src/api/schemas';
import { ProductsPage } from '../../src/pages/ProductsPage';
import { ProductDetailPage } from '../../src/pages/ProductDetailPage';

const SEARCH_TERM = 'top';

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
      const key = (p: { name: string; price: string }) => `${p.name} | ${p.price}`;
      expect(uiResults.map(key).sort(), '[AE-07][P0] UI results (name and price) equal API results').toEqual(
        apiResults.map(key).sort(),
      );
    },
  );
});
