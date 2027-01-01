import type {
    CalendarViewName,
    ICalendarEntry,
    ICalendarRange,
    ILookupItem,
    ISegment,
} from '@dekui/desktop-shell';

import type { PageView } from '../../../../../shared/domain/types/page-view.type.ts';

export interface ICalendarViewOptions {
    /** Whether to offer a button for a new event. */
    canCreate: boolean;
    view: CalendarViewName;
    views: ISegment<PageView>[];
    onView: (view: PageView) => void;
    onToday: () => void;
    onTurn: (step: number) => void;
    onNew: () => void;
    onToggle: (id: string, isVisible: boolean) => void;
    /** The events that the search box offers for what is typed. `signal` gives the search up. */
    findEvents: (keyword: string, signal: AbortSignal) => Promise<ILookupItem[]>;
    onFind: (value: string) => void;
    onOpen: (entry: ICalendarEntry) => void;
    onCreate: (range: ICalendarRange) => void;
    onChange: (entry: ICalendarEntry, to: ICalendarRange) => void;
}
