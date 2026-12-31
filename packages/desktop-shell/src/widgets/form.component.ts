import { h, uid } from '../core/dom.util.ts';
import { t } from '../i18n/shell.text.ts';
import { getPath, setPath } from '../utils/object.util.ts';
import { createField } from './field.component.ts';
import type { IChangeHandler } from './interfaces/change-handler.interface.ts';
import type { IField } from './interfaces/field.interface.ts';
import type { IFormApi } from './interfaces/form-api.interface.ts';
import type { IFormError } from './interfaces/form-error.interface.ts';
import type { IFormOptions } from './interfaces/form-options.interface.ts';
import type { IFormSection } from './interfaces/form-section.interface.ts';
import type { IForm } from './interfaces/form.interface.ts';
import type { ILookupItem } from './interfaces/lookup-item.interface.ts';
import type { FieldValue } from './types/field-value.type.ts';

/**
 * Schema-driven form.
 * `Values` is the data it edits, so a misspelt field name does not compile.
 * Tab moves between fields and Enter presses `submitButton` (a textarea keeps Enter for a new
 * line), like any web form.
 */
export function createForm<Values extends object>(
    schema: readonly IFormSection<Values>[],
    { submitButton }: IFormOptions = {},
): IForm<Values> {
    const fields = new Map<string, IField<Values>>();
    let baseline = '';
    let isSubmitted = false;
    let isSilent = true;

    const api: IFormApi<Values> = {
        values() {
            const out: Partial<Values> = {};
            for (const [name, field] of fields) setPath(out, name, field.get());
            return out;
        },
        get: (name) => fields.get(name)?.get(),
        set(name, value) {
            const field = fields.get(name);
            if (field === undefined) return;
            field.set(value);
            api.changed(name);
        },
        fill: (name, value) => fields.get(name)?.set(value),
        input: (name) => fields.get(name)?.input,
        changed(name, option) {
            if (isSilent) return;
            const field = fields.get(name);
            if (field !== undefined) {
                // An error put there from outside was about the value that has just gone.
                if (!isSubmitted) field.setError(null);
                reportChange(field.def, field.get(), option);
            }
            refresh();
            if (isSubmitted) validate();
        },
    };

    const el = h('form', {
        class: 'form',
        novalidate: true,
        onsubmit: (event) => event.preventDefault(),
    });

    for (const section of schema) {
        const headingId = uid('section');
        const block = h(
            'section',
            { class: 'form__section', 'aria-labelledby': headingId },
            h('h2', { id: headingId }, section.title),
        );
        for (const group of section.groups) {
            const grid = h('div', { class: 'form__grid' });
            for (const def of group.fields) {
                const field = createField(def, api);
                fields.set(def.name, field);
                grid.append(field.el);
            }
            if (group.title !== undefined) block.append(h('h3', {}, group.title));
            block.append(grid);
        }
        el.append(block);
    }

    // A field's own value always has the type its `def` expects. The compiler sees only the union,
    // and takes each member for an IChangeHandler because those declare methods.
    function reportChange(
        def: IChangeHandler<Values>,
        value: FieldValue,
        option?: ILookupItem,
    ): void {
        def.onChange?.(value, api, option);
    }

    function resolve<Answer extends boolean | string>(
        rule: Answer | ((values: Partial<Values>) => Answer) | undefined,
        values: Partial<Values>,
        fallback: Answer,
    ): Answer {
        if (typeof rule === 'function') {
            return rule(values);
        }
        return rule ?? fallback;
    }

    function refresh(): void {
        const values = api.values();
        for (const field of fields.values()) {
            field.refresh({
                isVisible: resolve(field.def.isVisible, values, true),
                required: resolve(field.def.required, values, false),
                note: resolve(field.def.hint, values, ''),
            });
        }
    }

    function validate(): IFormError[] {
        const values = api.values();
        const errors: IFormError[] = [];
        for (const [name, field] of fields) {
            let message: string | null = null;
            if (!field.el.hidden) {
                const value = field.get();
                message = field.formatError();
                if (
                    message === null &&
                    resolve(field.def.required, values, false) &&
                    (value === null || value === false)
                ) {
                    message = t('{label} is required', { label: field.def.label });
                }
                if (message === null && value !== null) {
                    const handler: IChangeHandler<Values> = field.def;
                    message = handler.validate?.(value, values) ?? null;
                }
            }
            field.setError(message);
            if (message !== null) errors.push({ name, message });
        }
        return errors;
    }

    el.addEventListener('keydown', (event) => {
        if (event.ctrlKey || event.metaKey || event.altKey || event.isComposing) return;
        const input = event.target;
        if (!(input instanceof HTMLElement) || !('nav' in input.dataset)) return;
        // Already used: an open list took it to pick a row. Shift+Enter is the page's to use.
        if (event.key !== 'Enter' || event.defaultPrevented || event.shiftKey) return;
        if (input instanceof HTMLTextAreaElement) return; // a new line
        event.preventDefault();
        // A held key does nothing, so it cannot save by surprise.
        if (!event.repeat) submitButton?.click();
    });

    el.addEventListener('focusin', (event) => {
        if (!(event.target instanceof Element)) return;
        event.target.closest('.field')?.scrollIntoView({ block: 'nearest' });
    });

    return Object.assign(api, {
        el,
        refresh,
        validate() {
            isSubmitted = true;
            return validate();
        },
        load(values: Partial<Values>) {
            isSilent = true;
            isSubmitted = false;
            for (const [name, field] of fields) {
                const value = getPath(values, name);
                const isHeld =
                    typeof value === 'string' ||
                    typeof value === 'number' ||
                    typeof value === 'boolean';
                field.set(isHeld ? value : null);
                field.setError(null);
            }
            isSilent = false;
            refresh();
            baseline = JSON.stringify(api.values());
        },
        setError: (name: string, message: string | null) => fields.get(name)?.setError(message),
        isDirty: () => JSON.stringify(api.values()) !== baseline,
        focus: (name: string) => fields.get(name)?.input.focus(),
    });
}
