import type { Spots } from '../../domain/types/spots.type.ts';
import type { PanelData } from '../types/panel-data.type.ts';

export interface IWidgets {
    el: HTMLElement;
    /** The panels to show, in order, and the spots of the ones placed by hand. */
    show: (list: PanelData[], spots: Spots) => void;
}
