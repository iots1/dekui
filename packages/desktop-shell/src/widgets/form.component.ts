import { h, uid } from '../core/dom.util.ts';
import { t } from '../i18n/shell.text.ts';
import { getPath, setPath } from '../utils/object.util.ts';
import {
    createField,
    type Field,
    type FieldDef,
    type FieldInput,
    type FieldValue,
    type FormApi,
} from './field.component.ts';
import type { LookupItem } from './lookup.component.ts';

export interface FormSection<Values> {
    id: string;
    title: string;
    groups: { title?: string; fields: FieldDef<Values>[] }[];
}

export interface FormError {
    name: string;
    message: string;
}

interface FormOptions {
    onChange?: (name: string) => void;
    /** The keyboard moved into that section. */
    onSection?: (id: string) => void;
    /** What Enter presses. */
    submitButton?: { click: () => void };
}

interface DrawnSection<Values> extends FormSection<Values> {
    el: HTMLElement;
    names: string[];
}

export interface Form<Values> extends FormApi<Values> {
    el: HTMLFormElement;
    sections: DrawnSection<Values>[];
    /** Re-run visible/required/hint rules after fill(). */
    refresh: () => void;
    /** What is wrong, with the messages painted on the fields. */
    validate: () => FormError[];
    load: (values: Partial<Values>) => void;
    setError: (name: string, message: string | null) => void;
    isDirty: () => boolean;
    focus: (name: string) => void;
    focusSection: (id: string) => void;
    stepSection: (delta: number) => void;
}

/** The callbacks of a field, whatever type of value it holds. */
interface ChangeHandler<Values> {
    validate?(value: FieldValue, values: Partial<Values>): string | null;
    onChange?(value: FieldValue, form: FormApi<Values>, option?: LookupItem): void;
}

/**
 * Schema-driven form.
 * `Values` is the data it edits, so a misspelt field name does not compile.
 * Tab moves between fields and Enter presses `submitButton` (a textarea keeps Enter for a new
 * line), like any web form.
 */
export function createForm<Values extends object>(
    schema: FormSection<Values>[],
    { onChange, onSection, submitButton }: FormOptions = {},
): Form<Values> {
    const fields = new Map<string, Field<Values>>();
    const sections: DrawnSection<Values>[] = [];
    let baseline = '';
    let submitted = false;
    let silent = true;

    const api: FormApi<Values> = {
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
            if (silent) return;
            const field = fields.get(name);
            if (field !== undefined) {
                // An error put there from outside was about the value that has just gone.
                if (!submitted) field.setError(null);
                reportChange(field.def, field.get(), option);
            }
            refresh();
            if (submitted) validate();
            onChange?.(name);
        },
    };

    const el = h('form', { class: 'form', novalidate: true, onsubmit: (e) => e.preventDefault() });

    for (const section of schema) {
        const headingId = uid('section');
        const block = h(
            'section',
            { class: 'form__section', 'aria-labelledby': headingId },
            h('h2', { id: headingId }, section.title),
        );
        const names: string[] = [];
        for (const group of section.groups) {
            const grid = h('div', { class: 'form__grid' });
            for (const def of group.fields) {
                const field = createField(def, api);
                fields.set(def.name, field);
                names.push(def.name);
                grid.append(field.el);
            }
            if (group.title !== undefined) block.append(h('h3', {}, group.title));
            block.append(grid);
        }
        sections.push({ ...section, el: block, names });
        el.append(block);
    }

    // A field's own value always has the type its `def` expects; the compiler sees only the union.
    function reportChange(def: FieldDef<Values>, value: FieldValue, option?: LookupItem): void {
        (def as ChangeHandler<Values>).onChange?.(value, api, option);
    }

    function resolve<Answer>(
        rule: Answer | ((values: Partial<Values>) => Answer) | undefined,
        values: Partial<Values>,
        fallback: Answer,
    ): Answer {
        if (typeof rule === 'function') {
            return (rule as (values: Partial<Values>) => Answer)(values);
        }
        return rule ?? fallback;
    }

    function refresh(): void {
        const values = api.values();
        for (const field of fields.values()) {
            field.refresh({
                visible: resolve(field.def.visible, values, true),
                required: resolve(field.def.required, values, false),
                note: resolve(field.def.hint, values, ''),
                flag: resolve(field.def.flag, values, ''),
            });
        }
    }

    function validate(): FormError[] {
        const values = api.values();
        const errors: FormError[] = [];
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
                    message =
                        (field.def as ChangeHandler<Values>).validate?.(value, values) ?? null;
                }
            }
            field.setError(message);
            if (message !== null) errors.push({ name, message });
        }
        return errors;
    }

    const navigable = (): FieldInput[] =>
        [...el.querySelectorAll<FieldInput>('[data-nav]')].filter(
            (n) => n.closest('[hidden]') === null && !n.disabled,
        );

    /** Tab goes past fields already filled for the user; Shift+Tab still visits them. */
    function skipFilled(event: KeyboardEvent, from: FieldInput): void {
        const values = api.values();
        const list = navigable();
        const after = list.slice(list.indexOf(from) + 1);
        const isSkipped = (input: FieldInput): boolean =>
            fields.get(input.name)?.def.skip?.(values, from.name) === true;
        const next = after.find((input) => !isSkipped(input));
        if (next === undefined || next === after[0]) return; // the browser's own Tab
        event.preventDefault();
        next.focus();
    }

    el.addEventListener('keydown', (event) => {
        if (event.ctrlKey || event.metaKey || event.altKey || event.isComposing) return;
        const input = event.target as FieldInput;
        if (!('nav' in input.dataset)) return;
        if (event.key === 'Tab' && !event.shiftKey) {
            skipFilled(event, input);
            return;
        }
        // Already used: an open list took it to pick a row. Shift+Enter is the page's to use.
        if (event.key !== 'Enter' || event.defaultPrevented || event.shiftKey) return;
        if (input instanceof HTMLTextAreaElement) return; // a new line
        event.preventDefault();
        // A held key does nothing, so it cannot save by surprise.
        if (!event.repeat) submitButton?.click();
    });

    const sectionIndex = (): number =>
        sections.findIndex((s) => s.el.contains(document.activeElement));

    el.addEventListener('focusin', (event) => {
        (event.target as Element).closest('.field')?.scrollIntoView({ block: 'nearest' });
        const section = sections[sectionIndex()];
        if (section !== undefined) onSection?.(section.id);
    });

    function focusSection(id: string): void {
        const section = sections.find((s) => s.id === id);
        const first = navigable().find((n) => section?.el.contains(n) === true);
        first?.focus({ preventScroll: true });
        if (first !== undefined) section?.el.scrollIntoView({ block: 'start' });
    }

    return Object.assign(api, {
        el,
        sections,
        refresh,
        validate() {
            submitted = true;
            return validate();
        },
        load(values: Partial<Values>) {
            silent = true;
            submitted = false;
            for (const [name, field] of fields) {
                field.set((getPath(values, name) ?? null) as FieldValue);
                field.setError(null);
            }
            silent = false;
            refresh();
            baseline = JSON.stringify(api.values());
        },
        setError: (name: string, message: string | null) => fields.get(name)?.setError(message),
        isDirty: () => JSON.stringify(api.values()) !== baseline,
        focus: (name: string) => fields.get(name)?.input.focus(),
        focusSection,
        stepSection(delta: number) {
            const current = Math.max(0, sectionIndex());
            const to = sections[Math.min(sections.length - 1, Math.max(0, current + delta))];
            if (to !== undefined) focusSection(to.id);
        },
    });
}
