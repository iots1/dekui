/** What is known of one entry, as a list of names and values. */
import { h } from '@dekui/desktop-shell';

export interface DetailLine {
    label: string;
    value: string;
}

/** Lines with nothing to say are left out. */
export const detailBody = (lines: DetailLine[]): HTMLElement =>
    h(
        'dl',
        { class: 'event-detail' },
        lines
            .filter((line) => line.value !== '')
            .map(({ label, value }) => [h('dt', {}, label), h('dd', {}, value)]),
    );
