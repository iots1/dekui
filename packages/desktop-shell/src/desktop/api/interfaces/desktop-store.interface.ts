import type { ISavedDesktop } from '../../domain/interfaces/saved-desktop.interface.ts';

export interface IDesktopStore {
    load: () => ISavedDesktop | null;
    /** Throws when the browser's storage is full. */
    save: (state: Partial<ISavedDesktop>) => void;
}
