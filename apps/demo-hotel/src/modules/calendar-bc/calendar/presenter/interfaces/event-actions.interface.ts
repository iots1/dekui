import type { ICalendarRange } from '@dekui/desktop-shell';

import type { IOccurrence } from '../../domain/interfaces/occurrence.interface.ts';

export interface IEventActions {
    add: (range: ICalendarRange) => Promise<void>;
    open: (occurrence: IOccurrence) => Promise<void>;
    move: (occurrence: IOccurrence, to: ICalendarRange) => Promise<void>;
    remove: (occurrence: IOccurrence) => Promise<void>;
}
