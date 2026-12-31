import { h } from '../core/dom.util.ts';
import { t } from '../i18n/shell.text.ts';
import { blurActive, finishDialog, openDialog } from './dialog.component.ts';
import { createFormSaving, formRefusalOf } from './form-saving.util.ts';
import { createForm } from './form.component.ts';
import type { IFormDialogOptions } from './interfaces/form-dialog-options.interface.ts';
import type { IFormSaving } from './interfaces/form-saving.interface.ts';
import type { ISavingFormDialogOptions } from './interfaces/saving-form-dialog-options.interface.ts';

/**
 * A schema form in a dialog. With `save` it stays open until the write is answered and resolves
 * with what was saved; without, it resolves with the values as soon as it is confirmed. null when
 * cancelled.
 */
export function openFormDialog<Values extends object, Saved>(
    options: ISavingFormDialogOptions<Values, Saved>,
): Promise<Saved | null>;
export function openFormDialog<Values extends object>(
    options: IFormDialogOptions<Values>,
): Promise<Partial<Values> | null>;
export async function openFormDialog<Values extends object, Saved>(
    options: IFormDialogOptions<Values> | ISavingFormDialogOptions<Values, Saved>,
): Promise<Partial<Values> | Saved | null> {
    const { title, schema, values = {}, check, submitLabel = t('Save'), isSave = true } = options;
    const form = createForm<Values>(schema, {
        submitButton: {
            click: () => actionButtons()[0]?.click(),
        },
    });
    form.load(values);

    const actionButtons = (): HTMLButtonElement[] => [
        ...(form.el
            .closest('dialog')
            ?.querySelectorAll<HTMLButtonElement>('.dialog__actions button') ?? []),
    ];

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
                { label: t('Keep editing'), value: null, key: 'B', isPrimary: true },
            ],
        })) === true;

    /** Where the keyboard was in the form, to put it back after a save that wrote nothing. */
    let lastFocus: HTMLElement | null = null;
    let saved: Saved | null = null;
    let saving: IFormSaving<Values> | null = null;

    if ('save' in options) {
        const failure = h('p', {
            class: 'alert alert--danger form__error',
            role: 'alert',
            hidden: true,
        });
        form.el.prepend(failure);

        const showBusy = (isBusy: boolean): void => {
            form.el.inert = isBusy;
            form.el.closest('dialog')?.setAttribute('aria-busy', String(isBusy));
            const buttons = actionButtons();
            for (const button of buttons) button.setAttribute('aria-disabled', String(isBusy));
            const [submit] = buttons;
            submit?.setAttribute('aria-busy', String(isBusy));
            if (submit !== undefined && isSave) {
                submit.textContent = isBusy ? t('Saving…') : submitLabel;
            }
        };
        const isShown = (name: string): boolean => {
            const input = form.el.elements.namedItem(name);
            return input instanceof HTMLElement && input.closest('[hidden]') === null;
        };

        saving = createFormSaving<Values, Saved>({
            save: options.save,
            hold: (): void => {
                failure.hidden = true;
                showBusy(true);
                // The keyboard stays in the dialog, or Esc would reach the browser, which closes it.
                actionButtons()[0]?.focus();
            },
            release: (): void => {
                showBusy(false);
                (lastFocus ?? actionButtons()[0])?.focus();
            },
            refuse: (error): void => {
                const { field, message } = formRefusalOf(error, isShown);
                if (field !== null) {
                    form.setError(field, message);
                    form.focus(field);
                    return;
                }
                failure.textContent = message;
                failure.hidden = false;
            },
            done: (result): void => {
                saved = result;
                finishDialog(form.el, 'ok');
            },
        });
    }

    /** -> whether the dialog may close now. One that saves closes itself, when it is answered. */
    const confirm = (): boolean => {
        if (saving?.isSaving === true) {
            // Mod+Enter has taken the focus off the button on its way here.
            actionButtons()[0]?.focus();
            return false;
        }
        if (!validate()) return false;
        if (saving === null) return true;
        void saving.confirm(form.values());
        return false;
    };
    const isIdle = (): boolean => saving?.isSaving !== true;

    const opened = openDialog({
        title,
        body: form.el,
        className: 'dialog--form',
        beforeDismiss: () => isIdle() && confirmDiscard(),
        actions: [
            { label: submitLabel, value: 'ok', isPrimary: true, isSave, validate: confirm },
            { label: t('Cancel'), value: null, validate: isIdle },
        ],
    });
    const dialog = form.el.closest('dialog');
    dialog?.addEventListener('focusin', (event) => {
        if (isIdle() && event.target instanceof HTMLElement) lastFocus = event.target;
    });
    // Tab would take the keyboard off the busy button, and from the last one out of the dialog.
    dialog?.addEventListener('keydown', (event) => {
        if (event.key === 'Tab' && !isIdle()) event.preventDefault();
    });
    form.el.querySelector<HTMLElement>('[data-nav]')?.focus();
    if ((await opened) !== 'ok') return null;
    return saving === null ? form.values() : saved;
}
