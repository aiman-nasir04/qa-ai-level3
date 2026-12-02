import type { Locator, Page } from '@playwright/test';
import { BasePage } from './BasePage';
import { CartModal } from './components/CartModal';

export interface ProductDetails {
  name: string;
  category: string;
  price: string;
  availability: string;
  condition: string;
  brand: string;
}

/** `/product_details/{id}` */
export class ProductDetailPage extends BasePage {
  readonly info: Locator;
  readonly name: Locator;
  readonly price: Locator;
  readonly quantityInput: Locator;
  readonly addToCartButton: Locator;
  readonly cartModal: CartModal;

  constructor(page: Page, productId?: number) {
    super(page, productId === undefined ? '/products' : `/product_details/${productId}`);
    this.info = page.locator('.product-information');
    this.name = this.info.getByRole('heading', { level: 2 });
    this.price = this.info.locator('span > span');
    this.quantityInput = page.locator('#quantity');
    this.addToCartButton = this.info.getByRole('button', { name: 'Add to cart' });
    this.cartModal = new CartModal(page);
  }

  private async labelledValue(label: string): Promise<string> {
    const text = await this.info.locator('p', { hasText: `${label}:` }).innerText();
    return text.replace(`${label}:`, '').trim();
  }

  async readDetails(): Promise<ProductDetails> {
    return {
      name: (await this.name.innerText()).trim(),
      category: await this.labelledValue('Category'),
      price: (await this.price.innerText()).trim(),
      availability: await this.labelledValue('Availability'),
      condition: await this.labelledValue('Condition'),
      brand: await this.labelledValue('Brand'),
    };
  }

  async addToCart(quantity = 1): Promise<void> {
    await this.quantityInput.fill(String(quantity));
    await this.addToCartButton.click();
  }
}
