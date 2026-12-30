import { createTimeline, h, type Timeline } from '@dekui/desktop-shell';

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
}

export function createCalendarView({
    onOpen,
    onChange,
    onBook,
    onToday,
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
                button(t('Week before'), 'PgUp', back),
                button(t('Today'), 'Home', onToday),
                button(t('Week after'), 'PgDn', forward),
                button(t('New reservation'), 'Alt+A', onBook, 'btn--primary'),
            ),
            timeline.el,
        ),
        timeline,
    };
}
