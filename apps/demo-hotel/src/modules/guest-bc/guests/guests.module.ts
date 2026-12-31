/** Guests: who stays here. */
import { localized, type IApp, type IAppModule, type ISearchResult } from '@dekui/desktop-shell';

import { GuestService } from './api/guest.service.ts';
import { GUEST_SEARCH_LIMIT } from './constants/search.constants.ts';
import { GUESTS_ROUTES } from './domain/constants/routes.constants.ts';
import { searchGuests } from './domain/guest.model.ts';
import { t } from './guests.text.ts';
import type { IGuestsNeeds } from './interfaces/guests-needs.interface.ts';
import type { IGuestsServices } from './interfaces/guests-services.interface.ts';

declare module '@dekui/desktop-shell' {
    interface Services extends IGuestsServices, IGuestsNeeds {}
}

async function search(keyword: string, app: IApp): Promise<ISearchResult[]> {
    const rows = await app.services.guests.findAll();
    return searchGuests(rows, keyword)
        .slice(0, GUEST_SEARCH_LIMIT)
        .map((guest) => ({
            title: localized(guest.name),
            detail: t('Guest · {phone}', { phone: guest.phone }),
            run: (): void => {
                const { route, params } = app.services.guestStays.linkTo(guest.id);
                app.workspace.open(route, params);
            },
        }));
}

const guests: IAppModule = {
    id: 'guests',
    services: (deps): IGuestsServices => ({ guests: new GuestService(deps) }),
    routes: [
        {
            name: GUESTS_ROUTES.list,
            path: 'guests',
            title: t('Guests'),
            create: async (ctx) =>
                (await import('./presenter/guests.presenter.ts')).createGuestsPresenter(ctx),
        },
    ],
    commands: (app) => [
        {
            id: GUESTS_ROUTES.list,
            title: t('Guests'),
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
