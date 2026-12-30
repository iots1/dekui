import type { ILocalizedText } from '@dekui/desktop-shell';

export interface IDueReminder {
    /** One for each reminder of each occurrence, so that it goes out once. */
    key: string;
    title: ILocalizedText;
    starts_at: string;
}
