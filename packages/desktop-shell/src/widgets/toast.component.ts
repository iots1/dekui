import { h } from '../core/dom.util.ts';
import type { ToastTone } from '../core/types/toast-tone.type.ts';

let region: HTMLElement | undefined;

export function toast(message: string, tone: ToastTone = 'info'): void {
    if (region === undefined) {
        region = h('div', { class: 'toasts', role: 'status', 'aria-live': 'polite' });
        document.body.append(region);
    }
    const item = h('div', { class: `toast toast--${tone}` }, message);
    region.append(item);
    setTimeout(
        () => {
            item.remove();
        },
        tone === 'error' ? 6000 : 3500,
    );
}
