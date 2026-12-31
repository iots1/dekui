/** One entry as it is drawn. The cells and the status line say it; this is the picture. */
import { h } from '../core/dom.util.ts';
import { t } from '../i18n/shell.text.ts';
import { joinFacts } from '../utils/text.util.ts';
import { isBanner, timeOf } from './calendar.util.ts';
import type { ICalendarEntry } from './interfaces/calendar-entry.interface.ts';
import type { ICalendarRange } from './interfaces/calendar-range.interface.ts';
import type { IDrawState } from './interfaces/draw-state.interface.ts';
import type { IEntryLook } from './interfaces/entry-look.interface.ts';

export const hoursOf = (range: ICalendarRange): string =>
    isBanner(range) ? t('all day') : `${timeOf(range.start)}–${timeOf(range.end)}`;

export const wordsOf = (entry: ICalendarEntry): string =>
    joinFacts(
        [entry.title, entry.detail].filter(
            (word): word is string => word !== undefined && word !== '',
        ),
    );

export function entryElement(
    entry: ICalendarEntry,
    state: IDrawState,
    { shape, isShort = false, isPreview = false, clear = 1 }: IEntryLook,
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
        isShort ? 'calendar__entry--short' : '',
        extra,
    ];
    const name = h('span', { class: 'calendar__name' }, entry.title);
    // On the hours the place says when it starts, so what it is comes first, then until when.
    const words = h(
        'div',
        { class: 'calendar__words' },
        name,
        h('span', { class: 'calendar__time' }, isShort ? timeOf(entry.start) : hoursOf(entry)),
        entry.detail === undefined ? null : h('small', {}, entry.detail),
    );
    words.style.height = `${clear * 100}%`;
    const parts = {
        bar: [name],
        dot: [h('span', { class: 'calendar__time' }, timeOf(entry.start)), name],
        block: [words],
    }[shape];
    const el = h(
        'div',
        {
            class: classes.filter(Boolean).join(' '),
            'aria-hidden': 'true',
            title: joinFacts([hoursOf(entry), wordsOf(entry)]),
            onmousedown: (event) => state.onPress(event, entry, 'move'),
        },
        parts,
        shape === 'block' && entry.canResize === true
            ? h('span', {
                  class: 'calendar__handle',
                  onmousedown: (event) => state.onPress(event, entry, 'resize'),
              })
            : null,
    );
    return el;
}
