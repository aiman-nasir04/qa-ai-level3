import type { Locator, Page } from '@playwright/test';
import { BasePage } from './BasePage';
import { CartModal } from './components/CartModal';

export interface ListedProduct {
  name: string;
  price: string;
}

/** `/products` listing, search, and the shared product-card grid (also used on category/brand pages). */
export class ProductsPage extends BasePage {
  readonly heading: Locator;
  readonly searchInput: Locator;
  readonly searchButton: Locator;
  readonly cards: Locator;
  readonly cartModal: CartModal;

  constructor(page: Page) {
    super(page, '/products');
    this.heading = page.locator('.features_items').getByRole('heading', { level: 2 }).first();
    this.searchInput = page.locator('#search_product');
    this.searchButton = page.locator('#submit_search');
    // Each card repeats name/price in a hover overlay, so read from `.productinfo` only.
    this.cards = page.locator('.features_items .product-image-wrapper');
    this.cartModal = new CartModal(page);
  }

  async search(term: string): Promise<void> {
    await this.searchInput.fill(term);
    await this.searchButton.click();
  }

  card(productName: string): Locator {
    return this.cards.filter({
      has: this.page.locator('.productinfo').getByText(productName, { exact: true }),
    });
  }

  async readListedProducts(): Promise<ListedProduct[]> {
    const names = await this.cards.locator('.productinfo p').allInnerTexts();
    const prices = await this.cards.locator('.productinfo h2').allInnerTexts();
    return names.map((name, i) => ({ name: name.trim(), price: (prices[i] ?? '').trim() }));
  }

  async openProduct(productName: string): Promise<void> {
    await this.card(productName).getByRole('link', { name: 'View Product' }).click();
  }

  /** Adds from the listing card. The button is an `<a>` without href, so it has no link role. */
  async addToCart(productName: string): Promise<void> {
    await this.waitForPageScripts();
    await this.card(productName).locator('.productinfo').getByText('Add to cart').click();
    await this.cartModal.root.waitFor({ state: 'visible' });
  }
}
