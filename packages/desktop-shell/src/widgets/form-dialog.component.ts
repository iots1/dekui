import { t } from '../i18n/shell.text.ts';
import { blurActive, openDialog } from './dialog.component.ts';
import type { FieldName } from './field.component.ts';
import { createForm, type FormSection } from './form.component.ts';

/** Rules that span fields, or need more than the form knows. */
export type FormCheck<Values> = (
    values: Partial<Values>,
) => { field: FieldName<Values>; message: string }[];

interface FormDialogOptions<Values> {
    title: string;
    schema: FormSection<Values>[];
    values?: Partial<Values> | undefined;
    check?: FormCheck<Values>;
    submitLabel?: string;
    /** False for a form that does not save, whose button is then not green. */
    isSave?: boolean;
}

/**
 * A schema form in a dialog. Resolves with the values, or null when cancelled.
 */
export async function openFormDialog<Values extends object>(
    options: FormDialogOptions<Values>,
): Promise<Partial<Values> | null> {
    const { title, schema, values = {}, check, submitLabel = t('Save'), isSave = true } = options;
    const form = createForm<Values>(schema, {
        submitButton: {
            click: () =>
                form.el.closest('dialog')?.querySelector<HTMLElement>('.btn--primary')?.click(),
        },
    });
    form.load(values);

    const validate = (): boolean => {
        blurActive();
        const errors = form.validate();
        for (const error of check?.(form.values()) ?? []) {
            form.setError(error.field, error.message);
            errors.push({ name: error.field, message: error.message });
        }
        const [first] = errors;
        if (first !== undefined) form.focus(first.name);
        return first === undefined;
    };
    const confirmDiscard = async (): Promise<boolean> =>
        !form.isDirty() ||
        (await openDialog({
            title: t('Discard what you typed?'),
            actions: [
                { label: t('Discard'), value: true, key: 'D' },
                { label: t('Keep editing'), value: null, key: 'B', primary: true },
            ],
        })) === true;

    const opened = openDialog({
        title,
        body: form.el,
        className: 'dialog--form',
        beforeDismiss: confirmDiscard,
        actions: [
            { label: submitLabel, value: 'ok', primary: true, isSave, validate },
            { label: t('Cancel'), value: null },
        ],
    });
    form.el.querySelector<HTMLElement>('[data-nav]')?.focus();
    return (await opened) === 'ok' ? form.values() : null;
}
