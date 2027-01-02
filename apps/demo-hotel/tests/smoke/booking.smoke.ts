/** A form with a lookup field: a new reservation picks its guest by typing. */
import { expect, openDesk, runCommand, test } from './desk.util.ts';

test('a stay is booked for a guest who is picked by typing the name', async ({ page }) => {
    await openDesk(page);
    await runCommand(page, 'Reservations');
    const stays = page.getByRole('region', { name: 'Reservations' });
    await expect(stays.getByRole('cell', { name: 'Dalia Haddad' })).toBeVisible();

    await page.keyboard.press('Alt+a');
    const booking = page.getByRole('dialog', { name: 'New reservation' });
    const guest = booking.getByRole('combobox', { name: 'Guest' });
    await expect(guest).toBeFocused();
    // In one input, as a paste is. Letter by letter, the row that shows may be the answer to the
    // letters before, and the field refuses Enter until the last answer is there.
    await page.keyboard.insertText('Hana');
    await expect(booking.getByRole('option', { name: 'Hana Sato' })).toBeVisible();
    await page.keyboard.press('Enter');
    await expect(guest).toHaveValue('Hana Sato');

    // Arrival and nights are filled in already: today, for one night.
    await page.keyboard.press('Tab');
    await page.keyboard.press('Tab');
    await page.keyboard.press('Tab');
    await expect(booking.getByRole('combobox', { name: 'Room' })).toBeFocused();
    await page.keyboard.type('102');
    await expect(booking.getByRole('option', { name: /^102 / })).toBeVisible();
    // The first Enter takes the room, the second books.
    await page.keyboard.press('Enter');
    await page.keyboard.press('Enter');
    await expect(booking).toHaveCount(0);
    await expect(page.getByText('Reservation made')).toBeVisible();

    await page.keyboard.type('Hana');
    await expect(stays.getByRole('row', { name: /Hana Sato 102 .* Booked/ })).toBeVisible();
});
