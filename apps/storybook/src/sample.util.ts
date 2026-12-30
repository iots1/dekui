import type { LocalizedText, Option } from '@dekui/desktop-shell';

import { t } from './storybook.text.ts';

/** Made-up guests, in the shape the API sends them. */
export interface SampleGuest {
    id: string;
    name: LocalizedText;
    phone: string;
}

const NAMES: LocalizedText[] = [
    { th: 'สมชาย ใจดี', en: 'Somchai Jaidee' },
    { th: 'สุดา แก้วมณี', en: 'Suda Kaewmanee' },
    { th: 'อนันต์ ศรีสุข', en: 'Anan Srisuk' },
    { th: 'มาลี ทองคำ', en: 'Malee Thongkham' },
    { th: null, en: 'Alex Morgan' },
];

export const sampleGuests = (count: number): SampleGuest[] =>
    Array.from({ length: count }, (_, i) => ({
        id: String(i + 1),
        name: NAMES[i % NAMES.length] ?? { th: null, en: null },
        phone: `081-000-${String(i + 1).padStart(4, '0')}`,
    }));

export const roomTypes = (): Option[] => [
    { value: 'single', code: '1', label: t('Single') },
    { value: 'double', code: '2', label: t('Double') },
    { value: 'suite', code: '3', label: t('Suite') },
];
