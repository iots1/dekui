import { messageOf, type IPage, type IPageContext } from '@dekui/desktop-shell';

import { createHeldRead } from '../../../../shared/presenter/held-read.util.ts';
import {
    confirmDelete,
    showLoadError,
    writeThenReload,
} from '../../../../shared/presenter/page-data.util.ts';
import { closeKey, gridKeys } from '../../../../shared/presenter/page-keys.util.ts';
import { createPagedList } from '../../../../shared/presenter/paged-list.util.ts';
import { KEYS } from '../../../../shared/view/constants/keys.constants.ts';
import { t } from '../contracts.text.ts';
import { CONTRACTS_PERMISSIONS } from '../domain/constants/permissions.constants.ts';
import { CONTRACTS_ROUTES } from '../domain/constants/routes.constants.ts';
import type { IContract } from '../domain/models/contract.model.ts';
import { createContractsView } from '../view/index.view.ts';
import type { IContractRow } from '../view/interfaces/contract-row.interface.ts';
import { editTerms } from './contract-form.presenter.ts';
import { readContractPage } from './contract-page.util.ts';

export function createContractsPresenter(ctx: IPageContext): IPage {
    const { contracts } = ctx.services;
    let shownContracts: IContract[] = [];
    const reading = createHeldRead();

    const open = (id: string): void => {
        ctx.workspace.open(CONTRACTS_ROUTES.document, { contract: id });
    };
    const view = createContractsView({
        canAdd: ctx.isAllowed(CONTRACTS_PERMISSIONS.create),
        onFilter: () => list.search(),
        onPage: (page) => list.turn(page),
        onSort: () => list.resort(),
        onSearchKey: (event) => list.hold(event),
        onOpen: (row) => open(row.id),
        onAdd: () => void edit(),
    });
    const list = createPagedList({
        grid: view.grid,
        keyword: () => view.keyword,
        read: (query, signal) => readContractPage(query, ctx.services, { signal }),
        show: ({ rows, pagination, contracts: shown, isCut }, shouldReset) => {
            shownContracts = shown;
            view.show(rows, { meta: pagination, shouldReset });
            if (isCut && shouldReset) ctx.toast(t('Too many guests match: type more of the name'));
        },
        onError: (error) => showLoadError(ctx, view.grid, error, list.reload),
    });

    /** A signed contract is a paper someone holds: it is read, not rewritten. */
    function draftAt(row: IContractRow | null): IContract | null {
        const contract = shownContracts.find(({ id }) => id === row?.id);
        if (contract === undefined) return null;
        if (contract.status === 'DRAFT') return contract;
        ctx.toast(t('A signed contract cannot be changed'), 'error');
        return null;
    }

    async function edit(contract?: IContract): Promise<void> {
        try {
            const saved = await editTerms(ctx, { reading, reload: list.reload }, contract);
            if (saved === null) return;
            ctx.toast(t('Saved'), 'success');
            // A new one is wanted on paper next. Opened before the list is read again: until the
            // paper has the keyboard, what is typed lands in the list.
            if (contract === undefined) open(saved.id);
            await list.reload();
        } catch (error) {
            ctx.toast(messageOf(error), 'error');
            await list.reload();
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
        await writeThenReload(ctx, () => contracts.remove(contract.id), t('Deleted'), list.reload);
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
                run: (): void => {
                    list.whenShown(() => void editCurrent());
                },
            },
            {
                keys: [KEYS.remove],
                label: t('Delete'),
                permission: CONTRACTS_PERMISSIONS.delete,
                run: (): void => {
                    list.whenShown(() => void remove());
                },
            },
            ...gridKeys(view.grid),
            closeKey(ctx),
        ],
        focusDefault: view.focus,
        onActivate: list.reload,
        onClose: list.close,
    };
}
