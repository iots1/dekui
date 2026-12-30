import type { IOption } from '@dekui/desktop-shell';

import { SAMPLE_GUEST_NAMES } from './constants/sample-guests.constants.ts';
import type { ISampleGuest } from './interfaces/sample-guest.interface.ts';
import { t } from './storybook.text.ts';

export const sampleGuests = (count: number): ISampleGuest[] =>
    Array.from({ length: count }, (_, i) => ({
        id: String(i + 1),
        name: SAMPLE_GUEST_NAMES[i % SAMPLE_GUEST_NAMES.length] ?? { th: null, en: null },
        phone: `081-000-${String(i + 1).padStart(4, '0')}`,
    }));

export const roomTypes = (): IOption[] => [
    { value: 'single', code: '1', label: t('Single') },
    { value: 'double', code: '2', label: t('Double') },
    { value: 'suite', code: '3', label: t('Suite') },
];
