/** Files attached to a record: a button that asks for one, and the list of those kept. */
import { h } from '../core/dom.util.ts';
import { t } from '../i18n/shell.text.ts';
import { FILE_TYPES, MAX_FILE_BYTES } from '../utils/constants/file.constants.ts';
import { fileProblem, formatSize } from '../utils/file.util.ts';
import type { IAttachedFile } from './interfaces/attached-file.interface.ts';
import type { IAttachmentListOptions } from './interfaces/attachment-list-options.interface.ts';
import type { IAttachmentList } from './interfaces/attachment-list.interface.ts';
import { createRecordList } from './record-list.component.ts';
import { toast } from './toast.component.ts';

/** Enter opens a file and Delete removes it, as in any list. */
export function createAttachmentList<Item extends IAttachedFile>({
    label,
    button,
    keys,
    onAdd,
    onOpen,
    onRemove,
}: IAttachmentListOptions<Item>): IAttachmentList<Item> {
    function take(file: File): void {
        const problem = fileProblem(file);
        if (problem === null) onAdd(file);
        else if (problem === 'TYPE') toast(t('Only PDF, JPEG or PNG files'), 'error');
        else if (problem === 'EMPTY') toast(t('The file is empty'), 'error');
        else {
            const size = formatSize(MAX_FILE_BYTES);
            toast(t('A file may be at most {size}', { size }), 'error');
        }
    }

    const input = h('input', {
        type: 'file',
        accept: FILE_TYPES.join(','),
        hidden: true,
        onchange: () => {
            const file = input.files?.[0];
            // The same file may be chosen again after it was removed.
            input.value = '';
            if (file !== undefined) take(file);
        },
    });
    const pick = (): void => {
        if (!add.disabled) input.click();
    };
    const add = h(
        'button',
        { type: 'button', class: 'btn', onclick: pick },
        button,
        keys === undefined ? null : h('kbd', {}, keys),
    );
    const list = createRecordList<Item>({
        label,
        empty: t('No files yet'),
        onOpen,
        onRemove,
        render: (item) => [h('span', {}, item.file_name), h('em', {}, formatSize(item.size))],
    });

    return {
        el: h('section', { class: 'attachments', 'aria-label': label }, add, list.el, input),
        set: (items) => list.set(items),
        pick,
        focus: () => list.focus(),
        setBusy(isBusy): void {
            add.disabled = isBusy;
            list.setDisabled(isBusy);
        },
    };
}
