/** What a form does between being confirmed and being answered. No DOM. */
import { ApiError } from '../api/api-client.service.ts';
import { messageOf } from '../utils/error.util.ts';
import type { IFormRefusal } from './interfaces/form-refusal.interface.ts';
import type { IFormSavingOptions } from './interfaces/form-saving-options.interface.ts';
import type { IFormSaving } from './interfaces/form-saving.interface.ts';

export function createFormSaving<Values, Saved>({
    save,
    hold,
    release,
    refuse,
    done,
}: IFormSavingOptions<Values, Saved>): IFormSaving<Values> {
    let isSaving = false;
    let isSaved = false;

    return {
        get isSaving(): boolean {
            return isSaving;
        },
        async confirm(values): Promise<void> {
            if (isSaving || isSaved) return;
            isSaving = true;
            hold();
            let saved: Saved | null;
            try {
                saved = await save(values);
            } catch (error) {
                isSaving = false;
                release();
                refuse(error);
                return;
            }
            isSaving = false;
            if (saved === null) release();
            else {
                isSaved = true;
                done(saved);
            }
        },
    };
}

/** A server may name the field it refuses: one that the form does not show is said of the form. */
export function formRefusalOf(error: unknown, isShown: (field: string) => boolean): IFormRefusal {
    const named = error instanceof ApiError ? error.field : null;
    return {
        field: named !== null && isShown(named) ? named : null,
        message: messageOf(error),
    };
}
