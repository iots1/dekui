/** Two languages: the words turn to Thai and back. */
import { expect, openDesk, runCommand, test } from './desk.util.ts';

test('the language changes to Thai and back, and the words with it', async ({ page }) => {
    await openDesk(page);
    const html = page.locator('html');

    // The application starts again in the chosen language.
    await runCommand(page, 'Language');
    await expect(html).toHaveAttribute('lang', 'th');
    await expect(page.getByRole('textbox', { name: 'ค้นหาข้อมูล' })).toBeFocused();
    await expect(page.getByRole('contentinfo')).toContainText('สั่งงาน');

    await runCommand(page, 'ผู้เข้าพัก');
    const guests = page.getByRole('region', { name: 'ผู้เข้าพัก' });
    await expect(guests.getByRole('textbox', { name: 'ค้นหาผู้เข้าพัก' })).toBeFocused();
    await expect(guests.getByRole('cell', { name: 'อมรา โอคาฟอร์' })).toBeVisible();

    // The window that had the keyboard is open again, now in English.
    await runCommand(page, 'ภาษา');
    await expect(html).toHaveAttribute('lang', 'en');
    const english = page.getByRole('region', { name: 'Guests' });
    await expect(english.getByRole('textbox', { name: 'Search guests' })).toBeFocused();
    await expect(english.getByRole('cell', { name: 'Amara Okafor' })).toBeVisible();
});
