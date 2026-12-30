/** Files attached to a record: a button that asks for one, and the list of those kept. */
import { h } from '../core/dom.util.ts';
import { t } from '../i18n/shell.text.ts';
import { FILE_TYPES, fileProblem, formatSize, MAX_FILE_BYTES } from '../utils/file.util.ts';
import { createRecordList } from './record-list.component.ts';
import { toast } from './toast.component.ts';

export interface AttachedFile {
    file_name: string;
    size: number;
}

interface AttachmentListOptions<Item> {
    label: string;
    /** On the button that asks for a file. */
    button: string;
    /** The shortcut shown on the button; the page binds it to `pick()`. */
    keys?: string;
    onAdd: (file: File) => void;
    onOpen: (item: Item) => void;
    onRemove: (item: Item) => void;
}

export interface AttachmentList<Item> {
    el: HTMLElement;
    set: (items: Item[]) => void;
    /** Ask for a file. Call it from a key press or a click, or the browser ignores it. */
    pick: () => void;
    focus: () => void;
    /** While a file is being sent. */
    setBusy: (isBusy: boolean) => void;
}

/** Enter opens a file and Delete removes it, as in any list. */
export function createAttachmentList<Item extends AttachedFile>({
    label,
    button,
    keys,
    onAdd,
    onOpen,
    onRemove,
}: AttachmentListOptions<Item>): AttachmentList<Item> {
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
