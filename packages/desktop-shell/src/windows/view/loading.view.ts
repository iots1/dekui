import { h } from '../../core/dom.util.ts';
import { t } from '../../i18n/shell.text.ts';
import type { ILoadingView } from './interfaces/loading-view.interface.ts';

/** What a window holds while the code of its page is on the way. */
export function createLoadingView(): ILoadingView {
    const el = h('p', { class: 'empty', role: 'status' }, t('Loading…'));
    return {
        el,
        fail(): void {
            el.setAttribute('role', 'alert');
            el.textContent = t('This page could not be loaded. Close it and open it again.');
        },
    };
}
