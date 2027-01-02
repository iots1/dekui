/**
 * What the flows share: a page that fails its test on any error, the desktop and the palette.
 *
 * A flow does the user's work with `page.keyboard` alone, as a task has to be doable without the
 * mouse: no `click`, and no `fill` or `press` of a locator, which would put the keyboard where a
 * user could not. Locators are for looking.
 */
import { test as base, expect, type Locator, type Page } from '@playwright/test';

export { expect } from '@playwright/test';

// The demo lays its rows around the day they are first read, and books for "today": with the
// clock of the computer a run would depend on its day, and could pass midnight halfway.
const NOW = '2027-03-15T10:00:00+07:00';

export const test: typeof base = base.extend({
    page: async ({ page }, use, testInfo) => {
        const problems: string[] = [];
        page.on('console', (message) => {
            if (message.type() === 'error') problems.push(`console: ${message.text()}`);
        });
        page.on('pageerror', (error) => problems.push(`uncaught: ${error.message}`));
        page.on('requestfailed', (request) => {
            const why = request.failure()?.errorText ?? '';
            // Not what the page was still fetching when it started again, as it does for another
            // language: on a slow computer that is often a font or the rows of the demo.
            if (why !== 'net::ERR_ABORTED') problems.push(`failed: ${request.url()} ${why}`);
        });
        page.on('response', (response) => {
            if (response.status() >= 400) problems.push(`${response.status()}: ${response.url()}`);
        });
        await page.clock.setFixedTime(NOW);
        await use(page);
        // What was on screen, for the log of CI, which keeps no file of the run.
        if (testInfo.status !== testInfo.expectedStatus) {
            console.log(await page.locator('body').ariaSnapshot());
        }
        expect(problems, 'errors of the page').toEqual([]);
    },
});

/** The application, once its desktop has the keyboard: every module has started by then. */
export async function openDesk(page: Page): Promise<Locator> {
    await page.goto('/');
    const search = page.getByRole('textbox', { name: 'Search records' });
    await expect(search).toBeFocused();
    return search;
}

/** Ctrl/⌘+K, a command by its whole title, Enter. In either language. */
export async function runCommand(page: Page, title: string): Promise<void> {
    await page.keyboard.press('ControlOrMeta+k');
    const palette = page.locator('.dialog--palette');
    await expect(palette.getByRole('textbox')).toBeFocused();
    await page.keyboard.type(title);
    const titles = palette.locator('.result__title');
    await expect(titles.filter({ hasText: new RegExp(`^${title}$`) })).toBeVisible();
    // A title can be part of another, as "Calendar" is, which may be listed first.
    const above = (await titles.allTextContents()).indexOf(title);
    for (let step = 0; step < above; step += 1) await page.keyboard.press('ArrowDown');
    await expect(
        palette.getByRole('option', { selected: true }).locator('.result__title'),
    ).toHaveText(title);
    await page.keyboard.press('Enter');
    await expect(palette).toHaveCount(0);
}
