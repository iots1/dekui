import {
    createSegmented,
    createTimeline,
    h,
    type Segment,
    type Timeline,
} from '@dekui/desktop-shell';

import type { PageView } from '../../../calendar-bc/calendar/domain/view.model.ts';
import { t } from '../reservations.text.ts';

export interface CalendarView {
    el: HTMLElement;
    timeline: Timeline;
}

interface CalendarViewOptions {
    onOpen: Parameters<typeof createTimeline>[0]['onOpen'];
    onChange: NonNullable<Parameters<typeof createTimeline>[0]['onChange']>;
    onBook: () => void;
    onToday: () => void;
    /** The views of the calendar, of which this page is the rooms. */
    views: Segment<PageView>[];
    onView: (view: PageView) => void;
}

export function createCalendarView({
    onOpen,
    onChange,
    onBook,
    onToday,
    views,
    onView,
}: CalendarViewOptions): CalendarView {
    const timeline = createTimeline({
        label: t('Room calendar'),
        lengthOf: (nights) =>
            nights === 1 ? t('1 night') : t('{count} nights', { count: nights }),
        onOpen,
        onChange,
    });
    const button = (text: string, keys: string, run: () => void, look: string = ''): HTMLElement =>
        h(
            'button',
            { type: 'button', class: `btn ${look}`, onclick: run },
            text,
            h('kbd', {}, keys),
        );
    const switcher = createSegmented<PageView>({
        label: t('View'),
        segments: views,
        value: 'rooms',
        onPick: onView,
    });
    const back = (): void => {
        timeline.turn(-1);
        timeline.focus();
    };
    const forward = (): void => {
        timeline.turn(1);
        timeline.focus();
    };

    return {
        el: h(
            'div',
            { class: 'list-page', 'data-page': 'calendar' },
            h('h1', { class: 'sr-only' }, t('Room calendar')),
            h(
                'div',
                { class: 'toolbar' },
                button(t('Today'), 'T', onToday),
                button(t('Week before'), 'PgUp', back),
                button(t('Week after'), 'PgDn', forward),
                button(t('New reservation'), 'Alt+A', onBook, 'btn--primary'),
                switcher.el,
            ),
            timeline.el,
        ),
        timeline,
    };
}
