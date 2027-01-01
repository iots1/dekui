/** Guests: who stays here. */
import { localized, type IApp, type IAppModule, type ISearchResult } from '@dekui/desktop-shell';

import { GUEST_SEARCH_LIMIT } from './constants/search.constants.ts';
import { GUESTS_PERMISSIONS } from './domain/constants/permissions.constants.ts';
import { GUESTS_ROUTES } from './domain/constants/routes.constants.ts';
import { t } from './guests.text.ts';
import { GuestRepository } from './infrastructure/repositories/guest.repository.ts';
import type { IGuestsNeeds } from './interfaces/guests-needs.interface.ts';
import type { IGuestsServices } from './interfaces/guests-services.interface.ts';

declare module '@dekui/desktop-shell' {
    interface Services extends IGuestsServices, IGuestsNeeds {}
}

async function search(keyword: string, app: IApp, signal: AbortSignal): Promise<ISearchResult[]> {
    if (!app.isAllowed(GUESTS_PERMISSIONS.list)) return [];
    const found = await app.services.guests.search(keyword, GUEST_SEARCH_LIMIT, { signal });
    return found.map((guest) => ({
        title: localized(guest.name),
        detail: t('Guest · {phone}', { phone: guest.phone }),
        // What it opens is the guest's stays, which is a page of its own.
        permission: app.services.guestStays.pagePermission,
        run: (): void => {
            const { route, params } = app.services.guestStays.linkTo(guest.id);
            app.workspace.open(route, params);
        },
    }));
}

const guests: IAppModule = {
    id: 'guests',
    services: (deps): IGuestsServices => ({ guests: new GuestRepository(deps) }),
    routes: [
        {
            name: GUESTS_ROUTES.list,
            path: 'guests',
            title: t('Guests'),
            permission: GUESTS_PERMISSIONS.list,
            create: async (ctx) =>
                (await import('./presenter/guests.presenter.ts')).createGuestsPresenter(ctx),
        },
    ],
    commands: (app) => [
        {
            id: GUESTS_ROUTES.list,
            title: t('Guests'),
            permission: GUESTS_PERMISSIONS.list,
            run: () => app.workspace.open(GUESTS_ROUTES.list),
        },
    ],
    launcher: [
        {
            icon: 'users',
            mark: 'Gu',
            title: t('Guests'),
            detail: t('Find and register guests'),
            command: GUESTS_ROUTES.list,
        },
    ],
    search,
};

export default guests;
