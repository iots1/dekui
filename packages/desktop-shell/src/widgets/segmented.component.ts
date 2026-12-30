/** One of a few, side by side, such as the views of a page. Each may name its key. */
import { h } from '../core/dom.util.ts';
import type { ISegmentedOptions } from './interfaces/segmented-options.interface.ts';
import type { ISegmented } from './interfaces/segmented.interface.ts';

export function createSegmented<Value extends string>({
    label,
    segments,
    value,
    onPick,
}: ISegmentedOptions<Value>): ISegmented<Value> {
    const buttons = segments.map((segment) =>
        h(
            'button',
            {
                type: 'button',
                class: 'segmented__button',
                onclick: () => onPick(segment.value),
            },
            segment.title,
            segment.keys === undefined ? null : h('kbd', {}, segment.keys),
        ),
    );
    const show = (next: Value): void => {
        buttons.forEach((button, index) => {
            button.setAttribute('aria-pressed', String(segments[index]?.value === next));
        });
    };
    show(value);
    return {
        el: h('div', { class: 'segmented', role: 'group', 'aria-label': label }, buttons),
        show,
    };
}
