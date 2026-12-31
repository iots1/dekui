import type { ChangeKind } from '../types/change-kind.type.ts';
import type { ICalendarEntry } from './calendar-entry.interface.ts';

export interface IPress {
    kind: ChangeKind | 'select';
    entry: ICalendarEntry | null;
    /** The moment under the pointer when it went down. */
    at: string;
    isAllDay: boolean;
    hasMoved: boolean;
}
