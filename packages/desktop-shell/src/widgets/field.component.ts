import { h, uid } from '../core/dom.util.ts';
import type { Props } from '../core/types/props.type.ts';
import { t } from '../i18n/shell.text.ts';
import { formatDate, formatDateLong, parseDate, parseTime } from '../utils/date.util.ts';
import { attachDigitKeys, onlyDigits } from '../utils/digit-input.util.ts';
import { joinFacts } from '../utils/text.util.ts';
import { createCombobox } from './combobox.component.ts';
import type { IControl } from './interfaces/control.interface.ts';
import type { IFieldTypes } from './interfaces/field-types.interface.ts';
import type { IField } from './interfaces/field.interface.ts';
import type { IFormApi } from './interfaces/form-api.interface.ts';
import type { IOption } from './interfaces/option.interface.ts';
import { createLookupValue } from './lookup-value.util.ts';
import { createLookup } from './lookup.component.ts';
import { numberOf } from './number-text.util.ts';
import type { FieldDef } from './types/field-def.type.ts';
import type { FieldType } from './types/field-type.type.ts';
import type { FieldValue } from './types/field-value.type.ts';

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

/** Field types. To add a type, add one entry here and its options in IFieldTypes. */
const fieldTypes: {
    [Type in FieldType]: <Values>(
        id: string,
        def: IFieldTypes<Values>[Type],
        form: IFormApi<Values>,
    ) => IControl;
} = {
    text(id, def) {
        const input = textInput(id, def);
        return {
            el: input,
            input,
            get: () => orNull(input.value.trim()),
            set: (value): void => {
                input.value = toText(value);
            },
        };
    },
    textarea(id, def) {
        const input = h('textarea', { id, rows: 2, maxlength: def.maxLength });
        return {
            el: input,
            input,
            get: () => orNull(input.value.trim()),
            set: (value): void => {
                input.value = toText(value);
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
            set: (value): void => {
                input.value = toText(value);
            },
        };
    },
    number(id) {
        const input = textInput(id, {}, { inputmode: 'decimal' });
        attachDigitKeys(input);
        const parsed = (): number | null => numberOf(input.value);
        return {
            el: input,
            input,
            get: parsed,
            set: (value): void => {
                input.value = toText(value);
            },
            error: () =>
                input.value.trim() !== '' && parsed() === null ? t('Type a number') : null,
        };
    },
    lookup(id, def, form) {
        const held = createLookupValue(def.isPickOnly === true, def.picked);
        const lookup = createLookup({
            id,
            search: def.search,
            onPick: (option) => {
                held.pick(option);
                def.onPick?.(option, form);
                form.changed(def.name, option);
            },
        });
        return {
            el: lookup.el,
            input: lookup.input,
            get: () => held.valueOf(lookup.input.value),
            set: (value): void => {
                lookup.input.value = held.load(toText(value));
            },
            error: () => (held.isUnmatched(lookup.input.value) ? t('No such option') : null),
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
            set: (value): void => {
                input.value = formatDate(toText(value));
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
            set: (value): void => {
                input.value = toText(value).slice(0, 5);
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
        const rows: IOption[] = [{ value: null, label: blank }, ...def.options];
        const text = (row: IOption): string =>
            row.code !== undefined ? joinFacts([row.code, row.label]) : row.label;
        let typed = ''; // codes past 9 take two digits
        let timer: ReturnType<typeof setTimeout> | undefined;
        const has = (code: string): boolean => rows.some((row) => row.code === code);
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
                    const index = rows.findIndex((row) => row.code === typed);
                    if (index < 0 || index === input.selectedIndex) return;
                    input.selectedIndex = index;
                    input.dispatchEvent(new Event('input', { bubbles: true }));
                },
            },
            rows.map((row) => h('option', {}, text(row))),
        );
        let unlisted: FieldValue = null;
        return {
            el: input,
            input,
            get: () =>
                input.selectedIndex < rows.length ? rows[input.selectedIndex]?.value : unlisted,
            set: (value): void => {
                input.options.length = rows.length;
                unlisted = null;
                let index = rows.findIndex((row) => row.value === value);
                // A saved code that is no longer offered stays, rather than being lost.
                if (index < 0 && value !== null && value !== undefined) {
                    unlisted = value;
                    input.append(h('option', {}, String(value)));
                    index = rows.length;
                }
                input.selectedIndex = Math.max(0, index);
            },
        };
    },
    combobox(id, def, form) {
        const getOptions = (): IOption[] =>
            typeof def.options === 'function' ? def.options(form.values()) : def.options;
        return createCombobox({
            id,
            getOptions,
            canBeFreeText: def.canBeFreeText === true,
            onCommit: (_, option) => form.changed(def.name, option),
        });
    },
    checkbox(id) {
        const input = h('input', { id, type: 'checkbox' });
        return {
            el: input,
            input,
            get: () => input.checked,
            set: (value): void => {
                input.checked = value === true || value === 'true';
            },
        };
    },
};

export function createField<Values>(def: FieldDef<Values>, form: IFormApi<Values>): IField<Values> {
    const id = uid(def.name.replaceAll('.', '-'));
    const type = def.type ?? 'text';
    // `type` picks the entry that takes exactly this `def`, which the compiler cannot follow.
    const create = fieldTypes[type] as (id: string, def: object, form: object) => IControl;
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
        refresh({ isVisible, required, note }): void {
            el.hidden = !isVisible;
            el.classList.toggle('field--required', required);
            control.input.required = required;
            hint.textContent = [control.hint?.() ?? '', note].find((text) => text !== '') ?? '';
        },
        setError(message): void {
            error.textContent = message ?? '';
            const isInvalid = message !== null && message !== '';
            el.classList.toggle('field--invalid', isInvalid);
            control.input.setAttribute('aria-invalid', String(isInvalid));
            if (isInvalid) control.input.setAttribute('aria-describedby', error.id);
            else control.input.removeAttribute('aria-describedby');
        },
    };
}
