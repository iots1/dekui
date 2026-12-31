/** What a request to a table of this context needs, when it depends on what is written. */
import type { IMockRow, IMockWrite, MockNeed, MockRowsOf } from '@dekui/desktop-shell';

import { CONTRACTS_PERMISSIONS } from '../contracts/domain/constants/permissions.constants.ts';
import { RESERVATIONS_PERMISSIONS } from '../reservations/domain/constants/permissions.constants.ts';
import { holdsRoom, isReservation } from '../reservations/domain/reservation.model.ts';
import { STAY_STATUS_PERMISSIONS } from './constants/status-permissions.constants.ts';

export const stayCreateNeedOf = ({ values }: IMockWrite): MockNeed =>
    values['status'] === undefined || values['status'] === 'BOOKED'
        ? RESERVATIONS_PERMISSIONS.create
        : [];

/** One PUT is one action: a change of status alone, or else other nights or another room. */
export function stayUpdateNeedOf({ values, changed }: IMockWrite): MockNeed {
    const isOtherChange = changed.some((column) => column !== 'status');
    if (!isOtherChange && values['status'] !== undefined) {
        return STAY_STATUS_PERMISSIONS.get(values['status']) ?? [];
    }
    return changed.includes('status') ? [] : RESERVATIONS_PERMISSIONS.reschedule;
}

export const contractCreateNeedOf = ({ values }: IMockWrite): MockNeed =>
    values['status'] === undefined || values['status'] === 'DRAFT'
        ? CONTRACTS_PERMISSIONS.create
        : [];

/** A draft is rewritten or signed, a signed contract is ended. Nothing else is written. */
export function contractUpdateNeedOf({ values, row }: IMockWrite): MockNeed {
    const before = row?.['status'];
    const after = values['status'] ?? before;
    if (before === 'DRAFT' && after === 'DRAFT') return CONTRACTS_PERMISSIONS.update;
    if (before === 'DRAFT' && after === 'SIGNED') return CONTRACTS_PERMISSIONS.sign;
    if (before === 'SIGNED' && after === 'ENDED') return CONTRACTS_PERMISSIONS.end;
    return [];
}

/** Whether the stay that the contract of a file booked still keeps its room. */
export async function hasActiveStay(file: IMockRow, rowsOf: MockRowsOf): Promise<boolean> {
    const contracts = await rowsOf('contracts');
    const contract = contracts.find(({ id }) => id === file['contract_id']);
    const stays = await rowsOf('reservations');
    const stay = stays.find(({ id }) => id === contract?.['reservation_id']);
    return isReservation(stay) && holdsRoom(stay);
}
