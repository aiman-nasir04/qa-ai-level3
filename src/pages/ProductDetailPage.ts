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
  readonly reviewTab: Locator;
  readonly reviewName: Locator;
  readonly reviewEmail: Locator;
  readonly reviewText: Locator;
  readonly reviewSubmit: Locator;
  readonly reviewSuccess: Locator;

  constructor(page: Page, productId?: number) {
    super(page, productId === undefined ? '/products' : `/product_details/${productId}`);
    this.info = page.locator('.product-information');
    this.name = this.info.getByRole('heading', { level: 2 });
    this.price = this.info.locator('span > span');
    this.quantityInput = page.locator('#quantity');
    this.addToCartButton = this.info.getByRole('button', { name: 'Add to cart' });
    this.cartModal = new CartModal(page);
    const reviewForm = page.locator('#review-form');
    this.reviewTab = page.getByRole('link', { name: 'Write Your Review' });
    this.reviewName = reviewForm.getByPlaceholder('Your Name');
    this.reviewEmail = reviewForm.getByPlaceholder('Email Address');
    this.reviewText = reviewForm.getByPlaceholder('Add Review Here!');
    this.reviewSubmit = reviewForm.getByRole('button', { name: 'Submit' });
    this.reviewSuccess = reviewForm.getByText('Thank you for your review.');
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
    await this.waitForPageScripts();
    await this.quantityInput.fill(String(quantity));
    await this.addToCartButton.click();
    await this.cartModal.root.waitFor({ state: 'visible' });
  }

  async submitReview(review: { name: string; email: string; text: string }): Promise<void> {
    await this.waitForPageScripts();
    await this.reviewName.fill(review.name);
    await this.reviewEmail.fill(review.email);
    await this.reviewText.fill(review.text);
    await this.reviewSubmit.click();
  }
}
