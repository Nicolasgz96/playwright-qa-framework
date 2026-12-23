import type { Locator, Page } from '@playwright/test';

/**
 * Screenshot with a red outline (border only, no fill) around what the reader should look at.
 *
 * The outline is a temporary element drawn on top of the page, positioned from each target's on-screen box, so it
 * never changes the page itself. It is removed right after the screenshot. Targets that are not visible are skipped.
 */
export async function screenshotWithHighlight(
  page: Page,
  targets: Locator | Locator[],
  options: { path?: string; padding?: number } = {},
): Promise<Buffer> {
  const padding = options.padding ?? 6;
  const boxes: { x: number; y: number; width: number; height: number }[] = [];
  for (const target of Array.isArray(targets) ? targets : [targets]) {
    if (!(await target.count())) continue;
    const element = target.first();
    await element.scrollIntoViewIfNeeded().catch(() => undefined);
    const box = await element.boundingBox().catch(() => null);
    if (!box || box.width <= 0 || box.height <= 0) continue;
    // Page coordinates taken right after each measurement, so scrolling to a later target does not shift earlier outlines.
    const scroll = await page.evaluate(() => ({ x: window.scrollX, y: window.scrollY }));
    boxes.push({ x: box.x + scroll.x, y: box.y + scroll.y, width: box.width, height: box.height });
  }

  await page.evaluate(({ boxes, padding }) => {
    for (const box of boxes) {
      const outline = document.createElement('div');
      outline.setAttribute('data-qa-highlight', '');
      Object.assign(outline.style, {
        position: 'absolute', left: `${box.x - padding}px`, top: `${box.y - padding}px`,
        width: `${box.width + padding * 2}px`, height: `${box.height + padding * 2}px`,
        border: '3px solid #E00000', borderRadius: '4px', boxSizing: 'border-box', pointerEvents: 'none', zIndex: '2147483647',
      });
      document.body.appendChild(outline);
    }
  }, { boxes, padding });

  try {
    return await page.screenshot({ path: options.path });
  } finally {
    await page.evaluate(() => document.querySelectorAll('[data-qa-highlight]').forEach(element => element.remove())).catch(() => undefined);
  }
}
