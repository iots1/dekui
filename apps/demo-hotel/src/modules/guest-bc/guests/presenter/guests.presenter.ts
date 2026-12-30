import { localized, type IPage, type IPageContext } from '@dekui/desktop-shell';

import {
    confirmDelete,
    showLoadError,
    writeThenReload,
} from '../../../../shared/presenter/page-data.util.ts';
import { closeKey, gridKeys } from '../../../../shared/presenter/page-keys.util.ts';
import { KEYS } from '../../../../shared/view/constants/keys.constants.ts';
import { RESERVATIONS_ROUTES } from '../../../appointment-bc/reservations/domain/constants/routes.constants.ts';
import { searchGuests, toGuestDraft, toGuestForm } from '../domain/guest.model.ts';
import type { IGuest } from '../domain/interfaces/guest.interface.ts';
import { t } from '../guests.text.ts';
import { editGuest } from '../view/components/guest-dialog.component.ts';
import { createGuestsView } from '../view/index.view.ts';

export function createGuestsPresenter(ctx: IPageContext): IPage {
    const { guests, reservations } = ctx.services;
    let rows: IGuest[] | null = null;

    const view = createGuestsView({
        onFilter: () => render({ shouldReset: true }),
        onOpen: (row) => void edit(row),
        onAdd: () => void edit(),
    });
    const render = (options?: { shouldReset?: boolean }): void => {
        // Until the list is here, a filter has nothing to say about it.
        if (rows !== null) view.show(searchGuests(rows, view.keyword), options);
    };

    async function load(): Promise<void> {
        view.grid.showLoading();
        try {
            rows = await guests.findAll();
            render();
        } catch (error) {
            showLoadError(ctx, view.grid, error, load);
        }
    }

    async function edit(row?: IGuest): Promise<void> {
        const values = await editGuest(row === undefined ? undefined : toGuestForm(row));
        if (values === null) return;
        await writeThenReload(
            ctx,
            () => guests.save(toGuestDraft(values), row?.id),
            t('Guest saved'),
            load,
        );
    }

    async function remove(): Promise<void> {
        const row = view.grid.current;
        if (row === null) return;
        const stays = await reservations.findAll();
        if (stays.some((stay) => stay.guest_id === row.id)) {
            const name = localized(row.name);
            ctx.toast(t('{name} has reservations and cannot be deleted', { name }), 'error');
            return;
        }
        const isConfirmed = await confirmDelete(ctx, t('Delete this guest?'), localized(row.name));
        if (isConfirmed)
            await writeThenReload(ctx, () => guests.remove(row.id), t('Guest deleted'), load);
    }

    function openReservations(): void {
        const row = view.grid.current;
        if (row !== null) ctx.workspace.open(RESERVATIONS_ROUTES.guest, { guest: row.id });
    }

    return {
        el: view.el,
        keymap: [
            { keys: [KEYS.add, 'Enter'], label: t('New guest'), run: () => edit() },
            { keys: ['Alt+B'], label: t('Reservations of guest'), run: openReservations },
            { keys: [KEYS.remove], label: t('Delete'), run: remove },
            ...gridKeys(view.grid),
            closeKey(ctx),
        ],
        focusDefault: view.focus,
        onActivate: load,
    };
}
