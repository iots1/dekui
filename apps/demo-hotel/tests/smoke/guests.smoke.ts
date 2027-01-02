/** A list page: a guest is found, added, changed and deleted. */
import type { Page } from '@playwright/test';

import { expect, openDesk, runCommand, test } from './desk.util.ts';

/** An item of the open menu, by the number it is shown with. */
async function pick(page: Page, name: string): Promise<void> {
    const item = page.getByRole('menuitem', { name });
    await expect(item).toBeVisible();
    await page.keyboard.press(await item.locator('kbd').innerText());
}

test('a guest is searched for, added, edited and deleted', async ({ page }) => {
    const desk = await openDesk(page);
    // The front desk, who the demo starts as, may not delete a guest. The manager may.
    await page.keyboard.press('Alt+0');
    await pick(page, 'Sign in as…');
    await pick(page, 'Manager');
    await expect(page.getByRole('button', { name: 'Hotel Desk Manager' })).toBeVisible();
    await expect(desk).toBeFocused();

    await runCommand(page, 'Guests');
    const guests = page.getByRole('region', { name: 'Guests' });
    const search = guests.getByRole('textbox', { name: 'Search guests' });
    await expect(search).toBeFocused();
    // The headings are a row too.
    const rows = guests.getByRole('row');

    await page.keyboard.type('Okafor');
    await expect(rows).toHaveCount(2);
    await expect(rows.last()).toContainText('Amara Okafor');
    await page.keyboard.press('Escape');
    await expect(rows.nth(2)).toBeVisible();

    await page.keyboard.press('Alt+a');
    const added = page.getByRole('dialog', { name: 'New guest' });
    await expect(added.getByRole('textbox', { name: 'Name (Thai)' })).toBeFocused();
    await page.keyboard.type('แขกทดสอบ');
    await page.keyboard.press('Tab');
    await page.keyboard.type('Smoke Testguest');
    await page.keyboard.press('Tab');
    await page.keyboard.type('080-000-0000');
    await page.keyboard.press('Enter');
    await expect(added).toHaveCount(0);
    await expect(page.getByText('Guest saved')).toBeVisible();

    await expect(search).toBeFocused();
    await page.keyboard.type('Smoke');
    await expect(rows).toHaveCount(2);
    await expect(rows.last()).toContainText('Smoke Testguest');
    await expect(rows.last()).toContainText('080-000-0000');

    await page.keyboard.press('Enter');
    const edited = page.getByRole('dialog', { name: 'Edit guest' });
    await expect(edited.getByRole('textbox', { name: 'Name (Thai)' })).toBeFocused();
    await page.keyboard.press('Tab');
    await page.keyboard.press('Tab');
    await expect(edited.getByRole('textbox', { name: 'Phone' })).toBeFocused();
    await page.keyboard.press('ControlOrMeta+a');
    await page.keyboard.type('080-111-1111');
    await page.keyboard.press('Enter');
    await expect(edited).toHaveCount(0);
    await expect(rows.last()).toContainText('080-111-1111');

    await page.keyboard.press('Alt+d');
    const question = page.getByRole('dialog', { name: 'Delete this guest?' });
    await expect(question).toContainText('Smoke Testguest');
    await page.keyboard.press('y');
    await expect(page.getByText('Guest deleted')).toBeVisible();
    await expect(guests.getByText('No guest found')).toBeVisible();
});
