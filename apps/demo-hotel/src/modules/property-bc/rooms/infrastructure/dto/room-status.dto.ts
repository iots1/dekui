import type { IRoom } from '../../domain/models/room.model.ts';

export interface IRoomStatusDto extends Pick<IRoom, 'status'> {}
