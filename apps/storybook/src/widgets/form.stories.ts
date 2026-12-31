import { createForm, h, toast, type IFormSection } from '@dekui/desktop-shell';
import type { Meta, StoryObj } from '@storybook/html-vite';

import { roomTypes, sampleGuests } from '../sample.util.ts';
import { t } from '../storybook.text.ts';
import type { IBooking } from './interfaces/booking.interface.ts';

const companies = sampleGuests(5).map((guest) => ({ label: guest.name.en ?? '' }));
const guests = sampleGuests(5).map((guest) => ({ id: guest.id, label: guest.name.en ?? '' }));

const schema = (): IFormSection<IBooking>[] => [
    {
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
                        options: ['101', '102', '201', '202'].map((room) => ({
                            value: room,
                            label: room,
                        })),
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
                                companies.filter((company) =>
                                    company.label.toLowerCase().includes(keyword.toLowerCase()),
                                ),
                            ),
                        span: 6,
                    },
                    {
                        name: 'guest_id',
                        label: t('Guest'),
                        type: 'lookup',
                        // Only a row picked counts: the field then holds its id.
                        isPickOnly: true,
                        search: (keyword) =>
                            Promise.resolve(
                                guests.filter((guest) =>
                                    guest.label.toLowerCase().includes(keyword.toLowerCase()),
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
        const form = createForm<IBooking>(schema(), { submitButton: check });
        form.load({});
        check.addEventListener('click', () => {
            const [first] = form.validate();
            if (first === undefined) toast(t('The form is complete'), 'success');
            else form.focus(first.name);
        });
        return h('div', {}, form.el, check);
    },
};
