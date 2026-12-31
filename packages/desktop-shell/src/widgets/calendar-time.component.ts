/** Days side by side on their hours, whole days in a row above them. */
import { h } from '../core/dom.util.ts';
import { t } from '../i18n/shell.text.ts';
import { DAY_MINUTES, SLOT_MINUTES } from '../utils/constants/time.constants.ts';
import { formatDateLong, formatWeekday, todayIso } from '../utils/date.util.ts';
import { entryElement, wordsOf } from './calendar-entry.component.ts';
import {
    addMinutes,
    atOf,
    columnsOf,
    isBanner,
    lanesOf,
    minutesNow,
    timeOf,
    touches,
} from './calendar.util.ts';
import { DAY_SLOTS } from './constants/calendar.constants.ts';
import type { ICalendarEntry } from './interfaces/calendar-entry.interface.ts';
import type { ICellSpot } from './interfaces/cell-spot.interface.ts';
import type { IColumnPlace } from './interfaces/column-place.interface.ts';
import type { IDrawState } from './interfaces/draw-state.interface.ts';
import type { IDrawing } from './interfaces/drawing.interface.ts';

const percent = (minutes: number): string => `${(minutes / DAY_MINUTES) * 100}%`;

function headerOf(state: IDrawState): HTMLElement {
    return h(
        'div',
        { class: 'calendar__days', role: 'row' },
        // An empty corner heads nothing, so it is a cell and not a header.
        h('div', { class: 'calendar__gutter', role: 'gridcell' }),
        state.days.map((day) =>
            h(
                'div',
                {
                    role: 'columnheader',
                    class: `calendar__day${day === todayIso() ? ' calendar__day--today' : ''}`,
                    title: formatDateLong(day),
                    onmousedown: (event) => {
                        event.preventDefault();
                        // The grid must not then find a slot of the day view under the pointer.
                        event.stopPropagation();
                        state.onDayView(day);
                    },
                },
                h('small', {}, formatWeekday(day)),
                h('strong', {}, String(Number(day.slice(8)))),
            ),
        ),
    );
}

function cellOf(state: IDrawState, { day, minutes, id }: ICellSpot): HTMLElement {
    const isAllDay = minutes === null;
    const at = atOf(day, minutes ?? 0);
    const end = addMinutes(at, isAllDay ? DAY_MINUTES : SLOT_MINUTES);
    const own = state.entries.filter((entry) =>
        isAllDay
            ? isBanner(entry) && touches(entry, day)
            : !isBanner(entry) && entry.start < end && at < entry.end,
    );
    const isSelected =
        state.selection !== null &&
        state.selection.isAllDay === isAllDay &&
        state.selection.start < end &&
        at < state.selection.end;
    const isCursor =
        day === state.day &&
        (isAllDay ? state.isInAllDay : !state.isInAllDay && minutes === state.minutes);
    const hour = isAllDay ? t('all day') : timeOf(at);
    const words = own.map(wordsOf).join(', ');
    const classes = [
        'calendar__cell',
        isAllDay ? 'calendar__cell--whole' : 'calendar__cell--slot',
        day === todayIso() ? 'calendar__cell--today' : '',
        isSelected ? 'calendar__cell--selected' : '',
        isCursor ? 'calendar__cell--cursor' : '',
    ];
    return h('div', {
        id,
        class: classes.filter(Boolean).join(' '),
        role: 'gridcell',
        'aria-selected': String(isSelected || isCursor),
        'aria-label': `${formatDateLong(day)} ${hour}${words === '' ? '' : `, ${words}`}`,
        dataset: { at, allDay: String(isAllDay) },
    });
}

function wholeRowOf(state: IDrawState): HTMLElement {
    const [first = ''] = state.days;
    const banners = state.entries.filter(isBanner);
    const put = (entries: ICalendarEntry[], isPreview: boolean): HTMLElement[] =>
        lanesOf(entries, first, state.days.length).map((place) => {
            const el = entryElement(place.item, state, { shape: 'bar', isPreview });
            el.style.gridColumn = `${place.column + 1} / span ${place.length}`;
            el.style.gridRow = String(isPreview ? 1 : place.lane + 1);
            return el;
        });
    const preview = state.preview !== null && isBanner(state.preview) ? [state.preview] : [];
    const count = state.days.length;
    const cells = state.days.map((day, column) => {
        const cell = cellOf(state, { day, minutes: null, id: `${state.id}-all-${column}` });
        cell.style.gridColumn = String(column + 1);
        return cell;
    });
    const lanes = h(
        'div',
        { class: 'calendar__lanes', 'aria-hidden': 'true' },
        put(banners, false),
        put(preview, true),
    );
    lanes.style.gridColumn = `1 / span ${count}`;
    lanes.style.gridTemplateColumns = `repeat(${count}, minmax(0, 1fr))`;
    return h(
        'div',
        { class: 'calendar__whole', role: 'row', tabindex: -1 },
        h('div', { class: 'calendar__gutter', role: 'rowheader' }, t('all day')),
        h('div', { class: 'calendar__whole-days' }, cells, lanes),
    );
}

function blockOf(
    state: IDrawState,
    place: IColumnPlace<ICalendarEntry>,
    isPreview: boolean,
): HTMLElement {
    const isShort = place.bottom - place.top <= SLOT_MINUTES;
    const el = entryElement(place.item, state, {
        shape: 'block',
        isShort,
        isPreview,
        clear: place.clear / (place.bottom - place.top),
    });
    el.style.top = percent(place.top);
    el.style.height = percent(place.bottom - place.top);
    el.style.left = percent((place.column / place.columns) * DAY_MINUTES);
    el.style.width = percent((place.span / place.columns) * DAY_MINUTES);
    return el;
}

/** The cells of one half hour, across the days: a row, though the entries lie in columns. */
function slotOf(state: IDrawState, slot: number): HTMLElement {
    return h(
        'div',
        { class: 'calendar__slot', role: 'row' },
        state.days.map((day, column) => {
            const cell = cellOf(state, {
                day,
                minutes: slot * SLOT_MINUTES,
                id: `${state.id}-${slot}-${column}`,
            });
            cell.style.gridRow = String(slot + 1);
            cell.style.gridColumn = String(column + 2); // after the hours
            return cell;
        }),
    );
}

/** Puts the line of the present where the clock is. */
export function placeNow(line: HTMLElement): void {
    line.style.top = percent(minutesNow());
}

function nowLine(): HTMLElement {
    const line = h('div', { class: 'calendar__now' });
    placeNow(line);
    return line;
}

/** The entries of a day, drawn over its cells. */
function columnOf(state: IDrawState, day: string, column: number): HTMLElement {
    const preview = state.preview === null ? [] : columnsOf([state.preview], day);
    const el = h(
        'div',
        { class: 'calendar__column', 'aria-hidden': 'true' },
        columnsOf(state.entries, day).map((place) => blockOf(state, place, false)),
        preview.map((place) => blockOf(state, place, true)),
        day === todayIso() ? nowLine() : null,
    );
    el.style.gridColumn = String(column + 2);
    return el;
}

export function drawTime(state: IDrawState): IDrawing {
    const column = state.days.indexOf(state.day);
    const activeId = state.isInAllDay
        ? `${state.id}-all-${column}`
        : `${state.id}-${state.minutes / SLOT_MINUTES}-${column}`;
    const hours = h(
        'div',
        { class: 'calendar__hours', role: 'rowgroup', tabindex: -1 },
        Array.from({ length: DAY_SLOTS }, (_, slot) => slotOf(state, slot)),
        h(
            'div',
            { class: 'calendar__gutter', 'aria-hidden': 'true' },
            Array.from({ length: 24 }, (_, hour) =>
                h('span', {}, `${String(hour).padStart(2, '0')}:00`),
            ),
        ),
        state.days.map((day, index) => columnOf(state, day, index)),
    );
    return { nodes: [headerOf(state), wholeRowOf(state), hours], activeId };
}
