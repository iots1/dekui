import type { ILocalizedText, IOption } from '@dekui/desktop-shell';

import type { ISampleGuest } from './interfaces/sample-guest.interface.ts';
import { t } from './storybook.text.ts';

const NAMES: ILocalizedText[] = [
    { th: 'สมชาย ใจดี', en: 'Somchai Jaidee' },
    { th: 'สุดา แก้วมณี', en: 'Suda Kaewmanee' },
    { th: 'อนันต์ ศรีสุข', en: 'Anan Srisuk' },
    { th: 'มาลี ทองคำ', en: 'Malee Thongkham' },
    { th: null, en: 'Alex Morgan' },
];

export const sampleGuests = (count: number): ISampleGuest[] =>
    Array.from({ length: count }, (_, i) => ({
        id: String(i + 1),
        name: NAMES[i % NAMES.length] ?? { th: null, en: null },
        phone: `081-000-${String(i + 1).padStart(4, '0')}`,
    }));

export const roomTypes = (): IOption[] => [
    { value: 'single', code: '1', label: t('Single') },
    { value: 'double', code: '2', label: t('Double') },
    { value: 'suite', code: '3', label: t('Suite') },
];
