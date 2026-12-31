/** Which actions on a stay a user is offered. No view, so a test can call it. */
import type { ReservationStatus } from '../domain/types/reservation-status.type.ts';
import { STATUS_ACTIONS, STAY_ACTION_PERMISSIONS } from './constants/stay-actions.constants.ts';
import type { StayAction } from './types/stay-action.type.ts';

/** `isAllowed` is the one of the page: what it leaves out, the server would refuse. */
export const offeredStayActions = (
    status: ReservationStatus,
    isAllowed: (permission: string) => boolean,
): StayAction[] =>
    STATUS_ACTIONS[status].filter((action) => isAllowed(STAY_ACTION_PERMISSIONS[action]));
