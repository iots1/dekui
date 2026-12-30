import type { FieldName } from './field-name.type.ts';

/** Rules that span fields, or need more than the form knows. */
export type FormCheck<Values> = (
    values: Partial<Values>,
) => { field: FieldName<Values>; message: string }[];
