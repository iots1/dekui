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

import { closeKey } from '../../../../shared/presenter/page-keys.util.ts';
import { KEYS } from '../../../../shared/view/constants/keys.constants.ts';
import { CALENDAR_ROUTES } from '../../../calendar-bc/calendar/domain/constants/routes.constants.ts';
import { VIEWS } from '../../../calendar-bc/calendar/domain/constants/views.constants.ts';
import type { PageView } from '../../../calendar-bc/calendar/domain/types/page-view.type.ts';
import { byFloor } from '../../../property-bc/rooms/domain/room.model.ts';
import type { IBookingRequest } from '../domain/interfaces/booking-request.interface.ts';
import { STATUS_LABELS } from '../domain/reservation.model.ts';
import type { ReservationStatus } from '../domain/types/reservation-status.type.ts';
import { t } from '../reservations.text.ts';
import { createCalendarView } from '../view/calendar.view.ts';
import type { IStayData } from './interfaces/stay-data.interface.ts';
import { createStayActions, readStayData } from './stay-actions.presenter.ts';

/** A cancelled stay holds no room, so it is not drawn. */
const TONES: Record<ReservationStatus, ITimelineBar['tone'] | null> = {
    BOOKED: 'accent',
    CHECKED_IN: 'primary',
    CHECKED_OUT: 'muted',
    CANCELLED: null,
};

export function createCalendarPresenter(ctx: IPageContext): IPage {
    let data: IStayData | null = null;

    const view = createCalendarView({
        onOpen: (span, bar) => open(span, bar),
        onChange: (bar, next) =>
            void actions.reschedule(bar.id, {
                room_id: next.rowId,
                arrival_date: next.from,
                departure_date: next.to,
            }),
        onBook: () => void bookSelection(),
        onToday: () => today(),
        views: VIEWS,
        onView: (next) => showView(next),
    });
    const { timeline } = view;

    function render({ stays, guests, rooms }: IStayData): void {
        const rows = byFloor([...rooms.values()]).flatMap(({ rooms: own }) =>
            own.map((room) => ({
                id: room.id,
                title: room.number,
                detail: localized(room.type),
                isBlocked: room.status === 'MAINTENANCE',
            })),
        );
        const bars = stays.flatMap((stay) => {
            const tone = TONES[stay.status];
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
                    canMove: stay.status === 'BOOKED',
                    canResize: stay.status === 'BOOKED' || stay.status === 'CHECKED_IN',
                },
            ];
        });
        timeline.show(rows, bars);
    }

    async function load(): Promise<void> {
        try {
            data = await readStayData(ctx);
            render(data);
            // The window held the keyboard while there was nothing to give it to.
            if (document.activeElement === view.el.closest('.window')) timeline.focus();
        } catch (error) {
            ctx.toast(messageOf(error), 'error');
        }
    }

    const actions = createStayActions(ctx, { data: () => data, reload: load });

    function today(): void {
        timeline.goTo(todayIso());
        timeline.focus();
    }

    /** The other views are a page of the calendar, which takes this window's place. */
    function showView(next: PageView): void {
        if (next === 'rooms') timeline.focus();
        else ctx.workspace.replace(ctx.win, CALENDAR_ROUTES.main, { view: next });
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
            if (span.from < todayIso()) ctx.toast(t('The arrival day has passed'), 'error');
            else void bookSelection();
            return;
        }
        const stay = data?.stays.find((s) => s.id === bar.id);
        if (stay === undefined) return;
        const items: IMenuItem[] = [];
        if (stay.status === 'BOOKED') {
            items.push({ title: t('Check in'), run: () => actions.checkIn(bar.id) });
            items.push({
                title: t('Move to other nights or room'),
                run: (): void => {
                    adjust('move');
                },
            });
            items.push({
                title: t('Change the departure day'),
                run: (): void => {
                    adjust('resize');
                },
            });
            items.push({ title: t('Cancel reservation'), run: () => actions.cancel(bar.id) });
        }
        if (stay.status === 'CHECKED_IN') {
            items.push({ title: t('Check out'), run: () => actions.checkOut(bar.id) });
            items.push({
                title: t('Change the departure day'),
                run: (): void => {
                    adjust('resize');
                },
            });
        }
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
            { keys: [KEYS.add], label: t('New reservation'), run: bookSelection },
            {
                keys: [KEYS.checkIn],
                label: t('Check in'),
                run: (): void => {
                    withStay(actions.checkIn);
                },
            },
            {
                keys: [KEYS.checkOut],
                label: t('Check out'),
                run: (): void => {
                    withStay(actions.checkOut);
                },
            },
            {
                keys: ['Alt+X'],
                label: t('Cancel stay'),
                run: (): void => {
                    withStay(actions.cancel);
                },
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
                label: t('Change nights'),
                run: (): void => {
                    adjust('resize');
                },
            },
            { keys: ['Home', 'T'], label: t('Today'), run: today },
            ...VIEWS.filter(({ value }) => value !== 'rooms').map(({ value, title, keys }) => ({
                keys: [keys],
                label: title,
                hidden: true,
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
