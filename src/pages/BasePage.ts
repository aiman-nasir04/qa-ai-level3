import type { Page } from '@playwright/test';
import { Header } from './components/Header';

export abstract class BasePage {
  readonly header: Header;

  protected constructor(
    readonly page: Page,
    readonly path: string,
  ) {
    this.header = new Header(page);
  }

  async goto(): Promise<void> {
    await this.page.goto(this.path, { waitUntil: 'domcontentloaded' });
  }
}
