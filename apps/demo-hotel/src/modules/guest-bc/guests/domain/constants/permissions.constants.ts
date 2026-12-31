/**
 * Who may open each page of the module and do what in it, as the server names it. It counts only for
 * a user whose session lists `permissions`, and hiding is a courtesy: the server refuses.
 */
export const GUESTS_PERMISSIONS = {
    list: 'page:view_guests',
    create: 'guest:create',
    update: 'guest:update',
    delete: 'guest:delete',
} as const;
