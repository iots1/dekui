/** The calendar: the stays of the hotel and what the staff put beside them. */
import {
    messageOf,
    parseDate,
    todayIso,
    type CalendarViewName,
    type IBinding,
    type ICalendarEntry,
    type ILookupItem,
    type IPage,
    type IPageContext,
} from '@dekui/desktop-shell';

import { VIEWS } from '../../../../shared/domain/constants/views.constants.ts';
import type { PageView } from '../../../../shared/domain/types/page-view.type.ts';
import { closeKey } from '../../../../shared/presenter/page-keys.util.ts';
import { KEYS } from '../../../../shared/view/constants/keys.constants.ts';
import { RESERVATIONS_PERMISSIONS } from '../../../appointment-bc/reservations/domain/constants/permissions.constants.ts';
import { RESERVATIONS_ROUTES } from '../../../appointment-bc/reservations/domain/constants/routes.constants.ts';
import type { IReservation } from '../../../appointment-bc/reservations/domain/interfaces/reservation.interface.ts';
import { t } from '../calendar.text.ts';
import { CALENDAR_PERMISSIONS } from '../domain/constants/permissions.constants.ts';
import type { IOccurrence } from '../domain/interfaces/occurrence.interface.ts';
import { isCalendarView } from '../domain/view.model.ts';
import { createCalendarView } from '../view/index.view.ts';
import {
    calendarEntriesOf,
    calendarItemsOf,
    searchOptionsOf,
    searchPickOf,
} from './calendar-entries.util.ts';
import { readCalendarData } from './calendar-read.util.ts';
import { createEventActions } from './event-actions.presenter.ts';
import type { ICalendarPageData } from './interfaces/calendar-page-data.interface.ts';
import type { IDays } from './interfaces/days.interface.ts';
import { commonDays, createRangeReader } from './range-reader.util.ts';
import { askStayPage } from './stay-detail.presenter.ts';

/** Plain letters are keys of this page, but not while they are being typed somewhere. */
const isNotTyping = (): boolean =>
    !(document.activeElement?.matches('input:not([type="checkbox"]), textarea, select') ?? false);

export function createCalendarPresenter(ctx: IPageContext): IPage {
    const { calendarLists } = ctx.services;
    let data: ICalendarPageData | null = null;
    /** The days that `data` was read for. */
    let loaded: IDays | null = null;
    /** What each entry on screen stands for. */
    const occurrencesByEntryId = new Map<string, IOccurrence>();
    const staysByEntryId = new Map<string, IReservation>();

    const canCreate = ctx.isAllowed(CALENDAR_PERMISSIONS.create);
    const canUpdate = ctx.isAllowed(CALENDAR_PERMISSIONS.update);
    const canOpenRooms = ctx.isAllowed(RESERVATIONS_PERMISSIONS.calendar);
    // The rooms view is a page of the stays: not offered to who may not open it.
    const views = VIEWS.filter(({ value }) => value !== 'rooms' || canOpenRooms);

    const asked = ctx.params['view'];
    const first: CalendarViewName = isCalendarView(asked) ? asked : 'month';
    // From the address: anybody may have typed it, and a day that is none is not gone to.
    const typed = parseDate(ctx.params['day']);
    const firstDay = typed !== null && 'iso' in typed ? typed.iso : undefined;
    const view = createCalendarView({
        view: firstDay === undefined ? first : 'day',
        views,
        canCreate,
        onView: showView,
        onToday: today,
        onTurn: turn,
        onNew: () => void create(),
        onToggle: (id, isVisible) => void toggle(id, isVisible),
        findEvents: findEventItems,
        onFind: (value) => void find(value),
        onOpen: (entry) => void open(entry),
        onCreate: (range) => {
            if (canCreate) void actions.add(range);
        },
        onChange: (entry, to) => {
            const occurrence = occurrencesByEntryId.get(entry.id);
            if (occurrence !== undefined) void actions.move(occurrence, to);
        },
    });
    const { calendar } = view;
    const actions = createEventActions(ctx, { data: () => data, redraw: draw, reload: load });
    if (firstDay !== undefined) calendar.goTo(firstDay);

    const reader = createRangeReader({
        read: (days) => readCalendarData(days, ctx.services),
        show: (answer, days) => {
            data = answer;
            loaded = days;
            draw();
            // The window held the keyboard while there was nothing to give it to.
            if (document.activeElement === view.el.closest('.window')) calendar.focus();
        },
        onError: (error) => ctx.toast(messageOf(error), 'error'),
    });

    /** The calendar asks this for the days on screen, each time it draws: new days are read. */
    function entriesOf(from: string, to: string): ICalendarEntry[] {
        reader.ask({ from, to });
        const known = loaded === null ? null : commonDays(loaded, { from, to });
        if (data === null || known === null) return [];
        const calendarEntries = calendarEntriesOf(data, known.from, known.to);
        for (const [entryId, occurrence] of calendarEntries.occurrencesByEntryId) {
            occurrencesByEntryId.set(entryId, occurrence);
        }
        for (const [entryId, stay] of calendarEntries.staysByEntryId)
            staysByEntryId.set(entryId, stay);
        if (canUpdate) return calendarEntries.entries;
        // Neither dragged nor adjusted by who may not change an event.
        return calendarEntries.entries.map((entry) => ({
            ...entry,
            canMove: false,
            canResize: false,
        }));
    }

    function draw(): void {
        calendar.show(entriesOf);
        view.refresh();
        view.showCalendars(calendarItemsOf(data?.calendars ?? []));
    }

    /** Reads the days on screen again: drawing says which they are, and asks for them. */
    function load(): Promise<void> {
        reader.forget();
        draw();
        return reader.settled();
    }

    function showView(next: PageView): void {
        if (next === 'rooms') {
            ctx.workspace.replace(ctx.win, RESERVATIONS_ROUTES.calendar);
            return;
        }
        calendar.setView(next);
        calendar.focus();
    }

    function today(): void {
        calendar.goTo(todayIso());
        calendar.focus();
    }

    function turn(step: number): void {
        calendar.turn(step);
        calendar.focus();
    }

    const turnOn = (): void => {
        turn(1);
    };
    const turnBack = (): void => {
        turn(-1);
    };

    function create(): Promise<void> {
        return actions.add(calendar.selection);
    }

    async function toggle(id: string, isVisible: boolean): Promise<void> {
        try {
            await calendarLists.setVisible(id, isVisible);
        } catch (error) {
            ctx.toast(messageOf(error), 'error');
        }
        await load();
        // The list was drawn again: the keyboard goes back to the box it was on.
        view.el.querySelector<HTMLElement>(`input[data-id="${id}"]`)?.focus();
    }

    async function findEventItems(keyword: string): Promise<ILookupItem[]> {
        try {
            const matching = await ctx.services.calendar.findMatching(keyword);
            return searchOptionsOf(matching, keyword, todayIso());
        } catch (error) {
            ctx.toast(messageOf(error), 'error');
            return [];
        }
    }

    /** Goes to the day, and picks the event found as Tab would. */
    async function find(value: string): Promise<void> {
        const { day } = searchPickOf([], value);
        calendar.goTo(day);
        calendar.focus();
        await reader.settled();
        const { entryId } = searchPickOf(data?.events ?? [], value);
        // Not when the cursor has been moved on meanwhile.
        if (entryId !== undefined && calendar.day === day) calendar.pick(entryId);
    }

    async function openStay(stay: IReservation): Promise<void> {
        if (data === null) return;
        const chosen = await askStayPage(ctx, data, stay);
        if (chosen === 'list') {
            ctx.workspace.open(RESERVATIONS_ROUTES.guest, { guest: stay.guest_id });
        } else if (chosen === 'rooms') showView('rooms');
    }

    function open(entry: ICalendarEntry): Promise<void> {
        const stay = staysByEntryId.get(entry.id);
        if (stay !== undefined) return openStay(stay);
        const occurrence = occurrencesByEntryId.get(entry.id);
        return occurrence === undefined ? Promise.resolve() : actions.open(occurrence);
    }

    function adjust(kind: 'move' | 'resize'): void {
        const { entry } = calendar;
        if (calendar.adjust(kind)) return;
        if (entry === null) ctx.toast(t('Put the cursor on an event first'));
        else if (staysByEntryId.has(entry.id)) ctx.toast(t('Stays are changed in the Rooms view'));
        else ctx.toast(t('This event cannot be changed that way'));
    }

    function remove(): void {
        const { entry } = calendar;
        const occurrence = entry === null ? undefined : occurrencesByEntryId.get(entry.id);
        if (occurrence !== undefined) void actions.remove(occurrence);
        else if (entry === null) ctx.toast(t('Put the cursor on an event first'));
        else ctx.toast(t('Stays are changed in the Rooms view'));
    }

    const letter = (key: string, label: string, run: () => void, isHidden = false): IBinding => ({
        keys: [key],
        label,
        run,
        isHidden,
        isEnabled: isNotTyping,
    });

    return {
        el: view.el,
        keymap: [
            {
                keys: [KEYS.add],
                label: t('New event'),
                permission: CALENDAR_PERMISSIONS.create,
                run: create,
                isHidden: true,
            },
            {
                ...letter('C', t('New event'), () => {
                    void create();
                }),
                permission: CALENDAR_PERMISSIONS.create,
            },
            letter('T', t('Today'), today),
            ...views.map(({ value, title, keys }) =>
                letter(
                    keys,
                    title,
                    () => {
                        showView(value);
                    },
                    true,
                ),
            ),
            { keys: ['PageDown'], label: t('Next'), run: turnOn },
            { keys: ['PageUp'], label: t('Previous'), run: turnBack },
            letter('J', t('Next'), turnOn, true),
            letter('K', t('Previous'), turnBack, true),
            {
                keys: ['/', 'Alt+F'],
                label: t('Search events'),
                run: view.focusSearch,
                isEnabled: isNotTyping,
            },
            {
                keys: ['Alt+M'],
                label: t('Move'),
                permission: CALENDAR_PERMISSIONS.update,
                run: (): void => {
                    adjust('move');
                },
            },
            {
                keys: [KEYS.edit],
                label: t('Change the end'),
                permission: CALENDAR_PERMISSIONS.update,
                run: (): void => {
                    adjust('resize');
                },
            },
            {
                keys: ['Delete', KEYS.remove],
                label: t('Delete'),
                permission: CALENDAR_PERMISSIONS.delete,
                run: remove,
                isEnabled: isNotTyping,
            },
            closeKey(ctx),
        ],
        focusDefault: calendar.focus,
        onActivate: load,
    };
}
