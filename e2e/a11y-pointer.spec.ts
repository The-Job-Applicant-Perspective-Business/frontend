import { test, expect } from '@playwright/test';

/**
 * Custom House-Rule A11Y Suite: Pointer Cursor Check (Issue #27)
 * Standard WCAG 2.2 AA / Section 508 do not require cursor:pointer,
 * so this runs separately from e2e/accessibility.spec.ts to keep
 * the core axe-core smoke scan fast.
 */
const CANDIDATE_ROUTES = [
  '/',
  '/who-we-are',
  '/job-insights',
  '/career-fairs',
  '/ai-tools',
  '/self-care-tools',
  '/us-govt-financial-support',
  '/privacy-policy',
];

test.describe('House-rule a11y: cursor:pointer on human-clickable links', () => {
  for (const route of CANDIDATE_ROUTES) {
    test(`${route} — all visible clickable links use cursor:pointer`, async ({ page }) => {
      await page.goto(route, { waitUntil: 'networkidle' });

      const offenders = await page.evaluate(() => {
        const results: Array<{
          tag: string;
          text: string;
          href: string | null;
          cursor: string;
        }> = [];

        const candidates = document.querySelectorAll<HTMLElement>(
          'a[href], button:not([disabled]), [role="link"], [role="button"]:not([aria-disabled="true"])',
        );

        for (const el of candidates) {
          const style = window.getComputedStyle(el);
          if (style.display === 'none' || style.visibility === 'hidden' || style.opacity === '0') {
            continue;
          }
          const rect = el.getBoundingClientRect();
          if (rect.width === 0 || rect.height === 0) {
            continue;
          }
          if (style.pointerEvents === 'none') {
            continue;
          }
          // Ignore skip links or purely off-screen sr-only anchors
          if (el.classList.contains('sr-only')) {
            continue;
          }

          if (style.cursor !== 'pointer') {
            results.push({
              tag: el.tagName.toLowerCase(),
              text: (el.innerText || el.getAttribute('aria-label') || '').trim().slice(0, 60),
              href: el.getAttribute('href'),
              cursor: style.cursor,
            });
          }
        }

        return results;
      });

      expect(
        offenders,
        `Found clickable element(s) without cursor:pointer on ${route}:\n${JSON.stringify(offenders, null, 2)}`,
      ).toEqual([]);
    });
  }
});
