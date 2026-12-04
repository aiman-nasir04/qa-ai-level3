import type { Page } from '@playwright/test';
import { Footer } from './components/Footer';
import { Header } from './components/Header';
import { Sidebar } from './components/Sidebar';

export abstract class BasePage {
  readonly header: Header;
  readonly footer: Footer;
  readonly sidebar: Sidebar;

  protected constructor(
    readonly page: Page,
    readonly path: string,
  ) {
    this.header = new Header(page);
    this.footer = new Footer(page);
    this.sidebar = new Sidebar(page);
  }

  async goto(): Promise<void> {
    await this.page.goto(this.path, { waitUntil: 'domcontentloaded' });
  }

  /**
   * Script-driven widgets (accordion, cart delete, carousel, subscribe) only work once page scripts
   * have attached their handlers, which is reliably true after the `load` event (A25). This waits for
   * an explicit browser event, not a fixed delay.
   */
  async waitForPageScripts(): Promise<void> {
    await this.page.waitForLoadState('load');
  }
}
