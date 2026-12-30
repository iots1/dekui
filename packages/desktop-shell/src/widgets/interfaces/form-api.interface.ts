import type { FieldInput } from '../types/field-input.type.ts';
import type { FieldName } from '../types/field-name.type.ts';
import type { FieldValue } from '../types/field-value.type.ts';
import type { ILookupItem } from './lookup-item.interface.ts';

/** What a field may do to the form it is in. */
export interface IFormApi<Values> {
    values: () => Partial<Values>;
    get: (name: FieldName<Values>) => FieldValue | undefined;
    set: (name: FieldName<Values>, value: FieldValue) => void;
    /** Set a derived value without running that field's onChange (avoids loops). */
    fill: (name: FieldName<Values>, value: FieldValue | undefined) => void;
    input: (name: FieldName<Values>) => FieldInput | undefined;
    changed: (name: FieldName<Values>, option?: ILookupItem) => void;
}
