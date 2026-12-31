import type { FormSave } from '../types/form-save.type.ts';

/** What the saving of a form calls, and when. */
export interface IFormSavingOptions<Values, Saved> {
    save: FormSave<Values, Saved>;
    /** The write is under way: fields and keys are to be held. */
    hold: () => void;
    /** The form is the user's again, with nothing written. */
    release: () => void;
    /** After `release`, when it was refused. */
    refuse: (error: unknown) => void;
    /** It was written: the form is to close. */
    done: (saved: Saved) => void;
}
