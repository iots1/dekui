/** The calendar page: the tools above, the small month and the calendars beside. */
import {
    createCalendar,
    createCombobox,
    createMiniMonth,
    createSegmented,
    h,
    uid,
    type Calendar,
    type CalendarColor,
    type CalendarEntry,
    type CalendarRange,
    type CalendarViewName,
    type MiniMonth,
    type Option,
    type Segment,
    type Segmented,
} from '@dekui/desktop-shell';

import { t } from '../calendar.text.ts';
import type { PageView } from '../domain/view.model.ts';

export interface CalendarItem {
    id: string;
    name: string;
    color: CalendarColor;
    isVisible: boolean;
}

export interface CalendarView {
    el: HTMLElement;
    calendar: Calendar;
    /** Brings the title, the small month and the row of views up to date. */
    refresh: () => void;
    showCalendars: (items: CalendarItem[]) => void;
    focusSearch: () => void;
}

interface CalendarViewOptions {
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

export function createCalendarView(options: CalendarViewOptions): CalendarView {
    const { onView, onToday, onTurn, onNew, onToggle, onFind } = options;
    const title = h('h2', { class: 'calendar-page__title', 'aria-live': 'polite' });
    const button = (text: string, keys: string, run: () => void, look: string = ''): HTMLElement =>
        h(
            'button',
            { type: 'button', class: `btn ${look}`, onclick: run },
            text,
            h('kbd', {}, keys),
        );
    const arrow = (text: string, name: string, step: number): HTMLElement =>
        h(
            'button',
            { type: 'button', class: 'btn', 'aria-label': name, onclick: () => onTurn(step) },
            text,
        );

    const mini: MiniMonth = createMiniMonth({
        label: t('Small month'),
        onPick: (day) => {
            calendar.goTo(day);
            calendar.focus();
        },
    });
    const views: Segmented<PageView> = createSegmented<PageView>({
        label: t('View'),
        segments: options.views,
        value: options.view,
        onPick: onView,
    });
    const refresh = (): void => {
        title.textContent = calendar.title;
        views.show(calendar.view);
        mini.show(calendar.day);
    };
    const calendar: Calendar = createCalendar({
        label: t('Calendar'),
        view: options.view,
        onOpen: options.onOpen,
        onCreate: options.onCreate,
        onChange: options.onChange,
        onDay: refresh,
    });

    const searchId = uid('search');
    const search = createCombobox<Option>({
        id: searchId,
        getOptions: options.events,
        onCommit: (value) => {
            if (value === null) return;
            search.set(null);
            onFind(String(value));
        },
    });
    const list = h('div', { class: 'calendar-page__list' });

    refresh();
    return {
        el: h(
            'div',
            { class: 'calendar-page', 'data-page': 'calendar' },
            h('h1', { class: 'sr-only' }, t('Calendar')),
            h(
                'div',
                { class: 'toolbar' },
                button(t('Today'), 'T', onToday),
                arrow('‹', t('Previous'), -1),
                arrow('›', t('Next'), 1),
                title,
                views.el,
            ),
            h(
                'div',
                { class: 'calendar-page__body' },
                h(
                    'aside',
                    { class: 'calendar-page__side' },
                    button(t('New event'), 'C', onNew, 'btn--primary'),
                    mini.el,
                    h(
                        'div',
                        { class: 'calendar-page__search' },
                        h('label', { for: searchId }, t('Search events'), h('kbd', {}, '/')),
                        search.el,
                    ),
                    h('h3', {}, t('My calendars')),
                    list,
                ),
                calendar.el,
            ),
        ),
        calendar,
        refresh,
        showCalendars(items): void {
            list.replaceChildren(
                ...items.map(({ id, name, color, isVisible }) =>
                    h(
                        'label',
                        { class: 'calendar-page__item' },
                        h('input', {
                            type: 'checkbox',
                            checked: isVisible,
                            dataset: { id },
                            onchange: (event) => {
                                if (event.target instanceof HTMLInputElement) {
                                    onToggle(id, event.target.checked);
                                }
                            },
                        }),
                        h('span', { class: `calendar__dot calendar__entry--${color}` }),
                        h('span', {}, name),
                    ),
                ),
            );
        },
        focusSearch: () => search.input.focus(),
    };
}
