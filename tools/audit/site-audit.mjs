// Discovery-only audit: read-only navigation of public pages plus an anonymous cart check; no account or form submission.
import { chromium } from '@playwright/test';

const BASE = 'https://automationexercise.com';
const pages = [
  '/',
  '/login',
  '/products',
  '/products?search=top',
  '/product_details/1',
  '/view_cart',
  '/contact_us',
  '/category_products/1',
  '/brand_products/Polo',
  '/checkout',
];

async function launch() {
  try {
    return await chromium.launch();
  } catch {
    return await chromium.launch({ channel: 'msedge' });
  }
}

const browser = await launch();
const page = await (await browser.newContext()).newPage();
const results = {};

for (const path of pages) {
  const consoleErrors = [];
  const failedRequests = [];
  page.removeAllListeners('console');
  page.removeAllListeners('requestfailed');
  page.on('console', (m) => {
    if (m.type() === 'error') consoleErrors.push(m.text().slice(0, 140));
  });
  page.on('requestfailed', (r) => failedRequests.push(new URL(r.url()).hostname));
  const t0 = Date.now();
  const resp = await page
    .goto(BASE + path, { waitUntil: 'domcontentloaded', timeout: 45000 })
    .catch((e) => ({ status: () => 'ERR ' + e.message.slice(0, 80) }));
  const loadMs = Date.now() - t0;
  const info = await page.evaluate(() => ({
    title: document.title,
    finalUrl: location.pathname + location.search,
    headings: [...document.querySelectorAll('h2,h3,h4')]
      .map((h) => h.textContent.trim())
      .filter(Boolean)
      .slice(0, 8),
    dataQa: [
      ...new Set(
        [...document.querySelectorAll('[data-qa]')].map(
          (e) => `${e.tagName.toLowerCase()}[${e.getAttribute('data-qa')}]`,
        ),
      ),
    ],
    formIds: [...document.querySelectorAll('input[id],select[id],textarea[id],button[id]')]
      .map((e) => `${e.tagName.toLowerCase()}#${e.id}`)
      .slice(0, 30),
    labels: document.querySelectorAll('label').length,
    inputsWithoutLabel: [...document.querySelectorAll('input:not([type=hidden]),textarea,select')].filter(
      (e) => !e.labels?.length && !e.getAttribute('aria-label'),
    ).length,
    imgsWithoutAlt: [...document.querySelectorAll('img')].filter((i) => !i.getAttribute('alt')).length,
    adSlots: document.querySelectorAll('ins.adsbygoogle').length,
    iframes: document.querySelectorAll('iframe').length,
    productCards: document.querySelectorAll('.features_items .product-image-wrapper').length,
    cartRows: document.querySelectorAll('#cart_info_table tbody tr').length,
    bodySnippet: document.body.innerText.replace(/\s+/g, ' ').slice(0, 160),
  }));
  results[path] = {
    status: resp?.status?.(),
    loadMs,
    ...info,
    consoleErrors: consoleErrors.length,
    consoleSample: consoleErrors.slice(0, 2),
    failedHosts: [...new Set(failedRequests)],
  };
}

await page.goto(BASE + '/product_details/1', { waitUntil: 'domcontentloaded' });
await page.locator('#quantity').fill('4');
await page.getByRole('button', { name: /add to cart/i }).click();
const modal = page.locator('#cartModal');
await modal.waitFor({ state: 'visible', timeout: 15000 }).catch(() => {});
results.addToCartModal = {
  visible: await modal.isVisible(),
  text: (await modal.innerText().catch(() => '')).replace(/\s+/g, ' ').slice(0, 120),
};

await page.goto(BASE + '/view_cart', { waitUntil: 'domcontentloaded' });
results.cartAfterAdd = await page.evaluate(() =>
  [...document.querySelectorAll('#cart_info_table tbody tr')].map((r) => ({
    name: r.querySelector('.cart_description h4')?.textContent.trim(),
    price: r.querySelector('.cart_price')?.textContent.trim(),
    qty: r.querySelector('.cart_quantity')?.textContent.trim(),
    total: r.querySelector('.cart_total')?.textContent.trim(),
  })),
);
await page
  .getByText('Proceed To Checkout')
  .click()
  .catch(() => {});
const checkoutModal = page.locator('#checkoutModal');
await checkoutModal.waitFor({ state: 'visible', timeout: 10000 }).catch(() => {});
results.checkoutAnonymous = {
  modalText: (await checkoutModal.innerText().catch(() => '')).replace(/\s+/g, ' ').slice(0, 140),
};

results.browser = browser.version();
await browser.close();
console.log(JSON.stringify(results, null, 1));
