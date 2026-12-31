import {
    addDays,
    createTimeline,
    formatDate,
    h,
    toast,
    todayIso,
    type ITimelineBar,
    type ITimelineRow,
} from '@dekui/desktop-shell';
import type { Meta, StoryObj } from '@storybook/html-vite';

import type { ITimelineArgs } from './interfaces/timeline-args.interface.ts';
import { t } from './timeline.text.ts';

const roomsOf = (count: number): ITimelineRow[] =>
    Array.from({ length: count }, (_, i) => ({
        id: String(i + 1),
        title: String(101 + i),
        detail: i === 3 ? t('Closed') : t('Room'),
        isBlocked: i === 3,
    }));

function sampleBars(): ITimelineBar[] {
    const today = todayIso();
    const bar = (
        id: string,
        rowId: string,
        start: number,
        length: number,
        tone: ITimelineBar['tone'],
    ): ITimelineBar => ({
        id,
        rowId,
        from: addDays(today, start),
        to: addDays(today, start + length),
        label: tone === 'primary' ? t('Staying') : t('Booked'),
        tone,
        // Someone already there can only stay shorter or longer.
        canMove: tone !== 'primary',
        canResize: true,
    });
    return [
        bar('a', '1', -2, 5, 'primary'),
        bar('b', '2', 1, 3, 'accent'),
        bar('c', '3', 0, 2, 'accent'),
        bar('d', '3', 4, 4, 'accent'),
    ];
}

function render({ rooms, days }: ITimelineArgs): HTMLElement {
    let bars = sampleBars();
    const rows = roomsOf(rooms);
    const shownDays = h('p', { 'aria-live': 'polite' });
    // An application asks its server for these days here.
    const showDays = (): void => {
        const range = { from: formatDate(timeline.from), to: formatDate(timeline.to) };
        shownDays.textContent = t('Days on screen: {from} to {to}', range);
    };
    const timeline = createTimeline({
        label: t('Bookings of rooms'),
        days,
        onRange: () => showDays(),
        onOpen: (span, bar) => {
            const what = bar?.label ?? t('free nights');
            toast(t('Opened {what}', { what: `${what} · ${formatDate(span.from)}` }));
        },
        onChange: (bar, next) => {
            bars = bars.map((other) => (other.id === bar.id ? { ...other, ...next } : other));
            timeline.show(rows, bars);
            toast(t('Moved {what}', { what: bar.label }), 'success');
        },
    });
    timeline.show(rows, bars);
    showDays();

    // In an application these are the page's keymap.
    const keys: Record<string, () => void> = {
        PageDown: () => timeline.turn(1),
        PageUp: () => timeline.turn(-1),
        Home: () => timeline.goTo(todayIso()),
        KeyM: () => void timeline.adjust('move'),
        KeyE: () => void timeline.adjust('resize'),
    };
    timeline.el.addEventListener('keydown', (event) => {
        const run = keys[event.code];
        if (run === undefined || event.ctrlKey || event.metaKey) return;
        event.preventDefault();
        run();
    });

    return h(
        'div',
        { class: 'list-page' },
        h(
            'p',
            {},
            t(
                'Arrows move · Shift+←→ selects · Enter opens · M moves · E changes the end · PgUp/PgDn · Home',
            ),
        ),
        shownDays,
        timeline.el,
    );
}

const meta: Meta<ITimelineArgs> = {
    title: 'Widgets/Timeline',
    argTypes: {
        rooms: { control: { type: 'number', min: 0, max: 100 } },
        days: { control: { type: 'number', min: 1, max: 62 } },
    },
    args: { rooms: 6, days: 14 },
    render,
};
export default meta;

/** Rows against days, such as rooms against nights. */
export const Rooms: StoryObj<ITimelineArgs> = {};
export const Empty: StoryObj<ITimelineArgs> = { args: { rooms: 0 } };
