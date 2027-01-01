/** What a request to a table of this context needs, when it depends on what is written. */
import type { IMockWrite, MockNeed } from '@dekui/desktop-shell/mock';

import { ROOM_STATUS_PERMISSIONS } from './constants/status-permissions.constants.ts';

/** Only the status of a room is written by anybody. */
export function roomUpdateNeedOf({ values, changed }: IMockWrite): MockNeed {
    const isOtherChange = changed.some((column) => column !== 'status');
    return isOtherChange ? [] : (ROOM_STATUS_PERMISSIONS.get(values['status']) ?? []);
}
