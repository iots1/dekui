import type { FormSave } from '../types/form-save.type.ts';
import type { IFormDialogOptions } from './form-dialog-options.interface.ts';

export interface ISavingFormDialogOptions<Values, Saved> extends IFormDialogOptions<Values> {
    /**
     * Makes the dialog stay open until the write is answered, and resolve with what it gave. A
     * refusal is shown in the form, which keeps what was typed.
     */
    save: FormSave<Values, Saved>;
}
