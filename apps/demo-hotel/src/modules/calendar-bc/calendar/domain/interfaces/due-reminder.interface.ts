import type { LocalizedText } from '@dekui/desktop-shell';

export interface IDueReminder {
    /** One for each reminder of each occurrence, so that it goes out once. */
    key: string;
    title: LocalizedText;
    starts_at: string;
}
