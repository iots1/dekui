import type { IDockSettings } from '../../domain/interfaces/dock-settings.interface.ts';

export interface IDockSettingsOptions {
    settings: IDockSettings;
    onChange: (settings: IDockSettings) => void;
}
