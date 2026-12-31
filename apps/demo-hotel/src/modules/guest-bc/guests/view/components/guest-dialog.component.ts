import { openFormDialog, type FormSave } from '@dekui/desktop-shell';

import type { IGuestDraft } from '../../domain/interfaces/guest-draft.interface.ts';
import { t } from '../../guests.text.ts';
import { GUEST_FORM } from '../constants/guest-form.constants.ts';

/** Takes what is being edited and how it is written -> what was saved, or null when cancelled. */
export const editGuest = <Saved>(
    values: IGuestDraft | undefined,
    save: FormSave<IGuestDraft, Saved>,
): Promise<Saved | null> =>
    openFormDialog({
        title: values === undefined ? t('New guest') : t('Edit guest'),
        schema: GUEST_FORM,
        values,
        save,
    });
