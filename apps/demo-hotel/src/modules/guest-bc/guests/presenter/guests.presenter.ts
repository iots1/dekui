import { localized, messageOf, type Page, type PageContext } from '@dekui/desktop-shell';

import { searchGuests, toGuestDraft, toGuestForm, type Guest } from '../domain/guest.model.ts';
import { t } from '../guests.text.ts';
import { editGuest } from '../view/components/guest-dialog.component.ts';
import { createGuestsView } from '../view/index.view.ts';

export function createGuestsPresenter(ctx: PageContext): Page {
    const { guests, reservations } = ctx.services;
    let rows: Guest[] | null = null;

    const view = createGuestsView({
        onFilter: () => render({ reset: true }),
        onOpen: (row) => void edit(row),
        onAdd: () => void edit(),
    });
    const render = (options?: { reset?: boolean }): void => {
        // Until the list is here, a filter has nothing to say about it.
        if (rows !== null) view.show(searchGuests(rows, view.keyword), options);
    };

    async function load(): Promise<void> {
        view.grid.showLoading();
        try {
            rows = await guests.findAll();
            render();
        } catch (error) {
            const message = messageOf(error);
            if (!view.grid.showLoadError(message, () => void load())) ctx.toast(message, 'error');
        }
    }

    /** Writes, then reads the list again. */
    async function change(write: () => Promise<unknown>, done: string): Promise<void> {
        try {
            await write();
            ctx.toast(done, 'success');
            await load();
        } catch (error) {
            ctx.toast(messageOf(error), 'error');
        }
    }

    async function edit(row?: Guest): Promise<void> {
        const values = await editGuest(row === undefined ? undefined : toGuestForm(row));
        if (values === null) return;
        await change(() => guests.save(toGuestDraft(values), row?.id), t('Guest saved'));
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
        const ok = await ctx.dialog({
            title: t('Delete this guest?'),
            body: localized(row.name),
            actions: [
                { label: t('Delete'), value: true, key: 'Y' },
                { label: t('Cancel'), value: null, key: 'B', primary: true },
            ],
        });
        if (ok === true) await change(() => guests.remove(row.id), t('Guest deleted'));
    }

    function openReservations(): void {
        const row = view.grid.current;
        if (row !== null) ctx.workspace.open('reservations.guest', { guest: row.id });
    }

    return {
        el: view.el,
        keymap: [
            { keys: ['Alt+A', 'Enter'], label: t('New guest'), run: () => edit() },
            { keys: ['Alt+B'], label: t('Reservations of guest'), run: openReservations },
            { keys: ['Alt+D'], label: t('Delete'), run: remove },
            { keys: ['Alt+R'], label: t('Sort'), run: view.grid.openSortMenu },
            { keys: ['PageDown'], label: t('Next page'), run: (): void => view.grid.turn(1) },
            { keys: ['PageUp'], label: t('Previous page'), run: (): void => view.grid.turn(-1) },
            { keys: ['Escape'], label: t('Close'), run: () => ctx.workspace.close(ctx.win) },
        ],
        focusDefault: view.focus,
        onActivate: load,
    };
}
