import type { OptionValue } from './option-value.type.ts';

/**
 * A column of the data that a field can hold, or one of a nested object: the 'name.th' of a guest. A name
 * that the data does not have does not compile.
 */
export type FieldName<Values> = {
    [Key in keyof Values & string]-?: NonNullable<Values[Key]> extends OptionValue
        ? Key
        : `${Key}.${keyof NonNullable<Values[Key]> & string}`;
}[keyof Values & string];
