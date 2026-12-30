/** One of a few, side by side, such as the views of a page. Each may name its key. */
import { h } from '../core/dom.util.ts';

export interface Segment<Value extends string> {
    value: Value;
    title: string;
    keys?: string;
}

export interface Segmented<Value extends string> {
    el: HTMLElement;
    show: (value: Value) => void;
}

interface SegmentedOptions<Value extends string> {
    label: string;
    segments: Segment<Value>[];
    value: Value;
    onPick: (value: Value) => void;
}

export function createSegmented<Value extends string>({
    label,
    segments,
    value,
    onPick,
}: SegmentedOptions<Value>): Segmented<Value> {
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
