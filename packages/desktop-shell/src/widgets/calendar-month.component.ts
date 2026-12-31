/** A month as whole weeks, entries stacked over the days they are on. */
import { h } from '../core/dom.util.ts';
import { t } from '../i18n/shell.text.ts';
import { formatDateLong, formatWeekday, todayIso } from '../utils/date.util.ts';
import { entryElement, wordsOf } from './calendar-entry.component.ts';
import { atOf, isBanner, lanesOf, monthOf, touches } from './calendar.util.ts';
import { MONTH_LANES } from './constants/calendar.constants.ts';
import type { ICalendarEntry } from './interfaces/calendar-entry.interface.ts';
import type { IDrawState } from './interfaces/draw-state.interface.ts';
import type { IDrawing } from './interfaces/drawing.interface.ts';
import type { ILanePlace } from './interfaces/lane-place.interface.ts';

function cellOf(state: IDrawState, day: string, id: string): HTMLElement {
    const own = state.entries.filter((entry) => touches(entry, day));
    const isSelected = state.selection !== null && touches(state.selection, day);
    const words = own.map(wordsOf).join(', ');
    const classes = [
        'calendar__cell',
        monthOf(day) === monthOf(state.month) ? '' : 'calendar__cell--outside',
        day === todayIso() ? 'calendar__cell--today' : '',
        isSelected ? 'calendar__cell--selected' : '',
        day === state.day ? 'calendar__cell--cursor' : '',
    ];
    return h(
        'div',
        {
            id,
            class: classes.filter(Boolean).join(' '),
            role: 'gridcell',
            'aria-selected': String(isSelected || day === state.day),
            'aria-label': `${formatDateLong(day)}${words === '' ? '' : `, ${words}`}`,
            dataset: { at: atOf(day), allDay: 'true' },
        },
        h('span', { class: 'calendar__date' }, String(Number(day.slice(8)))),
    );
}

function placed(
    state: IDrawState,
    place: ILanePlace<ICalendarEntry>,
    isPreview: boolean,
): HTMLElement {
    const el = entryElement(
        place.item,
        state,
        { shape: isBanner(place.item) ? 'bar' : 'dot', isPreview },
        [
            place.startsBefore ? 'calendar__entry--from-before' : '',
            place.endsAfter ? 'calendar__entry--goes-on' : '',
        ]
            .filter(Boolean)
            .join(' '),
    );
    el.style.gridColumn = `${place.column + 1} / span ${place.length}`;
    el.style.gridRow = String(place.lane + 1);
    return el;
}

function lanesElement(state: IDrawState, week: string[]): HTMLElement {
    const [first = ''] = week;
    const places = lanesOf(state.entries, first, week.length);
    // The one picked with Tab must be seen, so its week opens up.
    const isHidden = places.some(
        (place) => place.item.id === state.pickedId && place.lane >= MONTH_LANES,
    );
    const limit = isHidden ? Number.POSITIVE_INFINITY : MONTH_LANES;
    const more = week.map((day, column) => {
        const count = places.filter(
            (place) =>
                place.lane >= limit &&
                place.column <= column &&
                column < place.column + place.length,
        ).length;
        if (count === 0) return null;
        const button = h(
            'button',
            {
                type: 'button',
                class: 'calendar__more',
                tabindex: -1,
                onmousedown: (event) => {
                    event.preventDefault();
                    event.stopPropagation();
                },
                onclick: (event) => state.onDayList(day, { x: event.clientX, y: event.clientY }),
            },
            t('+{count} more', { count }),
        );
        button.style.gridColumn = String(column + 1);
        button.style.gridRow = String(MONTH_LANES + 1);
        return button;
    });
    const preview =
        state.preview === null
            ? []
            : lanesOf([state.preview], first, week.length).map((place) =>
                  placed(state, { ...place, lane: 0 }, true),
              );
    return h(
        'div',
        // The cells beneath say all of it, those behind "+n more" too: this is the picture.
        { class: 'calendar__lanes', 'aria-hidden': 'true' },
        ...places.filter((place) => place.lane < limit).map((place) => placed(state, place, false)),
        ...more,
        ...preview,
    );
}

export function drawMonth(state: IDrawState): IDrawing {
    let activeId: string | null = null;
    const head = h(
        'div',
        { class: 'calendar__weekdays', role: 'row' },
        (state.weeks[0] ?? []).map((day) => h('div', { role: 'columnheader' }, formatWeekday(day))),
    );
    const weeks = state.weeks.map((week, row) =>
        h(
            'div',
            { class: 'calendar__week', role: 'row' },
            ...week.map((day, column) => {
                const id = `${state.id}-${row}-${column}`;
                if (day === state.day) activeId = id;
                const cell = cellOf(state, day, id);
                // Placed by hand: the entries lie over the same row and would push it aside.
                cell.style.gridColumn = String(column + 1);
                return cell;
            }),
            lanesElement(state, week),
        ),
    );
    return {
        nodes: [
            head,
            h('div', { class: 'calendar__weeks', role: 'rowgroup', tabindex: -1 }, weeks),
        ],
        activeId,
    };
}
