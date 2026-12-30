/** What the calendar hands the drawing of each of its views. */
import type { CalendarEntry, CalendarRange } from './calendar.type.ts';

export type PressKind = 'move' | 'resize';

export interface DrawState {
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
    selection: CalendarRange | null;
    pickedId: string | null;
    entries: CalendarEntry[];
    /** An entry on its way somewhere else, as it would be. */
    preview: CalendarEntry | null;
    onPress: (event: MouseEvent, entry: CalendarEntry, kind: PressKind) => void;
    onDayView: (day: string) => void;
}

export interface Drawing {
    nodes: HTMLElement[];
    /** The id of the element the cursor is on. */
    activeId: string | null;
}
