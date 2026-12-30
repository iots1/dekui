/** What the browser's drag and drop carries here. Icons on the desktop move by pointer. */
import type { IDesktopShortcut } from '../domain/interfaces/desktop-shortcut.interface.ts';
import { DOCKED_DRAG_TYPE, SHORTCUT_DRAG_TYPE } from './constants/drag.constants.ts';
import type { IDropped } from './interfaces/dropped.interface.ts';

function carry(
    { dataTransfer }: DragEvent,
    type: string,
    data: string,
    effect: DataTransfer['effectAllowed'],
): void {
    if (dataTransfer === null) return;
    dataTransfer.setData(type, data);
    dataTransfer.effectAllowed = effect;
}

export const dragShortcut = (event: DragEvent, shortcut: IDesktopShortcut): void =>
    carry(event, SHORTCUT_DRAG_TYPE, JSON.stringify(shortcut), 'copy');

/** Added to a shortcut dragged out of the dock, so the bin knows to unpin it. */
export const dragDocked = (event: DragEvent, key: string): void =>
    carry(event, DOCKED_DRAG_TYPE, key, 'copyMove');

/** Data is readable on drop only; while dragging over, just the types are. */
export const carries = (event: DragEvent): boolean => {
    const types = event.dataTransfer?.types ?? [];
    return types.includes(SHORTCUT_DRAG_TYPE) || types.includes('Files');
};

export function dropped(event: DragEvent): IDropped {
    const read = (type: string): string | null => {
        const text = event.dataTransfer?.getData(type) ?? '';
        return text === '' ? null : text;
    };
    const shortcut = read(SHORTCUT_DRAG_TYPE);
    return {
        dockKey: read(DOCKED_DRAG_TYPE),
        // Only dragShortcut() writes this type.
        shortcut: shortcut === null ? null : (JSON.parse(shortcut) as IDesktopShortcut),
        file: event.dataTransfer?.files[0] ?? null,
    };
}
