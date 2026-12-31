import type { BookingRefusal } from './booking-refusal.type.ts';
import type { CancelRefusal } from './cancel-refusal.type.ts';
import type { CheckInRefusal } from './check-in-refusal.type.ts';
import type { CheckOutRefusal } from './check-out-refusal.type.ts';
import type { RescheduleRefusal } from './reschedule-refusal.type.ts';
import type { StayStillIn } from './stay-still-in.type.ts';

export type StayRefusal =
    | CheckInRefusal
    | CheckOutRefusal
    | CancelRefusal
    | BookingRefusal
    | RescheduleRefusal
    | StayStillIn;
