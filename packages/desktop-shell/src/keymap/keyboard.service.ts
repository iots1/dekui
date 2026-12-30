/**
 * Keyboard layer. A binding is plain data:
 *   { keys: ['Enter', 'Mod+S'], label: 'Save', run, enabled?, hidden? }
 * The same list drives dispatch, the status bar and the help dialog.
 *
 * Letters and digits are read from the physical key (event.code), so shortcuts keep
 * working while the keyboard is switched to Thai.
 */
import type { Binding } from '../core/page.type.ts';

/** The part of a KeyboardEvent that says what was pressed. */
export interface KeyPress {
    key: string;
    code?: string;
    ctrlKey?: boolean;
    metaKey?: boolean;
    altKey?: boolean;
    shiftKey?: boolean;
}

export const isMac: boolean =
    typeof navigator !== 'undefined' && navigator.userAgent.includes('Mac OS X');

export function comboFromEvent(event: KeyPress): string {
    const { code = '' } = event;
    let { key } = event;
    if (/^Key[A-Z]$/.test(code)) key = code.slice(3);
    else if (/^Digit\d$/.test(code) || (/^Numpad\d$/.test(code) && /^\d$/.test(event.key)))
        key = code.slice(-1);

    const mods: string[] = [];
    if (event.ctrlKey === true || event.metaKey === true) mods.push('Mod');
    if (event.altKey === true) mods.push('Alt');
    if (event.shiftKey === true) mods.push('Shift');
    return [...mods, key].join('+');
}

export function formatCombo(combo: string): string {
    return combo
        .replace('Mod', isMac ? '⌘' : 'Ctrl')
        .replace('Alt', isMac ? '⌥' : 'Alt')
        .replace('Escape', 'Esc')
        .replace('PageDown', 'PgDn')
        .replace('PageUp', 'PgUp');
}

export function findBinding(bindings: Binding[], combo: string): Binding | undefined {
    return bindings.find((b) => b.keys.includes(combo) && (b.enabled?.() ?? true));
}

const KEEPS_ENTER = 'button, a[href], textarea, summary, [role="button"], [contenteditable="true"]';

/** Enter belongs to what has the keyboard before it belongs to the page. */
export function keepsEnter(target: EventTarget | null): boolean {
    // A target need not be an element: the document takes keys too.
    const element = target as Partial<Element> | null;
    return (element?.closest?.(KEEPS_ENTER) ?? null) !== null;
}

export function isOverlayOpen(): boolean {
    return document.querySelector('dialog[open]') !== null;
}

/**
 * Document-level dispatcher. Widgets handle their own keys first and call
 * preventDefault(); anything they leave alone is matched against getBindings().
 */
export function initKeyboard(getBindings: () => Binding[]): void {
    document.addEventListener('keydown', (event) => {
        if (event.defaultPrevented || event.isComposing || isOverlayOpen()) return;
        const combo = comboFromEvent(event);
        const isEnter = combo === 'Enter' || combo === 'Shift+Enter';
        if (isEnter && keepsEnter(event.target)) return;
        const binding = findBinding(getBindings(), combo);
        if (binding === undefined) return;
        event.preventDefault();
        if (!event.repeat) binding.run();
    });
}
