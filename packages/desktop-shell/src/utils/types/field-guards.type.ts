import type { Guard } from './guard.type.ts';

/** One guard for every field, the optional ones included: a new field does not compile without. */
export type FieldGuards<Value> = { [Key in keyof Value]-?: Guard<Value[Key]> };
