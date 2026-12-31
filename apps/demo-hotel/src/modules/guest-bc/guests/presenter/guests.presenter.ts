import { localized, type IPage, type IPageContext } from '@dekui/desktop-shell';

import {
    confirmDelete,
    showLoadError,
    writeThenReload,
} from '../../../../shared/presenter/page-data.util.ts';
import { closeKey, gridKeys } from '../../../../shared/presenter/page-keys.util.ts';
import { KEYS } from '../../../../shared/view/constants/keys.constants.ts';
import { GUESTS_PERMISSIONS } from '../domain/constants/permissions.constants.ts';
import { searchGuests, toGuestDraft, toGuestForm } from '../domain/guest.model.ts';
import type { IGuest } from '../domain/interfaces/guest.interface.ts';
import { t } from '../guests.text.ts';
import { editGuest } from '../view/components/guest-dialog.component.ts';
import { createGuestsView } from '../view/index.view.ts';

export function createGuestsPresenter(ctx: IPageContext): IPage {
    const { guests, guestStays } = ctx.services;
    let rows: IGuest[] | null = null;

    const canUpdate = ctx.isAllowed(GUESTS_PERMISSIONS.update);

    const view = createGuestsView({
        canAdd: ctx.isAllowed(GUESTS_PERMISSIONS.create),
        onFilter: () => render({ shouldReset: true }),
        onOpen: (row) => {
            if (canUpdate) void edit(row);
        },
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
        if (await guestStays.hasAny(row.id)) {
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
        if (row === null) return;
        const { route, params } = guestStays.linkTo(row.id);
        ctx.workspace.open(route, params);
    }

    return {
        el: view.el,
        keymap: [
            {
                keys: [KEYS.add, 'Enter'],
                label: t('New guest'),
                permission: GUESTS_PERMISSIONS.create,
                run: () => edit(),
            },
            {
                keys: ['Alt+B'],
                label: t('Reservations of guest'),
                permission: guestStays.pagePermission,
                run: openReservations,
            },
            {
                keys: [KEYS.remove],
                label: t('Delete'),
                permission: GUESTS_PERMISSIONS.delete,
                run: remove,
            },
            ...gridKeys(view.grid),
            closeKey(ctx),
        ],
        focusDefault: view.focus,
        onActivate: load,
    };
}
