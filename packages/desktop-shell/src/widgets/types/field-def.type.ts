import type { IFieldTypes } from '../interfaces/field-types.interface.ts';
import type { FieldType } from './field-type.type.ts';

/** One field of a form schema. */
export type FieldDef<Values> = IFieldTypes<Values>[FieldType];
