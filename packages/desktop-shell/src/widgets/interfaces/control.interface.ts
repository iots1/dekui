import type { FieldInput } from '../types/field-input.type.ts';
import type { FieldValue } from '../types/field-value.type.ts';

export interface IControl {
    el: HTMLElement;
    input: FieldInput;
    get: () => FieldValue | undefined;
    set: (value: FieldValue | undefined) => void;
    /** Why what is typed cannot be read, or null. */
    error?: () => string | null;
    hint?: () => string;
}
