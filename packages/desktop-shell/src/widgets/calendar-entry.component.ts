/** One entry as it is drawn. The cells and the status line say it; this is the picture. */
import { h } from '../core/dom.util.ts';
import { t } from '../i18n/shell.text.ts';
import type { DrawState } from './calendar-draw.type.ts';
import type { CalendarEntry, CalendarRange } from './calendar.type.ts';
import { isBanner, timeOf } from './calendar.util.ts';

export const hoursOf = (range: CalendarRange): string =>
    isBanner(range) ? t('all day') : `${timeOf(range.start)}–${timeOf(range.end)}`;

export const wordsOf = (entry: CalendarEntry): string =>
    [entry.title, entry.detail].filter((word) => word !== undefined && word !== '').join(' · ');

interface EntryLook {
    /** `bar` is filled, `dot` is a line of text, `block` stands on the hours. */
    shape: 'bar' | 'dot' | 'block';
    isPreview?: boolean;
}

export function entryElement(
    entry: CalendarEntry,
    state: DrawState,
    { shape, isPreview = false }: EntryLook,
    extra: string = '',
): HTMLElement {
    const classes = [
        'calendar__entry',
        `calendar__entry--${shape}`,
        `calendar__entry--${entry.color}`,
        entry.isFaded === true ? 'calendar__entry--faded' : '',
        !isPreview && state.pickedId === entry.id ? 'calendar__entry--picked' : '',
        !isPreview && state.preview?.id === entry.id ? 'calendar__entry--leaving' : '',
        isPreview ? 'calendar__entry--moving' : '',
        extra,
    ];
    const el = h(
        'div',
        {
            class: classes.filter(Boolean).join(' '),
            'aria-hidden': 'true',
            title: `${hoursOf(entry)} · ${wordsOf(entry)}`,
            onmousedown: (event) => state.onPress(event, entry, 'move'),
        },
        shape === 'bar' ? null : h('span', { class: 'calendar__time' }, timeOf(entry.start)),
        h('span', { class: 'calendar__name' }, entry.title),
        shape === 'block' && entry.detail !== undefined ? h('small', {}, entry.detail) : null,
        shape === 'block' && entry.canResize === true
            ? h('span', {
                  class: 'calendar__handle',
                  onmousedown: (event) => state.onPress(event, entry, 'resize'),
              })
            : null,
    );
    return el;
}
