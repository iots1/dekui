/**
 * Who may open each page of the module and do what in it, as the server names it. It counts only for
 * a user whose session lists `permissions`, and hiding is a courtesy: the server refuses.
 */
export const RESERVATIONS_PERMISSIONS = {
    calendar: 'page:view_room_calendar',
    /** Also the list narrowed to one guest or one room: it is the same page. */
    list: 'page:view_reservations',
    create: 'reservation:create',
    checkIn: 'reservation:check_in',
    checkOut: 'reservation:check_out',
    cancel: 'reservation:cancel',
    /** Other nights or another room, the departure day included. */
    reschedule: 'reservation:reschedule',
} as const;
