import type { IBaseField } from './base-field.interface.ts';

export interface ITextField<Values> extends IBaseField<Values, string> {
    maxLength?: number;
}
