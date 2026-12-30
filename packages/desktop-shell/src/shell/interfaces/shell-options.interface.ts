import type { IPoint } from '../../widgets/interfaces/point.interface.ts';

export interface IShellOptions {
    appName: string;
    userName: string;
    spaceCount: number;
    onMenu: () => void;
    onPalette: () => void;
    onThemes: () => void;
    onLanguage: () => void;
    onPanels: (at: IPoint) => void;
    onSpace: (index: number) => void;
}
