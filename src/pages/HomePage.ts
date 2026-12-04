import type { Locator, Page } from '@playwright/test';
import { BasePage } from './BasePage';
import { CartModal } from './components/CartModal';

/** `/` home page; used for the recommended-items carousel (A21). */
export class HomePage extends BasePage {
  readonly recommendedHeading: Locator;
  readonly recommendedCarousel: Locator;
  readonly recommendedVisibleCards: Locator;
  readonly cartModal: CartModal;

  constructor(page: Page) {
    super(page, '/');
    this.recommendedHeading = page.getByRole('heading', { name: 'recommended items' });
    this.recommendedCarousel = page.locator('#recommended-item-carousel');
    this.recommendedVisibleCards = this.recommendedCarousel.locator('.item.active .productinfo');
    this.cartModal = new CartModal(page);
  }
}
