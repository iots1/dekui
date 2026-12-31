import type { ChangeKind } from '../types/change-kind.type.ts';
import type { ICalendarEntry } from './calendar-entry.interface.ts';
import type { ICalendarRange } from './calendar-range.interface.ts';
import type { IPoint } from './point.interface.ts';

export interface IDrawState {
    /** For element ids: a page may be open in several windows. */
    id: string;
    /** The days on screen, or the month shown. */
    days: string[];
    weeks: string[][];
    month: string;
    /** The cursor. */
    day: string;
    minutes: number;
    /** The cursor is in the row of whole days, not on the hours. */
    isInAllDay: boolean;
    /** The stretch selected with Shift or a drag. */
    selection: ICalendarRange | null;
    pickedId: string | null;
    entries: ICalendarEntry[];
    /** An entry on its way somewhere else, as it would be. */
    preview: ICalendarEntry | null;
    onPress: (event: MouseEvent, entry: ICalendarEntry, kind: ChangeKind) => void;
    onDayView: (day: string) => void;
    /** All the entries of a day are asked for, at that point of the screen. */
    onDayList: (day: string, at: IPoint) => void;
}
