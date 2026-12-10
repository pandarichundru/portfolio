import { test, expect } from '@playwright/test';

test('loads without script errors', async ({ page }) => {
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto('/');
  await expect(page.locator('h1')).toContainText('Pandari Chundru');
  expect(errors).toEqual([]);
});

test('nav scroll-spy follows clicks', async ({ page }) => {
  await page.goto('/');
  await page.click('#nav a[data-t="about"]');
  await expect(page.locator('#nav a[data-t="about"]')).toHaveAttribute('aria-current', 'location');
});

test('project filter shows matching cards', async ({ page }) => {
  await page.goto('/');
  await page.locator('#filterSeg label', { hasText: 'AI' }).click();
  await expect.poll(() => page.locator('.proj:not([hidden])').count()).toBe(2);
});

test('theme persists across reloads', async ({ page }) => {
  await page.goto('/');
  await page.locator('#themeSeg label', { hasText: 'Dark' }).click();
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
});

test('case study opens and Escape closes it', async ({ page }) => {
  await page.goto('/');
  await page.locator('.case-btn').first().click();
  await expect(page.locator('#caseDialog')).toHaveAttribute('open', '');
  await page.keyboard.press('Escape');
  await expect(page.locator('#caseDialog')).not.toHaveAttribute('open', '');
});

test('keyboard shortcut T cycles theme', async ({ page }) => {
  await page.goto('/');
  await page.keyboard.press('t');
  await expect(page.locator('#toast')).toContainText('Theme');
});

test('docked flashcard never overlaps the hovered panel text', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  const dock = page.locator('.dock .thumb');
  await expect(dock).toBeVisible();
  for (const i of [0, 2, 5]) {
    const row = page.locator('.proj').nth(i);
    await row.scrollIntoViewIfNeeded();
    await row.hover();
    await expect(dock).toContainText(await row.locator('.thumb .fc-head strong').first().textContent());
    const overlap = await page.evaluate((idx) => {
      const d = document.querySelector('.dock .thumb').getBoundingClientRect();
      const r = document.querySelectorAll('.proj')[idx];
      return [...r.querySelectorAll('h3, p, .project-tags, .project-links, .cat')].some((e) => {
        const b = e.getBoundingClientRect();
        return !(b.right < d.left || b.left > d.right || b.bottom < d.top || b.top > d.bottom);
      });
    }, i);
    expect(overlap).toBe(false);
  }
});

test('touch targets are at least 44px on mobile', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  const page = await ctx.newPage();
  await page.goto('/');
  const small = await page.evaluate(() => [...document.querySelectorAll('a, button, label, summary')]
    .filter((e) => { const b = e.getBoundingClientRect(); return b.width && b.height && getComputedStyle(e).visibility !== 'hidden' && (b.height < 44 || b.width < 44); })
    .map((e) => (e.textContent || e.className).trim().slice(0, 30)));
  expect(small).toEqual([]);
  await ctx.close();
});

test('contact buttons keep their order and the CV link is intact', async ({ page }) => {
  await page.goto('/');
  const labels = await page.locator('#contact :is(a, button):visible').allTextContents();
  expect(labels.map((t) => t.replace(/\s+/g, ''))).toEqual(['github.com/pandarichundru', 'Copylink', 'OpenGitHub↗', 'LinkedIn↗', 'Résumé(PDF)']);
  await expect(page.locator('#resumeBtn')).toHaveAttribute('href', 'assets/Pandari_Chundru_CV.pdf');
});
