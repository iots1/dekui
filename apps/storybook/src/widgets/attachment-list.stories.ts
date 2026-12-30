import { createAttachmentList, toast, type IAttachedFile } from '@dekui/desktop-shell';
import type { Meta, StoryObj } from '@storybook/html-vite';

import { t } from '../storybook.text.ts';

function render(start: IAttachedFile[]): HTMLElement {
    let files = start;
    const list = createAttachmentList<IAttachedFile>({
        label: t('Attached files'),
        button: t('Attach a file'),
        onAdd: (file) => {
            files = [...files, { file_name: file.name, size: file.size }];
            list.set(files);
        },
        onOpen: (file) => toast(t('Opened {name}', { name: file.file_name })),
        onRemove: (file) => {
            files = files.filter((other) => other !== file);
            list.set(files);
            toast(t('Removed {name}', { name: file.file_name }));
        },
    });
    list.set(files);
    return list.el;
}

const meta: Meta = { title: 'Widgets/Attachment list' };
export default meta;

/** Only PDF, JPEG and PNG up to 5 MB are taken. ↑↓ moves, Enter opens, Delete removes. */
export const Scans: StoryObj = {
    render: () =>
        render([
            { file_name: 'contract-signed.pdf', size: 482_000 },
            { file_name: 'meter-photo.jpg', size: 1_730_000 },
        ]),
};
export const Empty: StoryObj = { render: () => render([]) };
