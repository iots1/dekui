import type { IOption } from '@dekui/desktop-shell';

import type { IEventForm } from '../../domain/interfaces/event-form.interface.ts';

export interface IEventDialogOptions {
    title: string;
    values: Partial<IEventForm>;
    calendars: IOption[];
    rooms: IOption[];
    check: (values: Partial<IEventForm>) => { field: keyof IEventForm; message: string }[];
}
