import { test, expect } from '../../src/fixtures';
import { expectApiCode } from '../../src/api/assertions';
import { ProductsResponseSchema } from '../../src/api/schemas';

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
});
