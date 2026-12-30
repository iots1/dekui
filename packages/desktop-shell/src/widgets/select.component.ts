import { h } from '../core/dom.util.ts';

interface SelectOptions<Value> {
    label: string;
    options: { value: Value; label: string }[];
    value: Value;
    onChange: (value: Value) => void;
    onDone?: (() => void) | undefined;
}

export interface Select<Value> {
    el: HTMLSelectElement;
    set: (value: Value) => void;
    get: () => Value;
}

/**
 * A native <select>, for short lists that act as a setting or a filter (forms use the
 * combobox). Arrows and type-ahead are the browser's; Enter or Esc calls `onDone` so the
 * page can take focus back, and so does a choice made with the mouse.
 * The value may be of any type.
 */
export function createSelect<Value>({
    label,
    options,
    value,
    onChange,
    onDone,
}: SelectOptions<Value>): Select<Value> {
    // True while the coming change is a finished choice, not an arrow passing through.
    let isPicking = false;
    const el = h('select', {
        class: 'select',
        'aria-label': label,
        onpointerdown: () => {
            isPicking = true;
        },
        onkeydown: (event) => {
            isPicking = false;
            if (event.ctrlKey || event.metaKey || event.altKey) return;
            if (event.key !== 'Enter' && event.key !== 'Escape') return;
            event.preventDefault();
            onDone?.();
        },
        onchange: () => {
            onChange(get());
            if (isPicking) onDone?.();
        },
    });
    el.append(...options.map((o) => h('option', {}, o.label)));

    const get = (): Value => {
        const option = options[el.selectedIndex];
        if (option === undefined) throw new Error(`Nothing to select in "${label}"`);
        return option.value;
    };
    const set = (next: Value): void => {
        el.selectedIndex = Math.max(
            0,
            options.findIndex((o) => o.value === next),
        );
    };
    set(value);

    return {
        el,
        set,
        get,
    };
}
