/** Rooms: the plan of the house. */
import type { IAppModule } from '@dekui/desktop-shell';

import { RoomService } from './api/room.service.ts';
import type { IRoomsServices } from './interfaces/rooms-services.interface.ts';
import { createRoomsPresenter } from './presenter/rooms.presenter.ts';
import { t } from './rooms.text.ts';

declare module '@dekui/desktop-shell' {
    interface Services extends IRoomsServices {}
}

const rooms: IAppModule = {
    id: 'rooms',
    services: (deps): IRoomsServices => ({ rooms: new RoomService(deps) }),
    routes: [
        { name: 'rooms.plan', path: 'rooms', title: t('Room plan'), create: createRoomsPresenter },
    ],
    commands: (app) => [
        { id: 'rooms.plan', title: t('Room plan'), run: () => app.workspace.open('rooms.plan') },
    ],
    launcher: [
        {
            icon: 'bed',
            mark: 'Rm',
            title: t('Room plan'),
            detail: t('Which room is free'),
            command: 'rooms.plan',
        },
    ],
};

export default rooms;
