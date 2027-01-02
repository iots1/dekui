/** The desktop, and every page it offers: each shows what it has read, and closes. */
import { expect, openDesk, runCommand, test } from './desk.util.ts';

/** Each page the desktop offers, and something it can only show once its rows are there. */
const PAGES = [
    { title: 'Guests', role: 'cell', name: 'Amara Okafor' },
    { title: 'Room plan', role: 'button', name: /^101 .*Amara Okafor/ },
    { title: 'Room calendar', role: 'gridcell', name: /^101, .*Amara Okafor/ },
    { title: 'Reservations', role: 'cell', name: 'Dalia Haddad' },
    { title: 'Rental contracts', role: 'cell', name: 'L-2026-0001' },
    { title: 'Calendar', role: 'gridcell', name: /Front desk briefing/ },
] as const;

test('the desktop shows today and answers to the keyboard', async ({ page }) => {
    await openDesk(page);
    await expect(page.getByRole('region', { name: 'Arriving today' })).toContainText(
        'Dalia Haddad',
    );
    await expect(page.getByRole('contentinfo')).toContainText('Commands');

    await page.keyboard.press('F1');
    const help = page.getByRole('dialog', { name: 'Keyboard shortcuts' });
    await expect(help).toContainText('User menu');
    await page.keyboard.press('Escape');
    await expect(help).toHaveCount(0);
});

test('every page opens from the palette and closes', async ({ page }) => {
    const desk = await openDesk(page);
    // A page that the desktop gains is added to PAGES, or this says so.
    await expect(
        page.getByRole('toolbar', { name: 'Desktop shortcuts' }).getByRole('button'),
    ).toHaveText(PAGES.map(({ title }) => title));

    for (const { title, role, name } of PAGES) {
        await test.step(title, async () => {
            await runCommand(page, title);
            const win = page.getByRole('region', { name: title, exact: true });
            await expect(win.getByRole(role, { name }).first()).toBeVisible();
            await page.keyboard.press('Alt+w');
            await expect(win).toHaveCount(0);
            await expect(desk).toBeFocused();
        });
    }
});
