/** Rooms: the plan of the house. */
import type { IAppModule } from '@dekui/desktop-shell';

import { ROOMS_PERMISSIONS } from './domain/constants/permissions.constants.ts';
import { ROOMS_ROUTES } from './domain/constants/routes.constants.ts';
import { RoomRepository } from './infrastructure/repositories/room.repository.ts';
import type { IRoomsNeeds } from './interfaces/rooms-needs.interface.ts';
import type { IRoomsServices } from './interfaces/rooms-services.interface.ts';
import { t } from './rooms.text.ts';

declare module '@dekui/desktop-shell' {
    interface Services extends IRoomsServices, IRoomsNeeds {}
}

const rooms: IAppModule = {
    id: 'rooms',
    services: (deps): IRoomsServices => ({ rooms: new RoomRepository(deps) }),
    routes: [
        {
            name: ROOMS_ROUTES.plan,
            path: 'rooms',
            title: t('Room plan'),
            permission: ROOMS_PERMISSIONS.plan,
            create: async (ctx) =>
                (await import('./presenter/rooms.presenter.ts')).createRoomsPresenter(ctx),
        },
    ],
    commands: (app) => [
        {
            id: ROOMS_ROUTES.plan,
            title: t('Room plan'),
            permission: ROOMS_PERMISSIONS.plan,
            run: () => app.workspace.open(ROOMS_ROUTES.plan),
        },
    ],
    launcher: [
        {
            icon: 'bed',
            mark: 'Rm',
            title: t('Room plan'),
            detail: t('Which room is free'),
            command: ROOMS_ROUTES.plan,
        },
    ],
};

export default rooms;
