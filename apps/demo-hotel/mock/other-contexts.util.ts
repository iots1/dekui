/** What a table of one context lets the pages and the actions of another do. */
import type { IMockResource, IMockWrite, MockNeed, MockRule } from '@dekui/desktop-shell';

import { RESERVATIONS_PERMISSIONS } from '../src/modules/appointment-bc/reservations/domain/constants/permissions.constants.ts';
import { roomUpdateNeedOf } from '../src/modules/property-bc/mock/access.util.ts';
import { OTHER_CONTEXT_READERS } from './constants/other-readers.constants.ts';

/** A check-out leaves the room for cleaning: on a real server both are one request. */
function roomUpdateWithCheckOutNeedOf(write: IMockWrite): MockNeed {
    const own = roomUpdateNeedOf(write);
    const isLeftForCleaning = write.values['status'] === 'CLEANING' && own.length > 0;
    return isLeftForCleaning ? [RESERVATIONS_PERMISSIONS.checkOut, own].flat() : own;
}

function withReaders(rule: MockRule, others: readonly string[]): MockRule {
    return (write: IMockWrite): MockNeed =>
        others.concat(typeof rule === 'function' ? rule(write) : rule);
}

export function acrossContexts(resource: IMockResource): IMockResource {
    const { type, permissions } = resource;
    const read = withReaders(permissions?.read ?? [], OTHER_CONTEXT_READERS.get(type) ?? []);
    const update = type === 'rooms' ? roomUpdateWithCheckOutNeedOf : permissions?.update;
    return {
        ...resource,
        permissions: { ...permissions, read, ...(update === undefined ? {} : { update }) },
    };
}
