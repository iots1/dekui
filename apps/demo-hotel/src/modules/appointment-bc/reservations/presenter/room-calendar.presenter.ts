/** The room calendar: who has which room on which night. */
import {
    daysBetween,
    joinFacts,
    localized,
    messageOf,
    openMenu,
    todayIso,
    type IMenuItem,
    type IPage,
    type IPageContext,
    type ITimelineBar,
    type ITimelineSpan,
} from '@dekui/desktop-shell';

import { VIEWS } from '../../../../shared/domain/constants/views.constants.ts';
import type { PageView } from '../../../../shared/domain/types/page-view.type.ts';
import { createLatest } from '../../../../shared/presenter/latest.util.ts';
import { closeKey } from '../../../../shared/presenter/page-keys.util.ts';
import { KEYS } from '../../../../shared/view/constants/keys.constants.ts';
import { byFloor } from '../../../property-bc/rooms/domain/usecases/floor-plan.usecase.ts';
import { RESERVATIONS_PERMISSIONS } from '../domain/constants/permissions.constants.ts';
import { STATUS_LABELS } from '../domain/constants/status.constants.ts';
import type { IBookingRequest } from '../domain/interfaces/booking-request.interface.ts';
import { t } from '../reservations.text.ts';
import { createRoomCalendarView } from '../view/room-calendar.view.ts';
import { STAY_TONES } from './constants/tones.constants.ts';
import type { IStayData } from './interfaces/stay-data.interface.ts';
import { offeredStayActions } from './offered-stay-actions.util.ts';
import { createStayActions } from './stay-actions.presenter.ts';
import { readStayWindow } from './stay-window.util.ts';
import type { StayAction } from './types/stay-action.type.ts';

export function createRoomCalendarPresenter(ctx: IPageContext): IPage {
    let data: IStayData | null = null;
    const questions = createLatest();
    const { calendarViews } = ctx.services;
    const canBook = ctx.isAllowed(RESERVATIONS_PERMISSIONS.create);
    const canReschedule = ctx.isAllowed(RESERVATIONS_PERMISSIONS.reschedule);
    // The other views are pages of the calendar: not offered to who may not open them.
    const views = VIEWS.filter(
        ({ value }) => value === 'rooms' || ctx.isAllowed(calendarViews.pagePermission),
    );

    const view = createRoomCalendarView({
        canBook,
        onOpen: (span, bar) => open(span, bar),
        onChange: (bar, next) => {
            // An answer still on its way is from before the move, and would take the cursor back.
            questions.drop();
            void actions.reschedule(bar.id, {
                room_id: next.rowId,
                arrival_date: next.from,
                departure_date: next.to,
            });
        },
        onRange: () => void load(),
        onBook: () => void bookSelection(),
        onToday: () => today(),
        views,
        onView: (next) => showView(next),
    });
    const { timeline } = view;

    function render({ stays, guests, rooms }: IStayData): void {
        const rows = byFloor([...rooms.values()]).flatMap(({ rooms: floorRooms }) =>
            floorRooms.map((room) => ({
                id: room.id,
                title: room.number,
                detail: localized(room.type),
                isBlocked: room.status === 'MAINTENANCE',
            })),
        );
        const bars = stays.flatMap((stay) => {
            const tone = STAY_TONES[stay.status];
            if (tone === null) return [];
            const guest = localized(guests.get(stay.guest_id)?.name);
            return [
                {
                    id: stay.id,
                    rowId: stay.room_id,
                    from: stay.arrival_date,
                    to: stay.departure_date,
                    label: joinFacts([guest, STATUS_LABELS[stay.status]]),
                    tone,
                    canMove: canReschedule && stay.status === 'BOOKED',
                    canResize:
                        canReschedule && (stay.status === 'BOOKED' || stay.status === 'CHECKED_IN'),
                },
            ];
        });
        timeline.show(rows, bars);
    }

    /** Reads the days on screen. An answer that a newer question has overtaken is dropped. */
    async function load(): Promise<void> {
        const isLatest = questions.ask();
        try {
            const next = await readStayWindow(timeline.from, timeline.to, ctx.services);
            if (!isLatest()) return;
            data = next;
            render(data);
            // The window held the keyboard while there was nothing to give it to.
            if (document.activeElement === view.el.closest('.window')) timeline.focus();
        } catch (error) {
            if (isLatest()) ctx.toast(messageOf(error), 'error');
        }
    }

    const actions = createStayActions(ctx, { data: () => data, reload: load });

    function today(): void {
        timeline.goTo(todayIso());
        timeline.focus();
    }

    /** The other views are a page of the calendar, which takes this window's place. */
    function showView(next: PageView): void {
        if (next === 'rooms') {
            timeline.focus();
            return;
        }
        const { route, params } = calendarViews.linkTo(next);
        ctx.workspace.replace(ctx.win, route, params);
    }

    /** The free nights under the cursor, ready to be booked. */
    function bookSelection(): Promise<void> {
        const span = timeline.selection;
        const request: Partial<IBookingRequest> = {};
        if (span !== null && timeline.bar === null && span.from >= todayIso()) {
            request.room_id = span.rowId;
            request.arrival_date = span.from;
            request.nights = daysBetween(span.from, span.to);
        }
        return actions.book(request);
    }

    function adjust(kind: 'move' | 'resize'): void {
        if (timeline.adjust(kind)) return;
        const message =
            timeline.bar === null
                ? t('Put the cursor on a stay first')
                : t('This stay cannot be changed that way');
        ctx.toast(message);
    }

    function withStay(run: (id: string) => Promise<void>): void {
        const id = timeline.bar?.id;
        if (id === undefined) ctx.toast(t('Put the cursor on a stay first'));
        else void run(id);
    }

    function open(span: ITimelineSpan, bar: ITimelineBar | null): void {
        if (bar === null) {
            if (!canBook) return;
            if (span.from < todayIso()) ctx.toast(t('The arrival day has passed'), 'error');
            else void bookSelection();
            return;
        }
        const stay = data?.stays.find(({ id }) => id === bar.id);
        if (stay === undefined) return;
        const itemsByAction: Record<StayAction, IMenuItem> = {
            'check-in': { title: t('Check in'), run: () => actions.checkIn(bar.id) },
            'check-out': { title: t('Check out'), run: () => actions.checkOut(bar.id) },
            cancel: { title: t('Cancel reservation'), run: () => actions.cancel(bar.id) },
            move: {
                title: t('Move to other nights or room'),
                run: (): void => {
                    adjust('move');
                },
            },
            'change-departure': {
                title: t('Change the departure day'),
                run: (): void => {
                    adjust('resize');
                },
            },
        };
        const items = offeredStayActions(stay.status, ctx.isAllowed).map(
            (action) => itemsByAction[action],
        );
        if (items.length === 0) {
            const status = STATUS_LABELS[stay.status].toLowerCase();
            ctx.toast(t('This stay is {status}', { status }));
            return;
        }
        void openMenu({ title: bar.label, items });
    }

    return {
        el: view.el,
        keymap: [
            {
                keys: [KEYS.add],
                label: t('New reservation'),
                permission: RESERVATIONS_PERMISSIONS.create,
                run: bookSelection,
            },
            {
                keys: [KEYS.checkIn],
                label: t('Check in'),
                permission: RESERVATIONS_PERMISSIONS.checkIn,
                run: (): void => {
                    withStay(actions.checkIn);
                },
            },
            {
                keys: [KEYS.checkOut],
                label: t('Check out'),
                permission: RESERVATIONS_PERMISSIONS.checkOut,
                run: (): void => {
                    withStay(actions.checkOut);
                },
            },
            {
                keys: ['Alt+X'],
                label: t('Cancel stay'),
                permission: RESERVATIONS_PERMISSIONS.cancel,
                run: (): void => {
                    withStay(actions.cancel);
                },
            },
            {
                keys: ['Alt+M'],
                label: t('Move'),
                permission: RESERVATIONS_PERMISSIONS.reschedule,
                run: (): void => {
                    adjust('move');
                },
            },
            {
                keys: [KEYS.edit],
                label: t('Change nights'),
                permission: RESERVATIONS_PERMISSIONS.reschedule,
                run: (): void => {
                    adjust('resize');
                },
            },
            { keys: ['Home', 'T'], label: t('Today'), run: today },
            ...views
                .filter(({ value }) => value !== 'rooms')
                .map(({ value, title, keys }) => ({
                    keys: [keys],
                    label: title,
                    isHidden: true,
                    run: (): void => {
                        showView(value);
                    },
                })),
            { keys: ['PageDown'], label: t('Week after'), run: (): void => timeline.turn(1) },
            { keys: ['PageUp'], label: t('Week before'), run: (): void => timeline.turn(-1) },
            closeKey(ctx),
        ],
        focusDefault: timeline.focus,
        onActivate: load,
    };
}
