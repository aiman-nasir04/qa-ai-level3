import type { BrowserContext } from '@playwright/test';

/**
 * Third-party ad, consent and analytics hosts observed during discovery (site-audit-report.md R1).
 * Blocking them is a test-environment control to prevent click interception by overlays; it does not
 * change the product under test. Disable with BLOCK_ADS=false to observe the raw site.
 */
export const AD_HOST_PATTERN =
  /(^|\.)(googlesyndication\.com|doubleclick\.net|googleadservices\.com|adservice\.google\.[a-z.]+|fundingchoicesmessages\.google\.com|google-analytics\.com|googletagmanager\.com)$/;

export async function blockThirdPartyAds(context: BrowserContext): Promise<void> {
  await context.route(
    (url) => AD_HOST_PATTERN.test(url.hostname),
    (route) => route.abort('blockedbyclient'),
  );
}
