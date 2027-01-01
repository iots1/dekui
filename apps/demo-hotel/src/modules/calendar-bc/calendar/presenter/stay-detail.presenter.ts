/** One stay on the calendar: what is known of it, and the pages of the stays it leads to. */
import { formatDateLong, type IPageContext } from '@dekui/desktop-shell';

import { RESERVATIONS_PERMISSIONS } from '../../../appointment-bc/reservations/domain/constants/permissions.constants.ts';
import { STATUS_LABELS } from '../../../appointment-bc/reservations/domain/constants/status.constants.ts';
import type { IReservation } from '../../../appointment-bc/reservations/domain/models/reservation.model.ts';
import { nightsOf } from '../../../appointment-bc/reservations/domain/usecases/occupancy.usecase.ts';
import { t } from '../calendar.text.ts';
import { detailBody } from '../view/components/event-detail.component.ts';
import { guestNameOf, stayTitleOf } from './calendar-entries.util.ts';
import type { ICalendarPageData } from './interfaces/calendar-page-data.interface.ts';

/** -> the page to go to, or null to stay. A page the user may not open is not offered. */
export function askStayPage(
    ctx: IPageContext,
    data: ICalendarPageData,
    stay: IReservation,
): Promise<'list' | 'rooms' | null> {
    const list = ctx.isAllowed(RESERVATIONS_PERMISSIONS.list)
        ? [{ label: t('Reservations'), value: 'list' as const, key: 'G', isPrimary: true }]
        : [];
    const rooms = ctx.isAllowed(RESERVATIONS_PERMISSIONS.calendar)
        ? [{ label: t('Rooms'), value: 'rooms' as const, key: 'R' }]
        : [];
    return ctx.dialog<'list' | 'rooms'>({
        title: stayTitleOf(data, stay),
        body: detailBody([
            { label: t('Guest'), value: guestNameOf(data.guests, stay.guest_id) },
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
        actions: [...list, ...rooms, { label: t('Close'), value: null }],
    });
}
