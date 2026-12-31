/** Whether the question "delete this guest?" may be asked. No view, so a test can call it. */
import { localized, messageOf } from '@dekui/desktop-shell';

import type { IGuest } from '../domain/interfaces/guest.interface.ts';
import { t } from '../guests.text.ts';
import type { IDeleteCheck } from './interfaces/delete-check.interface.ts';

/** -> false too when it could not be found out, which is told. */
export async function mayDelete(
    { id, name }: IGuest,
    { hasStays, toast }: IDeleteCheck,
): Promise<boolean> {
    let isStaying: boolean | undefined;
    try {
        isStaying = await hasStays(id);
    } catch (error) {
        toast(messageOf(error), 'error');
        return false;
    }
    if (isStaying === undefined) return false;
    if (isStaying) {
        toast(
            t('{name} has reservations and cannot be deleted', { name: localized(name) }),
            'error',
        );
    }
    return !isStaying;
}
