import { savedDesktop, type SavedDesktop } from '../domain/saved-desktop.model.ts';

export interface DesktopStore {
    load: () => SavedDesktop | null;
    /** Throws when the browser's storage is full. */
    save: (state: Partial<SavedDesktop>) => void;
}

/**
 * Each user's desktop on this computer. A computer may be shared, so the key carries the user id.
 */
export function createDesktopStore(
    storage: Pick<Storage, 'getItem' | 'setItem'>,
    key: string,
): DesktopStore {
    return {
        load(): SavedDesktop | null {
            try {
                return savedDesktop(JSON.parse(storage.getItem(key) ?? 'null'));
            } catch {
                return null;
            }
        },
        save: (state) => storage.setItem(key, JSON.stringify(state)),
    };
}
