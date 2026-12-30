import { h, uid, type Props } from '../core/dom.util.ts';
import { t } from '../i18n/shell.text.ts';
import { formatDate, formatDateLong, parseDate, parseTime } from '../utils/date.util.ts';
import { attachDigitKeys, onlyDigits, thaiDigitsToArabic } from '../utils/digit-input.util.ts';
import type { Option, OptionValue } from './combobox-match.util.ts';
import { createCombobox } from './combobox.component.ts';
import { createLookup, type LookupItem } from './lookup.component.ts';

export type FieldValue = OptionValue | null;

/**
 * A column of the data that a field can hold, or one of a nested object: 'order.clinic_id'. A name
 * that the data does not have does not compile.
 */
export type FieldName<Values> = {
    [Key in keyof Values & string]-?: NonNullable<Values[Key]> extends OptionValue
        ? Key
        : `${Key}.${keyof NonNullable<Values[Key]> & string}`;
}[keyof Values & string];

/** What a field may do to the form it is in. */
export interface FormApi<Values> {
    values: () => Partial<Values>;
    get: (name: FieldName<Values>) => FieldValue | undefined;
    set: (name: FieldName<Values>, value: FieldValue) => void;
    /** Set a derived value without running that field's onChange (avoids loops). */
    fill: (name: FieldName<Values>, value: FieldValue | undefined) => void;
    input: (name: FieldName<Values>) => FieldInput | undefined;
    changed: (name: FieldName<Values>, option?: LookupItem) => void;
}

/** A fixed answer, or one that depends on what is filled in. */
type Rule<Values, Answer> = Answer | ((values: Partial<Values>) => Answer);

interface BaseField<Values, Value> {
    name: FieldName<Values>;
    label: string;
    /** Columns out of 12. */
    span?: number;
    required?: Rule<Values, boolean>;
    visible?: Rule<Values, boolean>;
    hint?: Rule<Values, string>;
    flag?: Rule<Values, string>;
    /** Tab jumps over the field when it is already filled for the user. */
    skip?: (values: Partial<Values>, from: string) => boolean;
    /** Runs on a filled field. The message, or null when the value is fine. */
    validate?(value: Value, values: Partial<Values>): string | null;
    /** `option` is the row picked, for a combobox or a lookup. */
    onChange?(value: Value | null, form: FormApi<Values>, option?: LookupItem): void;
}

interface TextField<Values> extends BaseField<Values, string> {
    maxLength?: number;
}

/** One entry per `type`, with the options and the kind of value it has. */
interface FieldTypes<Values> {
    text: TextField<Values> & { type?: 'text' };
    textarea: TextField<Values> & { type: 'textarea' };
    digits: TextField<Values> & { type: 'digits' };
    time: BaseField<Values, string> & { type: 'time' };
    date: BaseField<Values, string> & { type: 'date' };
    number: BaseField<Values, number> & { type: 'number' };
    checkbox: BaseField<Values, boolean> & { type: 'checkbox' };
    /** For a short fixed list. */
    select: BaseField<Values, OptionValue> & { type: 'select'; options: Option[] };
    /** For a long list, or one that depends on other fields. */
    combobox: BaseField<Values, OptionValue> & {
        type: 'combobox';
        options: Option[] | ((values: Partial<Values>) => Option[]);
        /** Text that matches nothing is kept as the value. */
        allowFree?: boolean;
    };
    /** Type-ahead against the server; `onPick` takes the rest of the row. */
    lookup: BaseField<Values, string> & {
        type: 'lookup';
        search: (keyword: string) => Promise<LookupItem[]>;
        onPick?(option: LookupItem, form: FormApi<Values>): void;
    };
}

type FieldType = keyof FieldTypes<object>;

/** One field of a form schema. */
export type FieldDef<Values> = FieldTypes<Values>[FieldType];

export type FieldInput = HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement;

interface Control {
    el: HTMLElement;
    input: FieldInput;
    get: () => FieldValue | undefined;
    set: (value: FieldValue | undefined) => void;
    /** Why what is typed cannot be read, or null. */
    error?: () => string | null;
    hint?: () => string;
}

export interface FieldState {
    visible: boolean;
    required: boolean;
    note: string;
    flag: string;
}

export interface Field<Values> {
    def: FieldDef<Values>;
    el: HTMLElement;
    input: FieldInput;
    get: () => FieldValue;
    set: (value: FieldValue | undefined) => void;
    formatError: () => string | null;
    refresh: (state: FieldState) => void;
    setError: (message: string | null) => void;
}

const textInput = (
    id: string,
    { maxLength }: { maxLength?: number } = {},
    extra: Props = {},
): HTMLInputElement =>
    h('input', {
        id,
        type: 'text',
        autocomplete: 'off',
        spellcheck: false,
        maxlength: maxLength,
        ...extra,
    });

const orNull = (text: string): string | null => (text === '' ? null : text);
const toText = (value: FieldValue | undefined): string => String(value ?? '');

/** Field types. To add a type, add one entry here and its options in FieldTypes. */
const TYPES: {
    [Type in FieldType]: <Values>(
        id: string,
        def: FieldTypes<Values>[Type],
        form: FormApi<Values>,
    ) => Control;
} = {
    text(id, def) {
        const input = textInput(id, def);
        return {
            el: input,
            input,
            get: () => orNull(input.value.trim()),
            set: (v): void => {
                input.value = toText(v);
            },
        };
    },
    textarea(id, def) {
        const input = h('textarea', { id, rows: 2, maxlength: def.maxLength });
        return {
            el: input,
            input,
            get: () => orNull(input.value.trim()),
            set: (v): void => {
                input.value = toText(v);
            },
        };
    },
    digits(id, def) {
        const input = textInput(id, {}, { inputmode: 'numeric' });
        attachDigitKeys(input);
        input.addEventListener('input', () => {
            const clean = onlyDigits(input.value).slice(0, def.maxLength);
            if (clean !== input.value) input.value = clean;
        });
        return {
            el: input,
            input,
            get: () => orNull(input.value),
            set: (v): void => {
                input.value = toText(v);
            },
        };
    },
    number(id) {
        const input = textInput(id, {}, { inputmode: 'decimal' });
        attachDigitKeys(input);
        const text = (): string => thaiDigitsToArabic(input.value).replace(',', '.').trim();
        const parsed = (): number | null => (/^\d+(\.\d+)?$/.test(text()) ? Number(text()) : null);
        return {
            el: input,
            input,
            get: parsed,
            set: (v): void => {
                input.value = toText(v);
            },
            error: () => (text() !== '' && parsed() === null ? t('Type a number') : null),
        };
    },
    lookup(id, def, form) {
        const lookup = createLookup({
            id,
            search: def.search,
            onPick: (option) => {
                def.onPick?.(option, form);
                form.changed(def.name, option);
            },
        });
        return {
            el: lookup.el,
            input: lookup.input,
            get: () => orNull(lookup.input.value.trim()),
            set: (v): void => {
                lookup.input.value = toText(v);
            },
        };
    },
    date(id) {
        const input = textInput(id, {}, { inputmode: 'numeric', placeholder: 'ddmmyyyy' });
        attachDigitKeys(input);
        const iso = (): string | null => {
            const parsed = parseDate(input.value);
            return parsed !== null && 'iso' in parsed ? parsed.iso : null;
        };
        input.addEventListener('blur', () => {
            const value = iso();
            if (value !== null) input.value = formatDate(value);
        });
        return {
            el: input,
            input,
            get: iso,
            set: (v): void => {
                input.value = formatDate(toText(v));
            },
            error: () => parseDate(input.value)?.error ?? null,
            hint: () => formatDateLong(iso()),
        };
    },
    time(id) {
        const input = textInput(id, {}, { inputmode: 'numeric', placeholder: 'hhmm' });
        attachDigitKeys(input);
        input.addEventListener('blur', () => {
            const parsed = parseTime(input.value);
            if (parsed !== null && 'time' in parsed) input.value = parsed.time;
        });
        return {
            el: input,
            input,
            get: (): string | null => {
                const parsed = parseTime(input.value);
                return parsed !== null && 'time' in parsed ? parsed.time : null;
            },
            set: (v): void => {
                input.value = toText(v).slice(0, 5);
            },
            error: () => parseTime(input.value)?.error ?? null,
        };
    },
    /**
     * A select box, for a short fixed list (`def.options` is an array). Type-ahead and arrows
     * are the browser's; a digit picks by code on any keyboard layout.
     */
    select(id, def) {
        const blank = def.required === true ? t('— Select —') : t('— None —');
        const rows: Option[] = [{ value: null, label: blank }, ...def.options];
        const text = (o: Option): string =>
            o.code !== undefined ? `${o.code} · ${o.label}` : o.label;
        let typed = ''; // codes past 9 take two digits
        let timer: ReturnType<typeof setTimeout> | undefined;
        const has = (code: string): boolean => rows.some((o) => o.code === code);
        const input = h(
            'select',
            {
                id,
                class: 'select',
                onkeydown: (event) => {
                    if (event.ctrlKey || event.metaKey || event.altKey) return;
                    const digit = /^(?:Digit|Numpad)(\d)$/.exec(event.code)?.[1];
                    if (digit === undefined) return;
                    event.preventDefault();
                    typed = has(typed + digit) ? typed + digit : digit;
                    clearTimeout(timer);
                    timer = setTimeout(() => {
                        typed = '';
                    }, 1000);
                    const index = rows.findIndex((o) => o.code === typed);
                    if (index < 0 || index === input.selectedIndex) return;
                    input.selectedIndex = index;
                    input.dispatchEvent(new Event('input', { bubbles: true }));
                },
            },
            rows.map((o) => h('option', {}, text(o))),
        );
        let unlisted: FieldValue = null;
        return {
            el: input,
            input,
            get: () =>
                input.selectedIndex < rows.length ? rows[input.selectedIndex]?.value : unlisted,
            set: (v): void => {
                input.options.length = rows.length;
                unlisted = null;
                let index = rows.findIndex((o) => o.value === v);
                // A saved code that is no longer offered stays, rather than being lost.
                if (index < 0 && v !== null && v !== undefined) {
                    unlisted = v;
                    input.append(h('option', {}, String(v)));
                    index = rows.length;
                }
                input.selectedIndex = Math.max(0, index);
            },
        };
    },
    combobox(id, def, form) {
        const getOptions = (): Option[] =>
            typeof def.options === 'function' ? def.options(form.values()) : def.options;
        return createCombobox({
            id,
            getOptions,
            allowFree: def.allowFree === true,
            onCommit: (_, option) => form.changed(def.name, option),
        });
    },
    checkbox(id) {
        const input = h('input', { id, type: 'checkbox' });
        return {
            el: input,
            input,
            get: () => input.checked,
            set: (v): void => {
                input.checked = v === true || v === 'true';
            },
        };
    },
};

export function createField<Values>(def: FieldDef<Values>, form: FormApi<Values>): Field<Values> {
    const id = uid(def.name.replaceAll('.', '-'));
    const type = def.type ?? 'text';
    // `type` picks the entry that takes exactly this `def`, which the compiler cannot follow.
    const create = TYPES[type] as (id: string, def: object, form: object) => Control;
    const control = create(id, def, form);
    const hint = h('small', { class: 'field__hint' });
    const error = h('small', { class: 'field__error', id: `${id}-error` });
    const label = h('label', { for: id }, def.label);

    control.input.dataset['nav'] = '';
    control.input.name = def.name;

    const el = h(
        'div',
        { class: `field field--${type}`, dataset: { span: def.span ?? 3 } },
        ...(type === 'checkbox'
            ? [h('div', { class: 'field__check' }, control.el, label)]
            : [label, control.el]),
        hint,
        error,
    );

    // Comboboxes report through onCommit; everything else reports as the user types.
    if (type !== 'combobox') control.input.addEventListener('input', () => form.changed(def.name));

    return {
        def,
        el,
        input: control.input,
        get: () => control.get() ?? null,
        set: control.set,
        formatError: () => control.error?.() ?? null,
        refresh({ visible, required, note, flag }): void {
            el.hidden = !visible;
            el.classList.toggle('field--flag', flag !== '');
            el.classList.toggle('field--required', required);
            control.input.required = required;
            hint.textContent =
                [control.hint?.() ?? '', flag, note].find((text) => text !== '') ?? '';
        },
        setError(message): void {
            error.textContent = message ?? '';
            const invalid = message !== null && message !== '';
            el.classList.toggle('field--invalid', invalid);
            control.input.setAttribute('aria-invalid', String(invalid));
            if (invalid) control.input.setAttribute('aria-describedby', error.id);
            else control.input.removeAttribute('aria-describedby');
        },
    };
}
