import type { OptionValue } from '../types/option-value.type.ts';

export interface ICombobox {
    el: HTMLElement;
    input: HTMLInputElement;
    get: () => OptionValue | null;
    set: (value: OptionValue | null | undefined) => void;
    error: () => string | null;
}
