/** Workspaces: another one is worked in, and the first is as it was left. */
import { expect, openDesk, runCommand, test } from './desk.util.ts';

test('a window stays on its workspace while another is worked in', async ({ page }) => {
    const desk = await openDesk(page);
    const current = page
        .getByRole('navigation', { name: 'Workspaces' })
        .locator('[aria-current="true"]');
    await runCommand(page, 'Guests');
    const guests = page.getByRole('region', { name: 'Guests' });
    const guestSearch = guests.getByRole('textbox', { name: 'Search guests' });
    await expect(guestSearch).toBeFocused();
    await page.keyboard.type('Okafor');

    await page.keyboard.press('Alt+Shift+2');
    await expect(current).toHaveText('2');
    await expect(desk).toBeFocused();
    await expect(guests).toBeHidden();

    await runCommand(page, 'Room plan');
    const plan = page.getByRole('region', { name: 'Room plan' });
    await expect(plan.getByRole('button', { name: /^101 / })).toBeFocused();

    await page.keyboard.press('Alt+Shift+1');
    await expect(current).toHaveText('1');
    await expect(guestSearch).toBeFocused();
    await expect(guestSearch).toHaveValue('Okafor');
    await expect(plan).toBeHidden();

    await page.keyboard.press('Alt+Shift+2');
    await expect(plan.getByRole('button', { name: /^101 / })).toBeFocused();
    await expect(guests).toBeHidden();
});
