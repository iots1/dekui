import type { CalendarRange } from '@dekui/desktop-shell';

import type { IOccurrence } from '../../domain/interfaces/occurrence.interface.ts';

export interface IEventActions {
    add: (range: CalendarRange) => Promise<void>;
    open: (occurrence: IOccurrence) => Promise<void>;
    move: (occurrence: IOccurrence, to: CalendarRange) => Promise<void>;
    remove: (occurrence: IOccurrence) => Promise<void>;
}
