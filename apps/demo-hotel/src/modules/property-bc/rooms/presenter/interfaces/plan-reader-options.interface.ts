import type { IRoomToday } from '../../domain/interfaces/room-today.interface.ts';

export interface IPlanReaderOptions {
    read: () => Promise<IRoomToday[]>;
    show: (plan: IRoomToday[]) => void;
    onError: (error: unknown) => void;
}
