import type { FieldDef } from '../types/field-def.type.ts';
import type { FieldInput } from '../types/field-input.type.ts';
import type { FieldValue } from '../types/field-value.type.ts';
import type { IFieldState } from './field-state.interface.ts';

export interface IField<Values> {
    def: FieldDef<Values>;
    el: HTMLElement;
    input: FieldInput;
    get: () => FieldValue;
    set: (value: FieldValue | undefined) => void;
    formatError: () => string | null;
    refresh: (state: IFieldState) => void;
    setError: (message: string | null) => void;
}
