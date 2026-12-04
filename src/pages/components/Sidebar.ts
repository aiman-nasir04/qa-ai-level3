import { expect, type Locator, type Page } from '@playwright/test';

export interface SidebarBrand {
  name: string;
  count: number;
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/** Left sidebar with the category accordion and the brand list (home, products, category and brand pages). */
export class Sidebar {
  readonly categories: Locator;
  readonly brandLinks: Locator;

  constructor(readonly page: Page) {
    this.categories = page.locator('#accordian');
    this.brandLinks = page.locator('.brands-name').getByRole('link');
  }

  async openCategory(usertype: string, category: string): Promise<void> {
    // The toggle's accessible name starts with an icon glyph, e.g. "<glyph> Women"; anchor on the end only.
    const toggle = this.categories.getByRole('link', { name: new RegExp(`(^|\\W)${escapeRegExp(usertype)}$`) });
    const link = this.page.locator(`#${usertype}`).getByRole('link', { name: category, exact: true });
    // The accordion is driven by Bootstrap JS (A25); verified that clicks before the `load` event are lost.
    await this.page.waitForLoadState('load');
    await toggle.click();
    await expect(link).toBeVisible();
    await link.click();
  }

  brandLink(name: string): Locator {
    // Link text is "(count)Brand", so match the brand name after the count.
    return this.brandLinks.filter({ hasText: new RegExp(`^\\s*\\(\\d+\\)\\s*${escapeRegExp(name)}\\s*$`) });
  }

  async readBrands(): Promise<SidebarBrand[]> {
    // textContent, not innerText: the sidebar applies a CSS uppercase transform.
    const texts = await this.brandLinks.allTextContents();
    return texts.map((text) => {
      const match = /^\s*\((\d+)\)\s*(.+?)\s*$/.exec(text);
      if (!match?.[1] || !match[2]) throw new Error(`Unrecognised brand link text: "${text}"`);
      return { name: match[2], count: Number(match[1]) };
    });
  }
}
