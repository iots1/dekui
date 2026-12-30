import type {
    CalendarEntry,
    CalendarRange,
    CalendarViewName,
    Option,
    Segment,
} from '@dekui/desktop-shell';

import type { PageView } from '../../domain/types/page-view.type.ts';

export interface ICalendarViewOptions {
    view: CalendarViewName;
    views: Segment<PageView>[];
    onView: (view: PageView) => void;
    onToday: () => void;
    onTurn: (step: number) => void;
    onNew: () => void;
    onToggle: (id: string, isVisible: boolean) => void;
    /** What the search box offers. */
    events: () => Option[];
    onFind: (value: string) => void;
    onOpen: (entry: CalendarEntry) => void;
    onCreate: (range: CalendarRange) => void;
    onChange: (entry: CalendarEntry, to: CalendarRange) => void;
}
