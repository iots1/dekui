import type { CalendarSource } from '../types/calendar-source.type.ts';
import type { CalendarViewName } from '../types/calendar-view-name.type.ts';
import type { ChangeKind } from '../types/change-kind.type.ts';
import type { ICalendarEntry } from './calendar-entry.interface.ts';
import type { ICalendarRange } from './calendar-range.interface.ts';

export interface ICalendar {
    el: HTMLElement;
    /** Draws from `source`, which is asked for the days on screen each time. */
    show: (source: CalendarSource) => void;
    focus: () => void;
    readonly view: CalendarViewName;
    setView: (view: CalendarViewName) => void;
    /** The cursor's day. */
    readonly day: string;
    goTo: (day: string) => void;
    /** A month, a week or a day back or forward, as the view has it. */
    turn: (step: number) => void;
    /** The words for what is on screen, such as the month. */
    readonly title: string;
    /** The entry the keys act on: picked with Tab, or the only one under the cursor. */
    readonly entry: ICalendarEntry | null;
    /** What a new entry would take: the selection, or the cursor. */
    readonly selection: ICalendarRange;
    /** Picks an entry of the cursor's day, as Tab would, such as one that was searched for. */
    pick: (id: string) => void;
    /** Takes the arrows for that entry; false when it may not change. */
    adjust: (kind: ChangeKind) => boolean;
}
