import { TABBABLE_SELECTOR } from './constants/focus.constants.ts';

/** Tab stays inside the window it is in, as it would in a separate program. */
export function trapTab(event: KeyboardEvent, container: HTMLElement): void {
    if (event.key !== 'Tab' || event.defaultPrevented) return;
    const items = [...container.querySelectorAll<HTMLElement>(TABBABLE_SELECTOR)].filter(
        (el) =>
            el.tabIndex >= 0 &&
            !('disabled' in el && el.disabled === true) &&
            el.closest('[inert]') === null &&
            el.offsetParent !== null,
    );
    const first = items[0];
    const last = items.at(-1);
    const [edge, next] = event.shiftKey ? [first, last] : [last, first];
    // A window whose page is still on its way has nothing to tab to, and keeps the keyboard.
    if (next === undefined) {
        event.preventDefault();
        return;
    }
    if (document.activeElement !== edge) return;
    event.preventDefault();
    next.focus();
}
