/** What is known of one entry, as a list of names and values. */
import { h } from '@dekui/desktop-shell';

import type { IDetailLine } from '../interfaces/detail-line.interface.ts';

/** Lines with nothing to say are left out. */
export const detailBody = (lines: IDetailLine[]): HTMLElement =>
    h(
        'dl',
        { class: 'event-detail' },
        lines
            .filter((line) => line.value !== '')
            .map(({ label, value }) => [h('dt', {}, label), h('dd', {}, value)]),
    );
