/**
 * Who may open each page of the module and do what in it, as the server names it. It counts only for
 * a user whose session lists `permissions`, and hiding is a courtesy: the server refuses.
 */
export const ROOMS_PERMISSIONS = {
    plan: 'page:view_rooms',
    markReady: 'room:mark_ready',
    markForCleaning: 'room:mark_cleaning',
    closeForMaintenance: 'room:close_for_maintenance',
} as const;
