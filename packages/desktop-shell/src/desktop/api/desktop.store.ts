import type { ISavedDesktop } from '../domain/interfaces/saved-desktop.interface.ts';
import { savedDesktop } from '../domain/saved-desktop.model.ts';
import type { IDesktopStore } from './interfaces/desktop-store.interface.ts';

/**
 * Each user's desktop on this computer. A computer may be shared, so the key carries the user id.
 */
export function createDesktopStore(
    storage: Pick<Storage, 'getItem' | 'setItem'>,
    key: string,
): IDesktopStore {
    return {
        load(): ISavedDesktop | null {
            try {
                return savedDesktop(JSON.parse(storage.getItem(key) ?? 'null'));
            } catch {
                return null;
            }
        },
        save: (state) => storage.setItem(key, JSON.stringify(state)),
    };
}
