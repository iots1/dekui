import type { FormCheck } from '../types/form-check.type.ts';
import type { IFormSection } from './form-section.interface.ts';

export interface IFormDialogOptions<Values> {
    title: string;
    schema: readonly IFormSection<Values>[];
    values?: Partial<Values> | undefined;
    check?: FormCheck<Values>;
    submitLabel?: string;
    /** False for a form that does not save, whose button is then not green. */
    isSave?: boolean;
}
