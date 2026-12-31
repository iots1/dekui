/**
 * Keyboard layer. A binding is plain data:
 *   { keys: ['Enter', 'Mod+S'], label: 'Save', run, isEnabled?, isHidden? }
 * The same list drives dispatch, the status bar and the help dialog.
 *
 * Letters and digits are read from the physical key (event.code), so shortcuts keep
 * working while the keyboard is switched to Thai.
 */
import type { IBinding } from '../core/interfaces/binding.interface.ts';
import { KEEPS_ENTER_SELECTOR } from './constants/enter.constants.ts';
import type { IKeyPress } from './interfaces/key-press.interface.ts';

export const isMac: boolean =
    typeof navigator !== 'undefined' && navigator.userAgent.includes('Mac OS X');

export function comboFromEvent(event: IKeyPress): string {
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

export function findBinding(bindings: IBinding[], combo: string): IBinding | undefined {
    return bindings.find(
        (binding) => binding.keys.includes(combo) && (binding.isEnabled?.() ?? true),
    );
}

/** Enter belongs to what has the keyboard before it belongs to the page. */
export function keepsEnter(target: EventTarget | null): boolean {
    // A target need not be an element: the document takes keys too.
    const element: Partial<Element> | null = target;
    return (element?.closest?.(KEEPS_ENTER_SELECTOR) ?? null) !== null;
}

export function isOverlayOpen(): boolean {
    return document.querySelector('dialog[open]') !== null;
}

/**
 * While an input method composes a word, Enter picks a candidate and Escape drops it: neither is
 * for the application. Only Escape is default-prevented: a browser may still cancel an open dialog
 * for it, and the input method has had the key by the time the page sees it.
 */
export function stopComposingKey(
    event: Pick<
        KeyboardEvent,
        'key' | 'isComposing' | 'preventDefault' | 'stopImmediatePropagation'
    >,
): void {
    if (!event.isComposing) return;
    event.stopImmediatePropagation();
    if (event.key === 'Escape') event.preventDefault();
}

/** In the capture phase, so that no widget sees such a key and none has to ask for itself. */
export function initComposingGuard(): void {
    document.addEventListener('keydown', stopComposingKey, { capture: true });
}

/**
 * Document-level dispatcher. Widgets handle their own keys first and call
 * preventDefault(); anything they leave alone is matched against getBindings().
 * Keys of a word being composed never get here: see initComposingGuard().
 */
export function initKeyboard(getBindings: () => IBinding[]): void {
    document.addEventListener('keydown', (event) => {
        if (event.defaultPrevented || isOverlayOpen()) return;
        const combo = comboFromEvent(event);
        const isEnter = combo === 'Enter' || combo === 'Shift+Enter';
        if (isEnter && keepsEnter(event.target)) return;
        const binding = findBinding(getBindings(), combo);
        if (binding === undefined) return;
        event.preventDefault();
        if (!event.repeat) binding.run();
    });
}
