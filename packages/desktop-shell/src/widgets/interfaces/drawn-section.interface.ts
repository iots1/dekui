import type { IFormSection } from './form-section.interface.ts';

export interface IDrawnSection<Values> extends IFormSection<Values> {
    el: HTMLElement;
    names: string[];
}
