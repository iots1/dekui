import type { FieldName } from '../types/field-name.type.ts';
import type { Rule } from '../types/rule.type.ts';
import type { IFormApi } from './form-api.interface.ts';
import type { ILookupItem } from './lookup-item.interface.ts';

export interface IBaseField<Values, Value> {
    name: FieldName<Values>;
    label: string;
    /** Columns out of 12. */
    span?: number;
    required?: Rule<Values, boolean>;
    isVisible?: Rule<Values, boolean>;
    hint?: Rule<Values, string>;
    /** Runs on a filled field. The message, or null when the value is fine. */
    validate?(value: Value, values: Partial<Values>): string | null;
    /** `option` is the row picked, for a combobox or a lookup. */
    onChange?(value: Value | null, form: IFormApi<Values>, option?: ILookupItem): void;
}
