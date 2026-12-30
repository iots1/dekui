import type { IDrawnSection } from './drawn-section.interface.ts';
import type { IFormApi } from './form-api.interface.ts';
import type { IFormError } from './form-error.interface.ts';

export interface IForm<Values> extends IFormApi<Values> {
    el: HTMLFormElement;
    sections: IDrawnSection<Values>[];
    /** Re-run visible/required/hint rules after fill(). */
    refresh: () => void;
    /** What is wrong, with the messages painted on the fields. */
    validate: () => IFormError[];
    load: (values: Partial<Values>) => void;
    setError: (name: string, message: string | null) => void;
    isDirty: () => boolean;
    focus: (name: string) => void;
    focusSection: (id: string) => void;
    stepSection: (delta: number) => void;
}
