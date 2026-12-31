/** The calendar page: the tools above, the small month and the calendars beside. */
import {
    createCalendar,
    createCombobox,
    createMiniMonth,
    createSegmented,
    h,
    uid,
    type ICalendar,
    type IMiniMonth,
    type IOption,
    type ISegmented,
} from '@dekui/desktop-shell';

import type { PageView } from '../../../../shared/domain/types/page-view.type.ts';
import { t } from '../calendar.text.ts';
import type { ICalendarViewOptions } from './interfaces/calendar-view-options.interface.ts';
import type { ICalendarView } from './interfaces/calendar-view.interface.ts';

export function createCalendarView(options: ICalendarViewOptions): ICalendarView {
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

    const mini: IMiniMonth = createMiniMonth({
        label: t('Small month'),
        onPick: (day) => {
            calendar.goTo(day);
            calendar.focus();
        },
    });
    const views: ISegmented<PageView> = createSegmented<PageView>({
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
    const calendar: ICalendar = createCalendar({
        label: t('Calendar'),
        view: options.view,
        onOpen: options.onOpen,
        onCreate: options.onCreate,
        onChange: options.onChange,
        onDay: refresh,
    });

    const searchId = uid('search');
    const search = createCombobox<IOption>({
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
                    options.canCreate ? button(t('New event'), 'C', onNew, 'btn--primary') : null,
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
