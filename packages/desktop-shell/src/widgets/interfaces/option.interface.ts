import type { OptionValue } from '../types/option-value.type.ts';

export interface IOption<Value = OptionValue | null> {
    value: Value;
    label: string;
    code?: string;
    /** Shown once chosen, instead of the label. */
    text?: string;
    /** Tells options apart when values repeat. */
    key?: string;
    aliases?: string[];
}
