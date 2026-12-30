import type { FieldValue } from '../types/field-value.type.ts';
import type { IFormApi } from './form-api.interface.ts';
import type { ILookupItem } from './lookup-item.interface.ts';

/** The callbacks of a field, whatever type of value it holds. */
export interface IChangeHandler<Values> {
    validate?(value: FieldValue, values: Partial<Values>): string | null;
    onChange?(value: FieldValue, form: IFormApi<Values>, option?: ILookupItem): void;
}
