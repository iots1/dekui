import type { createTimeline, ISegment } from '@dekui/desktop-shell';

import type { PageView } from '../../../../../shared/domain/types/page-view.type.ts';

export interface IRoomCalendarViewOptions {
    /** Whether to offer a button for a new reservation. */
    canBook: boolean;
    onOpen: Parameters<typeof createTimeline>[0]['onOpen'];
    onChange: NonNullable<Parameters<typeof createTimeline>[0]['onChange']>;
    /** Other days are on screen. */
    onRange: () => void;
    onBook: () => void;
    onToday: () => void;
    /** The views of the calendar, of which this page is the rooms. */
    views: ISegment<PageView>[];
    onView: (view: PageView) => void;
}
