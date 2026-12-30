import { createForm, h, toast, type FormSection } from '@dekui/desktop-shell';
import type { Meta, StoryObj } from '@storybook/html-vite';

import { roomTypes, sampleGuests } from '../sample.util.ts';
import { t } from '../storybook.text.ts';

interface Booking {
    name_th: string;
    room_type: string;
    room: string;
    arrival_date: string;
    arrival_time: string;
    nights: number;
    card_number: string;
    company: string;
    has_breakfast: boolean;
    note: string;
}

const companies = sampleGuests(5).map((g) => ({ label: g.name.en ?? '' }));

const schema = (): FormSection<Booking>[] => [
    {
        id: 'stay',
        title: t('Stay'),
        groups: [
            {
                fields: [
                    { name: 'name_th', label: t('Name (Thai)'), required: true, span: 6 },
                    {
                        name: 'room_type',
                        label: t('Room type'),
                        type: 'select',
                        options: roomTypes(),
                        span: 3,
                    },
                    {
                        name: 'room',
                        label: t('Room'),
                        type: 'combobox',
                        options: ['101', '102', '201', '202'].map((n) => ({ value: n, label: n })),
                        span: 3,
                    },
                    { name: 'arrival_date', label: t('Arrival'), type: 'date', required: true },
                    { name: 'arrival_time', label: t('Time'), type: 'time' },
                    { name: 'nights', label: t('Nights'), type: 'number' },
                    { name: 'card_number', label: t('Card number'), type: 'digits', maxLength: 13 },
                    {
                        name: 'company',
                        label: t('Company'),
                        type: 'lookup',
                        search: (keyword) =>
                            Promise.resolve(
                                companies.filter((c) =>
                                    c.label.toLowerCase().includes(keyword.toLowerCase()),
                                ),
                            ),
                        span: 6,
                    },
                    { name: 'has_breakfast', label: t('Breakfast'), type: 'checkbox', span: 6 },
                    { name: 'note', label: t('Note'), type: 'textarea', span: 12 },
                ],
            },
        ],
    },
];

const meta: Meta = { title: 'Widgets/Form' };
export default meta;

/** Every field type. Tab moves on, Enter presses the button. */
export const AllFields: StoryObj = {
    render: () => {
        const check = h(
            'button',
            { type: 'button', class: 'btn btn--primary' },
            t('Check the form'),
        );
        const form = createForm<Booking>(schema(), { submitButton: check });
        form.load({});
        check.addEventListener('click', () => {
            const [first] = form.validate();
            if (first === undefined) toast(t('The form is complete'), 'success');
            else form.focus(first.name);
        });
        return h('div', {}, form.el, check);
    },
};
