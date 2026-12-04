import { test, expect } from '../../src/fixtures';
import { expectApiCode } from '../../src/api/assertions';
import { BrandsResponseSchema, ProductsResponseSchema } from '../../src/api/schemas';
import { ProductsPage } from '../../src/pages/ProductsPage';

const byKey = (p: { name: string; price: string }) => `${p.name}|${p.price}`;

test.describe('UI and API consistency (AE-24)', () => {
  test(
    'AE-24 the products page and brand sidebar agree with APIs 1 and 3',
    { tag: ['@P1', '@AE-24', '@API-01', '@API-03', '@integration'] },
    async ({ page, api }) => {
      const productsResponse = await api.getProductsList();
      expectApiCode(productsResponse, { code: 200 }, '[AE-24][P1][API-01]');
      const apiProducts = productsResponse.as(ProductsResponseSchema).products;
      const brandsResponse = await api.getBrandsList();
      expectApiCode(brandsResponse, { code: 200 }, '[AE-24][P1][API-03]');
      const apiBrands = [...new Set(brandsResponse.as(BrandsResponseSchema).brands.map((b) => b.brand))].sort();

      const productsPage = new ProductsPage(page);
      await productsPage.goto();

      await test.step('catalogue: UI (name, price) multiset equals API 1', async () => {
        const ui = (await productsPage.readListedProducts()).map(byKey).sort();
        expect(ui, '[AE-24][P1] UI catalogue equals API 1').toEqual(apiProducts.map(byKey).sort());
      });

      await test.step('brands: sidebar names equal unique API 3 brands, counts equal API 1 per brand', async () => {
        const sidebar = await productsPage.sidebar.readBrands();
        expect(sidebar.map((b) => b.name).sort(), '[AE-24][P1] sidebar brands equal API 3 (A24)').toEqual(apiBrands);

        const apiCounts = Object.fromEntries(
          apiBrands.map((brand) => [brand, apiProducts.filter((p) => p.brand === brand).length]),
        );
        expect(
          Object.fromEntries(sidebar.map((b) => [b.name, b.count])),
          '[AE-24][P1] sidebar counts equal products per brand in API 1',
        ).toEqual(apiCounts);
      });
    },
  );
});
