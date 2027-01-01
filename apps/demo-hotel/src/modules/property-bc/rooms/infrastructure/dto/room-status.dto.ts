import type { IRoom } from '../../domain/models/room.model.ts';

export interface IRoomStatusDTO extends Pick<IRoom, 'status'> {}
