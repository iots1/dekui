/**
 * Who may open each page of the module and do what in it, as the server names it. It counts only for
 * a user whose session lists `permissions`, and hiding is a courtesy: the server refuses.
 */
export const CALENDAR_PERMISSIONS = {
    main: 'page:view_calendar',
    create: 'event:create',
    update: 'event:update',
    delete: 'event:delete',
    answer: 'event:answer',
} as const;
