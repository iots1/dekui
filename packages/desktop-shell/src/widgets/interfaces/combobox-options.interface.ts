import type { OptionValue } from '../types/option-value.type.ts';
import type { IOption } from './option.interface.ts';

export interface IComboboxOptions<Item extends IOption> {
    id?: string;
    /** Called on demand, so option lists may depend on other fields. */
    getOptions: () => Item[];
    /** Text that matches nothing is kept as the value. */
    canBeFreeText?: boolean;
    /** A box that must always hold something returns to this value instead of empty. */
    fallback?: OptionValue;
    onCommit?: (value: OptionValue | null, option: Item | undefined) => void;
}
