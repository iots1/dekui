import { openFormDialog } from '@dekui/desktop-shell';

import type { IGuestDraft } from '../../domain/interfaces/guest-draft.interface.ts';
import { t } from '../../guests.text.ts';
import { GUEST_FORM } from '../constants/guest-form.constants.ts';

/** Takes what is being edited -> the form values, or null when cancelled. */
export const editGuest = (values?: IGuestDraft): Promise<Partial<IGuestDraft> | null> =>
    openFormDialog({
        title: values === undefined ? t('New guest') : t('Edit guest'),
        schema: GUEST_FORM,
        values,
    });
