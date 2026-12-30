/** Guests: who stays here. */
import { localized, type IApp, type IAppModule, type ISearchResult } from '@dekui/desktop-shell';

import { RESERVATIONS_ROUTES } from '../../appointment-bc/reservations/domain/constants/routes.constants.ts';
import { GuestService } from './api/guest.service.ts';
import { GUEST_SEARCH_LIMIT } from './constants/search.constants.ts';
import { GUESTS_ROUTES } from './domain/constants/routes.constants.ts';
import { searchGuests } from './domain/guest.model.ts';
import { t } from './guests.text.ts';
import type { IGuestsServices } from './interfaces/guests-services.interface.ts';
import { createGuestsPresenter } from './presenter/guests.presenter.ts';

declare module '@dekui/desktop-shell' {
    interface Services extends IGuestsServices {}
}

async function search(keyword: string, app: IApp): Promise<ISearchResult[]> {
    const rows = await app.services.guests.findAll();
    return searchGuests(rows, keyword)
        .slice(0, GUEST_SEARCH_LIMIT)
        .map((guest) => ({
            title: localized(guest.name),
            detail: t('Guest · {phone}', { phone: guest.phone }),
            run: () => app.workspace.open(RESERVATIONS_ROUTES.guest, { guest: guest.id }),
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
            create: createGuestsPresenter,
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
