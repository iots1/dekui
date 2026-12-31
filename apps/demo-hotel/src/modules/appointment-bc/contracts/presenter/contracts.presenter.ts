import { localized, messageOf, type IPage, type IPageContext } from '@dekui/desktop-shell';

import {
    confirmDelete,
    showLoadError,
    writeThenReload,
} from '../../../../shared/presenter/page-data.util.ts';
import { closeKey, gridKeys } from '../../../../shared/presenter/page-keys.util.ts';
import { KEYS } from '../../../../shared/view/constants/keys.constants.ts';
import type { IGuest } from '../../../guest-bc/guests/domain/interfaces/guest.interface.ts';
import { t } from '../contracts.text.ts';
import { CONTRACTS_PERMISSIONS } from '../domain/constants/permissions.constants.ts';
import { CONTRACTS_ROUTES } from '../domain/constants/routes.constants.ts';
import { STATUS_LABELS } from '../domain/constants/status.constants.ts';
import { searchContracts } from '../domain/contract.model.ts';
import type { Contract } from '../domain/types/contract.type.ts';
import { createContractsView } from '../view/index.view.ts';
import type { IContractRow } from '../view/interfaces/contract-row.interface.ts';
import { editTerms } from './contract-form.presenter.ts';

export function createContractsPresenter(ctx: IPageContext): IPage {
    const { contracts, guests, rooms } = ctx.services;
    let allContracts: Contract[] = [];
    let rows: IContractRow[] | null = null;

    const open = (id: string): void => {
        ctx.workspace.open(CONTRACTS_ROUTES.document, { contract: id });
    };
    const view = createContractsView({
        canAdd: ctx.isAllowed(CONTRACTS_PERMISSIONS.create),
        onFilter: () => render({ shouldReset: true }),
        onOpen: (row) => open(row.id),
        onAdd: () => void edit(),
    });
    const render = (options?: { shouldReset?: boolean }): void => {
        // Until the list is here, a filter has nothing to say about it.
        if (rows !== null) view.show(searchContracts(rows, view.keyword), options);
    };

    async function load(): Promise<void> {
        view.grid.showLoading();
        try {
            const contractsRead = contracts.findAll();
            const readTenants = async (): Promise<IGuest[]> =>
                guests.findByIds((await contractsRead).map(({ guest_id }) => guest_id));
            const [foundContracts, tenants, allRooms] = await Promise.all([
                contractsRead,
                readTenants(),
                rooms.findAll(),
            ]);
            allContracts = foundContracts;
            rows = foundContracts.map((contract) => ({
                id: contract.id,
                contract_number: contract.contract_number,
                tenant: localized(tenants.find(({ id }) => id === contract.guest_id)?.name),
                room: allRooms.find(({ id }) => id === contract.room_id)?.number ?? '?',
                start_date: contract.start_date,
                months: contract.months,
                monthly_rent: contract.monthly_rent,
                status: STATUS_LABELS[contract.status],
            }));
            render();
        } catch (error) {
            showLoadError(ctx, view.grid, error, load);
        }
    }

    /** A signed contract is a paper someone holds: it is read, not rewritten. */
    function draftAt(row: IContractRow | null): Contract | null {
        const contract = allContracts.find(({ id }) => id === row?.id);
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
            await load();
        }
    }

    async function editCurrent(): Promise<void> {
        const contract = draftAt(view.grid.current);
        if (contract !== null) await edit(contract);
    }

    async function remove(): Promise<void> {
        const contract = draftAt(view.grid.current);
        if (contract === null) return;
        const title = t('Delete this draft?');
        if (!(await confirmDelete(ctx, title, contract.contract_number))) return;
        await writeThenReload(ctx, () => contracts.remove(contract.id), t('Deleted'), load);
    }

    return {
        el: view.el,
        keymap: [
            {
                keys: [KEYS.add],
                label: t('New contract'),
                permission: CONTRACTS_PERMISSIONS.create,
                run: () => edit(),
            },
            {
                keys: [KEYS.edit],
                label: t('Edit'),
                permission: CONTRACTS_PERMISSIONS.update,
                run: editCurrent,
            },
            {
                keys: [KEYS.remove],
                label: t('Delete'),
                permission: CONTRACTS_PERMISSIONS.delete,
                run: remove,
            },
            ...gridKeys(view.grid),
            closeKey(ctx),
        ],
        focusDefault: view.focus,
        onActivate: load,
    };
}
