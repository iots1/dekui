/** The scans of one signed contract: add, open and remove them. */
import { holdKeyboard, messageOf, type IPageContext } from '@dekui/desktop-shell';

import { KEYS } from '../../../../shared/view/constants/keys.constants.ts';
import { t } from '../contracts.text.ts';
import { CONTRACTS_PERMISSIONS } from '../domain/constants/permissions.constants.ts';
import type { IContractFilesView } from './interfaces/contract-files-view.interface.ts';
import type { IContractFiles } from './interfaces/contract-files.interface.ts';
import { createScanListReader } from './scan-list-reader.util.ts';

export function createContractFiles(
    ctx: IPageContext,
    view: () => IContractFilesView,
): IContractFiles {
    const { contractFiles } = ctx.services;
    let shownId = '';

    const readList = createScanListReader(contractFiles, (files) => {
        view().showFiles(files);
    });

    const load = (contractId: string): Promise<void> => {
        shownId = contractId;
        return readList(contractId);
    };

    async function guarded(work: () => Promise<void>): Promise<void> {
        try {
            await work();
        } catch (error) {
            ctx.toast(messageOf(error), 'error');
        }
    }

    /** Writes, then reads the files again: after a refusal too. */
    async function change(write: () => Promise<unknown>, done: string): Promise<void> {
        await guarded(async () => {
            await write();
            ctx.toast(done, 'success');
        });
        await guarded(() => load(shownId));
    }

    return {
        load,
        add: async (file): Promise<void> => {
            view().setUploading(true);
            await change(() => contractFiles.attach(shownId, file), t('File attached'));
            view().setUploading(false);
        },
        open: (file) =>
            guarded(async () => {
                // The row is there to show what is kept; opening it is a right of its own.
                if (!ctx.isAllowed(CONTRACTS_PERMISSIONS.readFile)) {
                    const name = file.file_name;
                    ctx.toast(t('You have no permission to open {name}', { name }), 'error');
                    return;
                }
                const link = await holdKeyboard(contractFiles.linkTo(file.id));
                if (link !== null && !view().openLink(link.value)) {
                    ctx.toast(t('The browser did not open a new tab'), 'error');
                }
            }),
        remove: (file) =>
            guarded(async () => {
                // As with a refused shortcut, Delete on the row does nothing.
                if (!ctx.isAllowed(CONTRACTS_PERMISSIONS.removeFile)) return;
                const isConfirmed = await ctx.dialog({
                    title: t('Remove this file?'),
                    body: t('{name} cannot be brought back.', { name: file.file_name }),
                    actions: [
                        { label: t('Remove the file'), value: true, key: KEYS.yes },
                        { label: t('Keep it'), value: null, key: KEYS.back, isPrimary: true },
                    ],
                });
                if (isConfirmed !== true) return;
                await change(() => contractFiles.remove(file.id), t('File removed'));
            }),
    };
}
