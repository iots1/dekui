/** The calendar: the stays of the hotel and what the staff put beside them. */
import {
    addDays,
    atOf,
    dayOf,
    formatDate,
    formatDateLong,
    joinFacts,
    localized,
    messageOf,
    todayIso,
    type CalendarViewName,
    type IBinding,
    type ICalendarEntry,
    type IOption,
    type IPage,
    type IPageContext,
} from '@dekui/desktop-shell';

import { VIEWS } from '../../../../shared/domain/constants/views.constants.ts';
import type { PageView } from '../../../../shared/domain/types/page-view.type.ts';
import { closeKey } from '../../../../shared/presenter/page-keys.util.ts';
import { KEYS } from '../../../../shared/view/constants/keys.constants.ts';
import { RESERVATIONS_ROUTES } from '../../../appointment-bc/reservations/domain/constants/routes.constants.ts';
import { STATUS_LABELS } from '../../../appointment-bc/reservations/domain/constants/status.constants.ts';
import type { IReservation } from '../../../appointment-bc/reservations/domain/interfaces/reservation.interface.ts';
import { nightsOf } from '../../../appointment-bc/reservations/domain/reservation.model.ts';
import { t } from '../calendar.text.ts';
import type { IOccurrence } from '../domain/interfaces/occurrence.interface.ts';
import { occurrencesOf } from '../domain/recurrence.usecase.ts';
import { findEvents } from '../domain/search.usecase.ts';
import { isCalendarView } from '../domain/view.model.ts';
import { detailBody } from '../view/components/event-detail.component.ts';
import { createCalendarView } from '../view/index.view.ts';
import { STAYS_CODE } from './constants/stays.constants.ts';
import { createEventActions } from './event-actions.presenter.ts';
import type { ICalendarPageData } from './interfaces/calendar-page-data.interface.ts';

/** Plain letters are keys of this page, but not while they are being typed somewhere. */
const isNotTyping = (): boolean =>
    !(document.activeElement?.matches('input:not([type="checkbox"]), textarea, select') ?? false);

export function createCalendarPresenter(ctx: IPageContext): IPage {
    const { calendarLists } = ctx.services;
    let data: ICalendarPageData | null = null;
    /** What each entry on screen stands for. */
    const occurrencesByEntryId = new Map<string, IOccurrence>();
    const staysByEntryId = new Map<string, IReservation>();

    const asked = ctx.params['view'];
    const first: CalendarViewName = isCalendarView(asked) ? asked : 'month';
    const view = createCalendarView({
        view: ctx.params['day'] === undefined ? first : 'day',
        views: VIEWS,
        onView: showView,
        onToday: today,
        onTurn: turn,
        onNew: () => void create(),
        onToggle: (id, isVisible) => void toggle(id, isVisible),
        events: searchOptions,
        onFind: find,
        onOpen: (entry) => void open(entry),
        onCreate: (range) => void actions.add(range),
        onChange: (entry, to) => {
            const occurrence = occurrencesByEntryId.get(entry.id);
            if (occurrence !== undefined) void actions.move(occurrence, to);
        },
    });
    const { calendar } = view;
    const actions = createEventActions(ctx, { data: () => data, redraw: draw, reload: load });

    const guestName = (id: string): string =>
        localized(data?.guests.find((guest) => guest.id === id)?.name);
    const roomNumber = (id: string): string =>
        data?.rooms.find((room) => room.id === id)?.number ?? '?';

    function entriesOf(from: string, to: string): ICalendarEntry[] {
        if (data === null) return [];
        const visibleCalendars = new Map(
            data.calendars
                .filter(({ is_visible }) => is_visible)
                .map((eventCalendar) => [eventCalendar.id, eventCalendar]),
        );
        const eventEntries = occurrencesOf(data.events, from, to).flatMap(
            (occurrence): ICalendarEntry[] => {
                const { event, key, starts_at, ends_at } = occurrence;
                const eventCalendar = visibleCalendars.get(event.calendar_id);
                if (eventCalendar === undefined) return [];
                occurrencesByEntryId.set(key, occurrence);
                const attendees = event.attendees ?? [];
                const locationFacts = [
                    event.location ?? '',
                    event.room_id === null
                        ? ''
                        : t('Room {room}', { room: roomNumber(event.room_id) }),
                ].filter((place) => place !== '');
                return [
                    {
                        id: key,
                        title: localized(event.title),
                        ...(locationFacts.length === 0 ? {} : { detail: joinFacts(locationFacts) }),
                        color: eventCalendar.color,
                        start: starts_at,
                        end: ends_at,
                        isAllDay: event.is_all_day,
                        canMove: true,
                        canResize: true,
                        isFaded:
                            attendees.length > 0 &&
                            attendees.every(({ response }) => response === 'DECLINED'),
                    },
                ];
            },
        );
        const stayCalendar = [...visibleCalendars.values()].find(({ code }) => code === STAYS_CODE);
        if (stayCalendar === undefined) return eventEntries;
        const stayEntries = data.stays
            .filter(
                (stay) =>
                    stay.status !== 'CANCELLED' &&
                    stay.arrival_date < to &&
                    stay.departure_date > from,
            )
            .map((stay): ICalendarEntry => {
                const id = `stay:${stay.id}`;
                staysByEntryId.set(id, stay);
                return {
                    id,
                    title: joinFacts([
                        t('Room {room}', { room: roomNumber(stay.room_id) }),
                        guestName(stay.guest_id),
                    ]),
                    detail: STATUS_LABELS[stay.status],
                    color: stayCalendar.color,
                    start: atOf(stay.arrival_date),
                    end: atOf(stay.departure_date),
                    isAllDay: true,
                };
            });
        return [...eventEntries, ...stayEntries];
    }

    function draw(): void {
        calendar.show(entriesOf);
        view.refresh();
        view.showCalendars(
            (data?.calendars ?? []).map((eventCalendar) => ({
                id: eventCalendar.id,
                name: localized(eventCalendar.name),
                color: eventCalendar.color,
                isVisible: eventCalendar.is_visible,
            })),
        );
    }

    async function load(): Promise<void> {
        try {
            const [calendars, events, stays, guests, rooms] = await Promise.all([
                calendarLists.findAll(),
                ctx.services.calendar.findAll(),
                ctx.services.reservations.findAll(),
                ctx.services.guests.findAll(),
                ctx.services.rooms.findAll(),
            ]);
            const isFirst = data === null;
            data = { calendars, events, stays, guests, rooms };
            const day = ctx.params['day'];
            draw();
            if (isFirst && day !== undefined) calendar.goTo(day);
            // The window held the keyboard while there was nothing to give it to.
            if (document.activeElement === view.el.closest('.window')) calendar.focus();
        } catch (error) {
            ctx.toast(messageOf(error), 'error');
        }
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

    function searchOptions(): IOption[] {
        return findEvents(data?.events ?? [], '', todayIso()).map(({ event, starts_at }) => ({
            value: `${event.id}@${starts_at}`,
            label: joinFacts(
                [localized(event.title), formatDate(starts_at), event.location].filter(
                    (word): word is string => word !== null && word !== '',
                ),
            ),
        }));
    }

    /** Goes to the day, and picks the event found as Tab would. */
    function find(value: string): void {
        const [id = '', starts_at = ''] = value.split('@');
        const day = dayOf(starts_at);
        calendar.goTo(day);
        calendar.focus();
        const found = occurrencesOf(data?.events ?? [], day, addDays(day, 1)).find(
            ({ event }) => event.id === id,
        );
        if (found !== undefined) calendar.pick(found.key);
    }

    async function openStay(stay: IReservation): Promise<void> {
        const chosen = await ctx.dialog<'list' | 'rooms'>({
            title: joinFacts([
                t('Room {room}', { room: roomNumber(stay.room_id) }),
                guestName(stay.guest_id),
            ]),
            body: detailBody([
                { label: t('Guest'), value: guestName(stay.guest_id) },
                {
                    label: t('When'),
                    value: t('{from} to {to}', {
                        from: formatDateLong(stay.arrival_date),
                        to: formatDateLong(stay.departure_date),
                    }),
                },
                { label: t('Nights'), value: String(nightsOf(stay)) },
                { label: t('Status'), value: STATUS_LABELS[stay.status] },
            ]),
            actions: [
                { label: t('Reservations'), value: 'list', key: 'G', isPrimary: true },
                { label: t('Rooms'), value: 'rooms', key: 'R' },
                { label: t('Close'), value: null },
            ],
        });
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
            { keys: [KEYS.add], label: t('New event'), run: create, isHidden: true },
            letter('C', t('New event'), () => {
                void create();
            }),
            letter('T', t('Today'), today),
            ...VIEWS.map(({ value, title, keys }) =>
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
                run: (): void => {
                    adjust('move');
                },
            },
            {
                keys: [KEYS.edit],
                label: t('Change the end'),
                run: (): void => {
                    adjust('resize');
                },
            },
            {
                keys: ['Delete', KEYS.remove],
                label: t('Delete'),
                run: remove,
                isEnabled: isNotTyping,
            },
            closeKey(ctx),
        ],
        focusDefault: calendar.focus,
        onActivate: load,
    };
}
