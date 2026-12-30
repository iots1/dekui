import { h, uid } from '../core/dom.util.ts';
import type { IDialogAction } from '../core/interfaces/dialog-action.interface.ts';
import type { IDialogOptions } from '../core/interfaces/dialog-options.interface.ts';
import { comboFromEvent, keepsEnter } from '../keymap/keyboard.service.ts';

const finishers = new WeakMap<Element, (value: unknown) => void>();

/** Commits a half-typed field: comboboxes and dates read their text on blur. */
export function blurActive(): void {
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
}

function lookOf(action: IDialogAction): string {
    if (action.isPrimary !== true) return '';
    return action.isSave === true ? 'btn--primary' : 'btn--accent';
}

/** Closes the dialog that `inside` is part of, as if an action with that value was chosen. */
export function finishDialog(inside: Element, value: unknown): void {
    const dialog = inside.closest('dialog');
    if (dialog !== null) finishers.get(dialog)?.(value);
}

/**
 * Modal built on the native <dialog>. Resolves with the chosen action value, or null when
 * dismissed with Esc or a click outside — so null must always be the harmless choice.
 * Actions may declare a single letter `key` (matched on the physical key). An action with
 * `validate` keeps the dialog open while it returns false. `beforeDismiss` may refuse a
 * dismissal, to protect typed input. The primary action runs on Mod+Enter, and on Enter
 * where nothing else takes it. `isSave` marks one that saves, which is what turns it green.
 * A `body` given as text becomes a paragraph, so a page can confirm something without
 * building DOM.
 */
export function openDialog<Value = unknown>({
    title,
    body,
    actions = [],
    className = '',
    beforeDismiss,
}: IDialogOptions<Value>): Promise<Value | null> {
    const titleId = uid('dialog');
    const previous = document.activeElement;

    return new Promise((resolve) => {
        const finish = (value: Value | null): void => {
            if (!dialog.isConnected) return;
            // Not close(): Chrome then gives the field its focus back without its caret, and
            // what is typed next goes nowhere.
            dialog.remove();
            if (previous instanceof HTMLElement) previous.focus();
            resolve(value);
        };

        const run = (action: IDialogAction<Value | null>): void => {
            if (action.validate?.() ?? true) finish(action.value);
        };
        const dismiss = async (): Promise<void> => {
            if ((await beforeDismiss?.()) ?? true) finish(null);
        };

        // Press and release must both be outside, so a text selection dragged out of the
        // box does not dismiss it. The backdrop reports the dialog itself as the target.
        let isPressedOutside = false;
        const isOutside = (e: MouseEvent): boolean => {
            if (e.target !== dialog) return false;
            const box = dialog.getBoundingClientRect();
            return (
                e.clientX < box.left ||
                e.clientX > box.right ||
                e.clientY < box.top ||
                e.clientY > box.bottom
            );
        };

        const buttons = actions.map((a) =>
            h(
                'button',
                {
                    type: 'button',
                    class: `btn ${lookOf(a)}`,
                    onclick: () => run(a),
                },
                a.label,
                a.key === undefined ? null : h('kbd', {}, a.key),
            ),
        );

        const dialog = h(
            'dialog',
            {
                class: `dialog ${className}`,
                'aria-labelledby': titleId,
                oncancel: (e) => {
                    e.preventDefault();
                    void dismiss();
                },
                onpointerdown: (e) => {
                    isPressedOutside = isOutside(e);
                },
                onclick: (e) => {
                    if (isPressedOutside && isOutside(e)) void dismiss();
                },
                onkeydown: (e) => {
                    // Taken at the key: a browser stops honouring preventDefault on `cancel`
                    // the second time and closes the dialog, losing what was typed.
                    if (e.key === 'Escape') {
                        if (e.defaultPrevented) return;
                        e.preventDefault();
                        void dismiss();
                        return;
                    }
                    const primary = actions.find((a) => a.isPrimary === true);
                    // The exact combination: Shift+Enter and Alt+Enter never submit.
                    const combo = comboFromEvent(e);
                    const isSubmit =
                        combo === 'Mod+Enter' ||
                        (combo === 'Enter' && !e.repeat && !keepsEnter(e.target));
                    if (primary !== undefined && !e.defaultPrevented && isSubmit) {
                        e.preventDefault();
                        blurActive();
                        run(primary);
                        return;
                    }
                    const action = actions.find(
                        (a) => a.key !== undefined && e.code === `Key${a.key}`,
                    );
                    if (
                        action !== undefined &&
                        !e.ctrlKey &&
                        !e.metaKey &&
                        !e.altKey &&
                        !(e.target instanceof HTMLInputElement)
                    ) {
                        e.preventDefault();
                        run(action);
                    }
                },
            },
            h('h2', { id: titleId }, title),
            typeof body === 'string' ? h('p', {}, body) : body,
            actions.length > 0 ? h('div', { class: 'dialog__actions' }, buttons) : null,
        );

        document.body.append(dialog);
        dialog.showModal();
        buttons[actions.findIndex((a) => a.isPrimary === true)]?.focus();
        finishers.set(dialog, (value) => finish(value as Value | null));
    });
}
