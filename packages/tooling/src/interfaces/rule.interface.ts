import type { Layer } from '../types/layer.type.ts';

export interface IRule {
    /** Layers of the own module that may be imported. */
    own: Layer[];
    /** True when a value, not only a type, may come from domain/. */
    takesDomainValues: boolean;
    /** May this name be taken from the desktop as a value? */
    isAllowed: (name: string) => boolean;
    /** Names that may not be imported, even as types. */
    hidden: readonly string[];
}
