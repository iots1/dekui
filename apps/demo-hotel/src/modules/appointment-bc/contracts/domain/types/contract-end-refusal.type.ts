import type { CancelRefusal } from '../../../reservations/domain/types/cancel-refusal.type.ts';
import type { RescheduleRefusal } from '../../../reservations/domain/types/reschedule-refusal.type.ts';
import type { EndingRefusal } from './ending-refusal.type.ts';

/** Why a contract is not ended: its own rules, or those of the stay that signing booked. */
export type ContractEndRefusal = EndingRefusal | CancelRefusal | RescheduleRefusal;
