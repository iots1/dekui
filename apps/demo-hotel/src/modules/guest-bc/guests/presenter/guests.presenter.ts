import { holdKeyboard, localized, type IPage, type IPageContext } from '@dekui/desktop-shell';

import {
    confirmDelete,
    showLoadError,
    writeThenReload,
} from '../../../../shared/presenter/page-data.util.ts';
import { closeKey, gridKeys } from '../../../../shared/presenter/page-keys.util.ts';
import { createPagedList } from '../../../../shared/presenter/paged-list.util.ts';
import { createSingleRead } from '../../../../shared/presenter/single-read.util.ts';
import { KEYS } from '../../../../shared/view/constants/keys.constants.ts';
import { GUESTS_PERMISSIONS } from '../domain/constants/permissions.constants.ts';
import { toGuestDraft, toGuestForm } from '../domain/guest.model.ts';
import type { IGuest } from '../domain/interfaces/guest.interface.ts';
import { t } from '../guests.text.ts';
import { editGuest } from '../view/components/guest-dialog.component.ts';
import { createGuestsView } from '../view/index.view.ts';
import { mayDelete } from './guest-delete.util.ts';

export function createGuestsPresenter(ctx: IPageContext): IPage {
    const { guests, guestStays } = ctx.services;

    const canAdd = ctx.isAllowed(GUESTS_PERMISSIONS.create);
    const canUpdate = ctx.isAllowed(GUESTS_PERMISSIONS.update);
    const reading = createSingleRead();

    const view = createGuestsView({
        canAdd,
        onFilter: () => list.search(),
        onPage: (page) => list.turn(page),
        onSort: () => list.resort(),
        onSearchKey: (event) => list.hold(event),
        onOpen: (row) => {
            if (canUpdate) void edit(row);
        },
        onAdd: () => void edit(),
    });
    const list = createPagedList({
        grid: view.grid,
        keyword: () => view.keyword,
        read: (query) => guests.findListPage(query),
        show: ({ rows, pagination }, shouldReset) => {
            view.show(rows, { meta: pagination, shouldReset });
        },
        onError: (error) => showLoadError(ctx, view.grid, error, list.reload),
        onNothing: () => {
            if (canAdd) void edit();
        },
    });

    async function edit(row?: IGuest): Promise<void> {
        const values = await editGuest(row === undefined ? undefined : toGuestForm(row));
        if (values === null) return;
        await writeThenReload(
            ctx,
            () => guests.save(toGuestDraft(values), row?.id),
            t('Guest saved'),
            list.reload,
        );
    }

    async function remove(): Promise<void> {
        const row = view.grid.current;
        if (row === null) return;
        const hasStays = async (id: string): Promise<boolean | undefined> => {
            // Both are null or missing when there is no answer to act on.
            const stays = await reading(() => holdKeyboard(guestStays.hasAny(id)));
            return stays?.value;
        };
        if (!(await mayDelete(row, { hasStays, toast: ctx.toast }))) return;
        const isConfirmed = await confirmDelete(ctx, t('Delete this guest?'), localized(row.name));
        if (isConfirmed)
            await writeThenReload(
                ctx,
                () => guests.remove(row.id),
                t('Guest deleted'),
                list.reload,
            );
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
                run: (): void => {
                    list.whenShown(openReservations);
                },
            },
            {
                keys: [KEYS.remove],
                label: t('Delete'),
                permission: GUESTS_PERMISSIONS.delete,
                run: (): void => {
                    list.whenShown(() => void remove());
                },
            },
            ...gridKeys(view.grid),
            closeKey(ctx),
        ],
        focusDefault: view.focus,
        onActivate: list.reload,
    };
}
