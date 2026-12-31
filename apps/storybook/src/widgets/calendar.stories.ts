import {
    addDays,
    atOf,
    createCalendar,
    createMiniMonth,
    createSegmented,
    DAY_MINUTES,
    h,
    toast,
    todayIso,
    weekStart,
    type CalendarViewName,
    type ICalendarEntry,
} from '@dekui/desktop-shell';
import type { Meta, StoryObj } from '@storybook/html-vite';

import { t } from './calendar.text.ts';
import type { ICalendarArgs } from './interfaces/calendar-args.interface.ts';
import type { ISample } from './interfaces/sample.interface.ts';

function sampleEntries(): ICalendarEntry[] {
    const first = weekStart(todayIso());
    const samples: ISample[] = [
        { title: t('Meeting'), color: 'blue', day: 1, from: 540, to: 630, detail: t('Lobby') },
        { title: t('Interview'), color: 'purple', day: 1, from: 600, to: 660 },
        { title: t('Lunch'), color: 'green', day: 1, from: 720, to: 780 },
        { title: t('Meeting'), color: 'blue', day: 1, from: 780, to: 840 },
        { title: t('Lunch'), color: 'green', day: 2, from: 720, to: 765, detail: t('Lobby') },
        { title: t('Interview'), color: 'purple', day: 2, from: 840, to: 870, detail: t('Lobby') },
        { title: t('Fire drill'), color: 'red', day: 3, from: 840, to: 900, detail: t('Lobby') },
        { title: t('Pool cleaning'), color: 'yellow', day: 4, from: 480, to: 600 },
        { title: t('Trade fair'), color: 'grey', day: 2, from: 0, to: 3 * DAY_MINUTES },
    ];
    return samples.map(({ day, from, to, ...sample }, index) => ({
        ...sample,
        id: String(index + 1),
        start: atOf(addDays(first, day), from),
        end: atOf(addDays(first, day), to),
        isAllDay: to - from >= DAY_MINUTES,
        canMove: true,
        canResize: true,
    }));
}

function render({ view }: ICalendarArgs): HTMLElement {
    let entries = sampleEntries();
    let created = 0;
    const source = (): ICalendarEntry[] => entries;

    const title = h('strong', { 'aria-live': 'polite' });
    const mini = createMiniMonth({
        label: t('Small month'),
        onPick: (day) => {
            calendar.goTo(day);
            calendar.focus();
        },
    });
    const calendar = createCalendar({
        label: t('Calendar'),
        view,
        onOpen: (entry) => toast(t('Opened {what}', { what: entry.title })),
        onCreate: (range) => {
            toast(t('New from {from} to {to}', { from: range.start, to: range.end }));
            created += 1;
            entries = [
                ...entries,
                {
                    ...range,
                    id: `new-${created}`,
                    title: t('Meeting'),
                    color: 'blue',
                    canMove: true,
                    canResize: true,
                },
            ];
            calendar.show(source);
        },
        onChange: (entry, to) => {
            entries = entries.map((other) => (other.id === entry.id ? { ...other, ...to } : other));
            calendar.show(source);
            toast(t('Moved {what}', { what: entry.title }), 'success');
        },
        onDay: () => {
            title.textContent = calendar.title;
            views.show(calendar.view);
            mini.show(calendar.day);
        },
    });
    const views = createSegmented<CalendarViewName>({
        label: t('View'),
        value: view,
        segments: [
            { value: 'day', title: t('Day'), keys: 'D' },
            { value: 'week', title: t('Week'), keys: 'W' },
            { value: 'month', title: t('Month'), keys: 'M' },
            { value: 'agenda', title: t('List'), keys: 'A' },
        ],
        onPick: (next) => {
            calendar.setView(next);
            calendar.focus();
        },
    });
    title.textContent = calendar.title;
    calendar.show(source);

    // In an application these are the page's keymap.
    const to =
        (next: CalendarViewName): (() => void) =>
        (): void => {
            calendar.setView(next);
        };
    const keys: Record<string, () => unknown> = {
        KeyD: to('day'),
        KeyW: to('week'),
        KeyM: to('month'),
        KeyA: to('agenda'),
        KeyT: (): void => {
            calendar.goTo(todayIso());
        },
        PageDown: (): void => {
            calendar.turn(1);
        },
        PageUp: (): void => {
            calendar.turn(-1);
        },
        'Alt+KeyM': () => calendar.adjust('move'),
        'Alt+KeyE': () => calendar.adjust('resize'),
    };
    calendar.el.addEventListener('keydown', (event) => {
        if (event.ctrlKey || event.metaKey) return;
        const run = keys[event.altKey ? `Alt+${event.code}` : event.code];
        if (run === undefined) return;
        event.preventDefault();
        run();
    });

    const el = h(
        'div',
        { class: 'list-page' },
        h(
            'div',
            {},
            h('div', { class: 'toolbar' }, title, views.el),
            h(
                'p',
                {},
                t(
                    'Arrows move · Shift selects · Tab: entries · Space: all of a day · Enter opens or creates · D W M A: views · Alt+M moves · Alt+E changes the end · PgUp/PgDn · T: today',
                ),
            ),
        ),
        h('div', { class: 'list-page__body' }, calendar.el, h('div', {}, mini.el)),
    );
    el.style.height = '95vh';
    return el;
}

const meta: Meta<ICalendarArgs> = {
    title: 'Widgets/Calendar',
    argTypes: { view: { control: 'select', options: ['month', 'week', 'day', 'agenda'] } },
    args: { view: 'month' },
    parameters: {
        a11y: {
            config: {
                rules: [
                    // The arrows scroll the hours, with the focus on the grid. As a Tab stop of
                    // their own, which this rule asks for, they would keep Tab in the calendar.
                    { id: 'scrollable-region-focusable', enabled: false },
                ],
            },
        },
    },
    render,
};
export default meta;

export const Month: StoryObj<ICalendarArgs> = {};
export const Week: StoryObj<ICalendarArgs> = { args: { view: 'week' } };
export const Day: StoryObj<ICalendarArgs> = { args: { view: 'day' } };
export const List: StoryObj<ICalendarArgs> = { args: { view: 'agenda' } };
