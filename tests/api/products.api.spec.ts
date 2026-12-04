import { test, expect } from '../../src/fixtures';
import { expectApiCode } from '../../src/api/assertions';
import { BrandsResponseSchema, ProductsResponseSchema } from '../../src/api/schemas';

const UNSUPPORTED = 'This request method is not supported.';

test.describe('Products API', () => {
  test(
    'API-01 GET productsList returns a schema-valid, consistent catalogue',
    { tag: ['@smoke', '@P0', '@AE-06', '@API-01', '@api'] },
    async ({ api }) => {
      const response = await api.getProductsList();
      expectApiCode(response, { code: 200 }, '[AE-06][P0][API-01]');

      const { products } = response.as(ProductsResponseSchema);
      expect(products.length, '[AE-06][P0][API-01] catalogue is not empty').toBeGreaterThan(0);

      const ids = products.map((p) => p.id);
      expect(new Set(ids).size, '[AE-06][P0][API-01] product ids are unique').toBe(ids.length);

      const zeroPriced = products.filter((p) => p.price === 'Rs. 0').map((p) => p.name);
      expect(zeroPriced, '[AE-06][P0][API-01] no product is priced at zero').toEqual([]);
    },
  );

  test(
    'API-02 POST productsList is rejected as an unsupported method',
    { tag: ['@P1', '@AE-23', '@API-02', '@negative', '@api'] },
    async ({ api }) => {
      expectApiCode(await api.postProductsList(), { code: 405, message: UNSUPPORTED }, '[AE-23][P1][API-02]');
    },
  );

  test(
    'API-03 GET brandsList is schema-valid and names exactly the brands used by products',
    { tag: ['@P1', '@AE-24', '@API-03', '@api'] },
    async ({ api }) => {
      const response = await api.getBrandsList();
      expectApiCode(response, { code: 200 }, '[AE-24][P1][API-03]');
      const brands = new Set(response.as(BrandsResponseSchema).brands.map((b) => b.brand));
      const productBrands = new Set(
        (await api.getProductsList()).as(ProductsResponseSchema).products.map((p) => p.brand),
      );
      // brandsList has one entry per product, so the distinct sets are compared (A24).
      expect([...brands].sort(), '[AE-24][P1][API-03] distinct brands equal product brands').toEqual(
        [...productBrands].sort(),
      );
    },
  );

  test(
    'API-04 PUT brandsList is rejected as an unsupported method',
    { tag: ['@P1', '@AE-23', '@API-04', '@negative', '@api'] },
    async ({ api }) => {
      expectApiCode(await api.putBrandsList(), { code: 405, message: UNSUPPORTED }, '[AE-23][P1][API-04]');
    },
  );

  for (const term of ['top', 'jeans', 'dress']) {
    test(
      `API-05 POST searchProduct "${term}" returns only relevant products`,
      { tag: ['@P1', '@AE-07', '@API-05', '@api'] },
      async ({ api }) => {
        const response = await api.searchProduct(term);
        expectApiCode(response, { code: 200 }, '[AE-07][P1][API-05]');
        const { products } = response.as(ProductsResponseSchema);
        expect(products.length, `[AE-07][P1][API-05] "${term}" has results`).toBeGreaterThan(0);

        const irrelevant = products
          .filter((p) => !`${p.name} ${p.category.category}`.toLowerCase().includes(term))
          .map((p) => `${p.id}:${p.name} (${p.category.category})`);
        expect(irrelevant, `[AE-07][P1][API-05] every result matches "${term}" by name or category`).toEqual([]);
      },
    );
  }

  test(
    'API-06 POST searchProduct without the search parameter is a bad request',
    { tag: ['@P1', '@AE-08', '@API-06', '@negative', '@api'] },
    async ({ api }) => {
      expectApiCode(
        await api.searchProduct(),
        { code: 400, message: 'Bad request, search_product parameter is missing in POST request.' },
        '[AE-08][P1][API-06]',
      );
    },
  );
});
