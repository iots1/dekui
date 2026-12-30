/** The scans of one signed contract: add, open and remove them. */
import { messageOf, type PageContext } from '@dekui/desktop-shell';

import { t } from '../contracts.text.ts';
import type { ContractFile } from '../domain/contract-file.model.ts';

export interface ContractFiles {
    load: (contractId: string) => Promise<void>;
    add: (file: File) => Promise<void>;
    open: (file: ContractFile) => Promise<void>;
    remove: (file: ContractFile) => Promise<void>;
}

interface ContractFilesView {
    showFiles: (files: ContractFile[]) => void;
    setUploading: (isUploading: boolean) => void;
    /** False when the browser would not open it. */
    openLink: (url: string) => boolean;
}

export function createContractFiles(
    ctx: PageContext,
    view: () => ContractFilesView,
): ContractFiles {
    const { contractFiles } = ctx.services;
    let shownId = '';

    const load = async (contractId: string): Promise<void> => {
        shownId = contractId;
        view().showFiles(await contractFiles.findAll(contractId));
    };

    async function guarded(work: () => Promise<void>): Promise<void> {
        try {
            await work();
        } catch (error) {
            ctx.toast(messageOf(error), 'error');
        }
    }

    return {
        load,
        add: (file) =>
            guarded(async () => {
                view().setUploading(true);
                try {
                    await contractFiles.attach(shownId, file);
                    await load(shownId);
                    ctx.toast(t('File attached'), 'success');
                } finally {
                    view().setUploading(false);
                }
            }),
        open: (file) =>
            guarded(async () => {
                if (!view().openLink(await contractFiles.linkTo(file.id))) {
                    ctx.toast(t('The browser did not open a new tab'), 'error');
                }
            }),
        remove: (file) =>
            guarded(async () => {
                const ok = await ctx.dialog({
                    title: t('Remove this file?'),
                    body: t('{name} cannot be brought back.', { name: file.file_name }),
                    actions: [
                        { label: t('Remove the file'), value: true, key: 'Y' },
                        { label: t('Keep it'), value: null, key: 'B', primary: true },
                    ],
                });
                if (ok !== true) return;
                await contractFiles.remove(file.id);
                await load(shownId);
                ctx.toast(t('File removed'), 'success');
            }),
    };
}
