import { createRecordList, localized, toast } from '@dekui/desktop-shell';
import type { Meta, StoryObj } from '@storybook/html-vite';

import type { ISampleGuest } from '../interfaces/sample-guest.interface.ts';
import { sampleGuests } from '../sample.util.ts';
import { t } from '../storybook.text.ts';

function render(count: number): HTMLElement {
    let guests = sampleGuests(count);
    const list = createRecordList<ISampleGuest>({
        label: t('Guests arriving today'),
        empty: t('No one arrives today'),
        render: (guest) => localized(guest.name),
        onOpen: (guest) => toast(t('Opened {name}', { name: localized(guest.name) })),
        onRemove: (guest) => {
            guests = guests.filter((other) => other.id !== guest.id);
            list.set(guests);
            toast(t('Removed {name}', { name: localized(guest.name) }));
        },
    });
    list.set(guests);
    return list.el;
}

const meta: Meta = { title: 'Widgets/Record list' };
export default meta;

/** ↑↓ moves, Enter opens, Delete removes. */
export const Arrivals: StoryObj = { render: () => render(4) };
export const Empty: StoryObj = { render: () => render(0) };
