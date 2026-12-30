import type { FieldDef } from '../types/field-def.type.ts';

export interface IFormSection<Values> {
    id: string;
    title: string;
    groups: { title?: string; fields: FieldDef<Values>[] }[];
}
