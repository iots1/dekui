import type { createTimeline, ISegment } from '@dekui/desktop-shell';

import type { PageView } from '../../../../calendar-bc/calendar/domain/types/page-view.type.ts';

export interface ICalendarViewOptions {
    onOpen: Parameters<typeof createTimeline>[0]['onOpen'];
    onChange: NonNullable<Parameters<typeof createTimeline>[0]['onChange']>;
    onBook: () => void;
    onToday: () => void;
    /** The views of the calendar, of which this page is the rooms. */
    views: ISegment<PageView>[];
    onView: (view: PageView) => void;
}
