import { localized, messageOf, type Page, type PageContext } from '@dekui/desktop-shell';

import { t } from '../contracts.text.ts';
import { searchContracts, STATUS_LABELS, type Contract } from '../domain/contract.model.ts';
import { createContractsView, type ContractRow } from '../view/contracts.view.ts';
import { editTerms } from './contract-form.presenter.ts';

export function createContractsPresenter(ctx: PageContext): Page {
    const { contracts, guests, rooms } = ctx.services;
    let all: Contract[] = [];
    let rows: ContractRow[] | null = null;

    const open = (id: string): void => {
        ctx.workspace.open('contracts.document', { contract: id });
    };
    const view = createContractsView({
        onFilter: () => render({ reset: true }),
        onOpen: (row) => open(row.id),
        onAdd: () => void edit(),
    });
    const render = (options?: { reset?: boolean }): void => {
        // Until the list is here, a filter has nothing to say about it.
        if (rows !== null) view.show(searchContracts(rows, view.keyword), options);
    };

    async function load(): Promise<void> {
        view.grid.showLoading();
        try {
            const [list, people, places] = await Promise.all([
                contracts.findAll(),
                guests.findAll(),
                rooms.findAll(),
            ]);
            all = list;
            rows = list.map((contract) => ({
                id: contract.id,
                contract_number: contract.contract_number,
                who: localized(people.find((g) => g.id === contract.guest_id)?.name),
                room: places.find((r) => r.id === contract.room_id)?.number ?? '?',
                start_date: contract.start_date,
                months: contract.months,
                monthly_rent: contract.monthly_rent,
                status: STATUS_LABELS[contract.status],
            }));
            render();
        } catch (error) {
            const message = messageOf(error);
            if (!view.grid.showLoadError(message, () => void load())) ctx.toast(message, 'error');
        }
    }

    /** A signed contract is a paper someone holds: it is read, not rewritten. */
    function draftAt(row: ContractRow | null): Contract | null {
        const contract = all.find((c) => c.id === row?.id);
        if (contract === undefined) return null;
        if (contract.status === 'DRAFT') return contract;
        ctx.toast(t('A signed contract cannot be changed'), 'error');
        return null;
    }

    async function edit(contract?: Contract): Promise<void> {
        try {
            const saved = await editTerms(ctx, contract);
            if (saved === null) return;
            ctx.toast(t('Saved'), 'success');
            await load();
            // A new one is wanted on paper next.
            if (contract === undefined) open(saved.id);
        } catch (error) {
            ctx.toast(messageOf(error), 'error');
        }
    }

    async function editCurrent(): Promise<void> {
        const contract = draftAt(view.grid.current);
        if (contract !== null) await edit(contract);
    }

    async function remove(): Promise<void> {
        const contract = draftAt(view.grid.current);
        if (contract === null) return;
        const ok = await ctx.dialog({
            title: t('Delete this draft?'),
            body: contract.contract_number,
            actions: [
                { label: t('Delete'), value: true, key: 'Y' },
                { label: t('Cancel'), value: null, key: 'B', primary: true },
            ],
        });
        if (ok !== true) return;
        try {
            await contracts.remove(contract.id);
            ctx.toast(t('Deleted'), 'success');
            await load();
        } catch (error) {
            ctx.toast(messageOf(error), 'error');
        }
    }

    return {
        el: view.el,
        keymap: [
            { keys: ['Alt+A'], label: t('New contract'), run: () => edit() },
            { keys: ['Alt+E'], label: t('Edit'), run: editCurrent },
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
