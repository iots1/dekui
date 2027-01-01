import type { OptionValue } from '../types/option-value.type.ts';
import type { IBaseField } from './base-field.interface.ts';
import type { IFormApi } from './form-api.interface.ts';
import type { ILookupItem } from './lookup-item.interface.ts';
import type { IOption } from './option.interface.ts';
import type { ITextField } from './text-field.interface.ts';

/** One entry per `type`, with the options and the kind of value it has. */
export interface IFieldTypes<Values> {
    text: ITextField<Values> & { type?: 'text' };
    textarea: ITextField<Values> & { type: 'textarea' };
    digits: ITextField<Values> & { type: 'digits' };
    time: IBaseField<Values, string> & { type: 'time' };
    date: IBaseField<Values, string> & { type: 'date' };
    number: IBaseField<Values, number> & { type: 'number' };
    checkbox: IBaseField<Values, boolean> & { type: 'checkbox' };
    /** For a short fixed list. */
    select: IBaseField<Values, OptionValue> & { type: 'select'; options: IOption[] };
    /** For a long list, or one that depends on other fields. */
    combobox: IBaseField<Values, OptionValue> & {
        type: 'combobox';
        options: IOption[] | ((values: Partial<Values>) => IOption[]);
        /** Text that matches nothing is kept as the value. */
        canBeFreeText?: boolean;
    };
    /** Type-ahead against the server; `onPick` takes the rest of the row. */
    lookup: IBaseField<Values, string> & {
        type: 'lookup';
        /** `signal` gives the search up: see `ILookupOptions.search`. */
        search: (keyword: string, signal: AbortSignal) => Promise<ILookupItem[]>;
        onPick?(option: ILookupItem, form: IFormApi<Values>): void;
        /** The value is the `id` of the row picked, not the words; other words are refused. */
        isPickOnly?: boolean;
        /** The row that the value loaded into a pick-only field stands for. */
        picked?: ILookupItem | undefined;
    };
}
