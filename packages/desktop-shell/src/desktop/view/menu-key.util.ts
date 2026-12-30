/** The keyboard's right-click. Mac keyboards have no menu key, so Shift+F10 is read too. */
import type { IPoint } from '../../widgets/interfaces/point.interface.ts';

export const isMenuKey = (event: KeyboardEvent): boolean =>
    event.key === 'ContextMenu' || (event.key === 'F10' && event.shiftKey);

/** Where to drop a menu for `element`: at the pointer, or under it when a key asked. */
export function menuPoint(element: Element, event?: MouseEvent): IPoint {
    const box = element.getBoundingClientRect();
    if (event === undefined || (event.clientX === 0 && event.clientY === 0)) {
        return { x: box.left, y: box.bottom };
    }
    return { x: event.clientX, y: event.clientY };
}
