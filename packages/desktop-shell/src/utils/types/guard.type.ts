/** Says at run time that an unknown value is a `Value`: every field it promises is checked. */
export type Guard<Value> = (value: unknown) => value is Value;
