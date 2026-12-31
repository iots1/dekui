import type { IPageLink } from '../../../../shared/domain/interfaces/page-link.interface.ts';
import type { Outcome } from '../../../../shared/domain/types/outcome.type.ts';
import type { IRoomToday } from '../domain/interfaces/room-today.interface.ts';
import type { IRoom } from '../domain/interfaces/room.interface.ts';
import type { DeskRefusal } from '../domain/types/desk-refusal.type.ts';
import type { IRoomDeskPermissions } from './room-desk-permissions.interface.ts';

/** What the room plan needs from the stays. This module does not know who gives it. */
export interface IRoomDesk {
    permissions: IRoomDeskPermissions;
    findPlan: (today: string) => Promise<IRoomToday[]>;
    /** Null when nobody is due in the room. */
    checkIn: (roomId: string, today: string) => Promise<Outcome<IRoom, DeskRefusal> | null>;
    /** Null when nobody is in the room. */
    checkOut: (roomId: string, today: string) => Promise<Outcome<IRoom, DeskRefusal> | null>;
    linkToStays: (roomId: string) => IPageLink;
}
