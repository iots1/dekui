import type { DesktopShortcut } from '../domain/shortcuts.model.ts';

/** What the browser's drag and drop carries here. Icons on the desktop move by pointer. */
const SHORTCUT = 'application/x-dekui-shortcut';
const DOCKED = 'application/x-dekui-docked';

export interface Dropped {
    dockKey: string | null;
    shortcut: DesktopShortcut | null;
    file: File | null;
}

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

export const dragShortcut = (event: DragEvent, shortcut: DesktopShortcut): void =>
    carry(event, SHORTCUT, JSON.stringify(shortcut), 'copy');

/** Added to a shortcut dragged out of the dock, so the bin knows to unpin it. */
export const dragDocked = (event: DragEvent, key: string): void =>
    carry(event, DOCKED, key, 'copyMove');

/** Data is readable on drop only; while dragging over, just the types are. */
export const carries = (event: DragEvent): boolean => {
    const types = event.dataTransfer?.types ?? [];
    return types.includes(SHORTCUT) || types.includes('Files');
};

export function dropped(event: DragEvent): Dropped {
    const read = (type: string): string | null => {
        const text = event.dataTransfer?.getData(type) ?? '';
        return text === '' ? null : text;
    };
    const shortcut = read(SHORTCUT);
    return {
        dockKey: read(DOCKED),
        // Only dragShortcut() writes this type.
        shortcut: shortcut === null ? null : (JSON.parse(shortcut) as DesktopShortcut),
        file: event.dataTransfer?.files[0] ?? null,
    };
}
