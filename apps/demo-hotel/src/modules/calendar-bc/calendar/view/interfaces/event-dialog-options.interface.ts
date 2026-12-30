import type { Option } from '@dekui/desktop-shell';

import type { IEventForm } from '../../domain/interfaces/event-form.interface.ts';

export interface IEventDialogOptions {
    title: string;
    values: Partial<IEventForm>;
    calendars: Option[];
    rooms: Option[];
    check: (values: Partial<IEventForm>) => { field: keyof IEventForm; message: string }[];
}
