/**
 * Rows against days, such as rooms against nights. One cursor cell moves with the arrows, Shift
 * with left and right selects days, Enter opens what is there. A bar is moved or lengthened with
 * the arrows after adjust(). Paging the days and going to today belong to the page's keymap.
 */
import { h, uid } from '../core/dom.util.ts';
import { locale } from '../i18n/i18n.util.ts';
import { t } from '../i18n/shell.text.ts';
import { addDays, formatDateLong, todayIso } from '../utils/date.util.ts';
import { openAdjustBar } from '../windows/view/adjust-bar.view.ts';
import {
    changed,
    covers,
    overlaps,
    placementOf,
    selectionOf,
    startShowing,
    type Change,
    type Direction,
    type TimelineSpan,
} from './timeline.util.ts';

export interface TimelineRow {
    id: string;
    title: string;
    detail?: string;
    /** Shown as closed, such as a room under repair. */
    isBlocked?: boolean;
}

export interface TimelineBar extends TimelineSpan {
    id: string;
    label: string;
    tone: 'accent' | 'primary' | 'muted' | 'warning';
    canMove?: boolean;
    canResize?: boolean;
}

interface TimelineOptions {
    label: string;
    /** How many days are on screen. */
    days?: number;
    /** A length in the words of the application, such as nights for rooms. */
    lengthOf?: (days: number) => string;
    /** Enter or a double click: the days picked, and the bar under the cursor. */
    onOpen: (span: TimelineSpan, bar: TimelineBar | null) => void;
    /** A bar was moved or lengthened. Refuse by showing the old rows again. */
    onChange?: (bar: TimelineBar, next: TimelineSpan) => void;
}

export interface Timeline {
    el: HTMLElement;
    show: (rows: TimelineRow[], bars: TimelineBar[]) => void;
    focus: () => void;
    /** The cursor's day, or the days selected with it. Null without rows. */
    readonly selection: TimelineSpan | null;
    /** The bar under the cursor. */
    readonly bar: TimelineBar | null;
    goTo: (day: string) => void;
    /** A week back or forward. */
    turn: (weeks: number) => void;
    /** Takes the arrows for the bar under the cursor; false when it may not change. */
    adjust: (kind: Change['kind']) => boolean;
}

const WEEK = 7;
const ARROWS: Record<string, Direction> = {
    ArrowLeft: 'left',
    ArrowRight: 'right',
    ArrowUp: 'up',
    ArrowDown: 'down',
};

const weekdayOf = (day: string): string =>
    new Date(`${day}T00:00:00Z`).toLocaleDateString(locale === 'th' ? 'th-TH' : 'en-GB', {
        weekday: 'short',
        timeZone: 'UTC',
    });

const isWeekend = (day: string): boolean =>
    [0, 6].includes(new Date(`${day}T00:00:00Z`).getUTCDay());

const countOf = (days: number): string =>
    days === 1 ? t('1 day') : t('{count} days', { count: days });

export function createTimeline({
    label,
    days = 14,
    lengthOf = countOf,
    onOpen,
    onChange,
}: TimelineOptions): Timeline {
    const id = uid('timeline');
    const grid = h('div', {
        class: 'timeline__grid',
        role: 'grid',
        tabindex: 0,
        'aria-label': label,
    });
    const status = h('p', { class: 'timeline__status', 'aria-live': 'polite' });
    const el = h('div', { class: 'timeline' }, grid, status);

    let rows: TimelineRow[] = [];
    let bars: TimelineBar[] = [];
    // A day before today stays in sight: that is who is leaving.
    let start = addDays(todayIso(), -1);
    let rowId = '';
    let day = todayIso();
    let anchor: string | null = null;
    /** A bar on its way somewhere else. */
    let moving: { bar: TimelineBar; to: TimelineSpan } | null = null;
    let isPressed = false;
    /** The bar just changed: the cursor goes where the page puts it, also when refused. */
    let follow = '';

    const barAt = (row: string, on: string): TimelineBar | null =>
        bars.find((bar) => covers(bar, row, on)) ?? null;
    const selection = (): TimelineSpan | null =>
        rowId === '' ? null : selectionOf(rowId, anchor ?? day, day);
    const clashes = (bar: TimelineBar, to: TimelineSpan): boolean =>
        bars.some((other) => other.id !== bar.id && overlaps(other, to));
    const cellId = (row: number, column: number): string => `${id}-${row}-${column}`;

    function describe(): string {
        const span = moving?.to ?? selection();
        const row = rows.find((r) => r.id === span?.rowId);
        if (span === null || row === undefined) return '';
        const bar = moving?.bar ?? barAt(rowId, day);
        const dates = bar !== null && anchor === null ? (moving?.to ?? bar) : span;
        const length = (Date.parse(dates.to) - Date.parse(dates.from)) / (24 * 60 * 60 * 1000);
        let what = bar?.label ?? (row.isBlocked === true ? t('closed') : t('free'));
        if (moving !== null && clashes(moving.bar, moving.to))
            what += ` · ${t('overlaps another')}`;
        const range = `${formatDateLong(dates.from)} → ${formatDateLong(dates.to)}`;
        return `${row.title} · ${range} · ${lengthOf(length)} · ${what}`;
    }

    function header(): HTMLElement {
        const today = todayIso();
        return h(
            'div',
            { class: 'timeline__row timeline__row--head', role: 'row' },
            h('div', { class: 'timeline__title', role: 'columnheader' }),
            ...Array.from({ length: days }, (_, column) => {
                const date = addDays(start, column);
                const classes = [
                    'timeline__day',
                    date === today ? 'timeline__day--today' : '',
                    isWeekend(date) ? 'timeline__day--weekend' : '',
                ];
                return h(
                    'div',
                    {
                        class: classes.filter(Boolean).join(' '),
                        role: 'columnheader',
                        title: formatDateLong(date),
                    },
                    h('small', {}, weekdayOf(date)),
                    h('strong', {}, String(Number(date.slice(8)))),
                );
            }),
        );
    }

    function barElement(bar: TimelineBar, at: TimelineSpan, extra: string): HTMLElement | null {
        const place = placementOf(at, start, days);
        if (place === null) return null;
        const el = h(
            'div',
            {
                class: [
                    'timeline__bar',
                    `timeline__bar--${bar.tone}`,
                    place.startsBefore ? 'timeline__bar--from-before' : '',
                    place.endsAfter ? 'timeline__bar--goes-on' : '',
                    extra,
                ]
                    .filter(Boolean)
                    .join(' '),
                // The cells beneath say it; this is only the picture.
                'aria-hidden': 'true',
            },
            bar.label,
        );
        el.style.gridColumn = `${place.column + 1} / span ${place.length}`;
        return el;
    }

    function rowElement(row: TimelineRow, index: number): HTMLElement {
        const picked = selection();
        const cells = Array.from({ length: days }, (_, column) => {
            const date = addDays(start, column);
            const bar = barAt(row.id, date);
            const isCursor = row.id === rowId && date === day;
            const isSelected = picked !== null && anchor !== null && covers(picked, row.id, date);
            const what = bar?.label ?? (row.isBlocked === true ? t('closed') : t('free'));
            const cell = h('div', {
                class: [
                    'timeline__cell',
                    isWeekend(date) ? 'timeline__cell--weekend' : '',
                    date === todayIso() ? 'timeline__cell--today' : '',
                    isSelected ? 'timeline__cell--selected' : '',
                    isCursor ? 'timeline__cell--cursor' : '',
                ]
                    .filter(Boolean)
                    .join(' '),
                id: cellId(index, column),
                role: 'gridcell',
                'aria-selected': String(isSelected || isCursor),
                'aria-label': `${row.title}, ${formatDateLong(date)}, ${what}`,
                onmousedown: (event) => {
                    if (event.button !== 0) return;
                    event.preventDefault();
                    grid.focus();
                    isPressed = true;
                    anchor = null;
                    rowId = row.id;
                    day = date;
                    render();
                },
                onmouseenter: () => {
                    // Dragging along a row selects, as Shift with the arrows does.
                    if (!isPressed || row.id !== rowId || date === day) return;
                    anchor ??= day;
                    day = date;
                    render();
                },
                // Not ondblclick: drawing again after the first click replaces the cell.
                onmouseup: (event) => {
                    if (event.button !== 0 || event.detail !== 2) return;
                    isPressed = false;
                    open();
                },
            });
            cell.style.gridColumn = String(column + 1);
            return cell;
        });
        const own = bars
            .filter((bar) => bar.rowId === row.id)
            .map((bar) =>
                barElement(bar, bar, moving?.bar.id === bar.id ? 'timeline__bar--leaving' : ''),
            );
        const arriving =
            moving !== null && moving.to.rowId === row.id
                ? barElement(
                      moving.bar,
                      moving.to,
                      clashes(moving.bar, moving.to)
                          ? 'timeline__bar--clash'
                          : 'timeline__bar--moving',
                  )
                : null;
        return h(
            'div',
            {
                class: `timeline__row${row.isBlocked === true ? ' timeline__row--blocked' : ''}`,
                role: 'row',
            },
            h(
                'div',
                { class: 'timeline__title', role: 'rowheader' },
                h('strong', {}, row.title),
                row.detail === undefined ? null : h('small', {}, row.detail),
            ),
            h('div', { class: 'timeline__cells' }, ...cells, ...own, arriving),
        );
    }

    function render(): void {
        grid.replaceChildren(
            header(),
            ...(rows.length > 0
                ? rows.map(rowElement)
                : [h('p', { class: 'timeline__empty' }, t('Nothing to show'))]),
        );
        const row = rows.findIndex((r) => r.id === rowId);
        const column = Array.from({ length: days }, (_, i) => addDays(start, i)).indexOf(day);
        const active = grid.querySelector(`#${cellId(row, column)}`);
        if (active === null) grid.removeAttribute('aria-activedescendant');
        else {
            grid.setAttribute('aria-activedescendant', active.id);
            active.scrollIntoView({ block: 'nearest', inline: 'nearest' });
        }
        status.textContent = describe();
    }

    function open(): void {
        const span = selection();
        if (span !== null) onOpen(span, barAt(rowId, day));
    }

    function goTo(date: string): void {
        day = date;
        anchor = null;
        // The day before stays in sight, as when the calendar was opened.
        start = addDays(date, -1);
        render();
    }

    function move(direction: Direction, isSelecting: boolean): void {
        if (direction === 'up' || direction === 'down') {
            const index = rows.findIndex((r) => r.id === rowId) + (direction === 'up' ? -1 : 1);
            const next = rows[index];
            if (next === undefined) return;
            rowId = next.id;
            anchor = null;
        } else {
            anchor = isSelecting ? (anchor ?? day) : null;
            day = addDays(day, direction === 'left' ? -1 : 1);
            start = startShowing(day, start, days);
        }
        render();
    }

    function adjust(kind: Change['kind']): boolean {
        const bar = barAt(rowId, day);
        const may = kind === 'move' ? bar?.canMove : bar?.canResize;
        if (bar === null || may !== true) return false;
        const from: TimelineSpan = { rowId: bar.rowId, from: bar.from, to: bar.to };
        moving = { bar, to: from };
        anchor = null;
        render();
        openAdjustBar(
            `${kind === 'move' ? t('Move') : t('Change the end')}: ${bar.label}`,
            {
                step(by, isShift): void {
                    if (moving === null) return;
                    const horizontal = by.x < 0 ? 'left' : 'right';
                    const vertical = by.y < 0 ? 'up' : 'down';
                    const direction: Direction = by.x === 0 ? vertical : horizontal;
                    const change = { direction, kind, step: isShift ? WEEK : 1 };
                    const next = changed(
                        moving.to,
                        change,
                        rows.map((r) => r.id),
                    );
                    moving = { bar, to: next };
                    // The cursor rides along, so the screen follows the bar.
                    rowId = next.rowId;
                    day = kind === 'move' ? next.from : addDays(next.to, -1);
                    start = startShowing(day, start, days);
                    render();
                },
                done(isKept): void {
                    const to = moving?.to ?? from;
                    moving = null;
                    const isSame =
                        to.rowId === from.rowId && to.from === from.from && to.to === from.to;
                    if (!isKept || isSame) {
                        rowId = from.rowId;
                        day = from.from;
                        start = startShowing(day, start, days);
                    }
                    render();
                    if (isKept && !isSame) {
                        follow = bar.id;
                        onChange?.(bar, to);
                    }
                },
            },
            // A click elsewhere must not book anything.
            {
                hint: t('Arrows move · Shift for a week · Enter keeps · Esc cancels'),
                keepsOnBlur: false,
            },
        );
        return true;
    }

    grid.addEventListener('keydown', (event) => {
        if (event.ctrlKey || event.metaKey || event.altKey) return;
        const direction = ARROWS[event.key];
        if (direction !== undefined) move(direction, event.shiftKey);
        else if (event.key === 'Enter') open();
        // Only a selection is undone here; otherwise the key is the page's.
        else if (event.key === 'Escape' && anchor !== null) {
            anchor = null;
            render();
        } else return;
        event.preventDefault();
    });
    // Released anywhere, the drag is over.
    el.addEventListener('mouseleave', () => {
        isPressed = false;
    });
    el.addEventListener('mouseup', () => {
        isPressed = false;
    });

    render();
    return {
        el,
        show(nextRows, nextBars): void {
            rows = nextRows;
            bars = nextBars;
            const followed = bars.find((bar) => bar.id === follow);
            follow = '';
            if (followed !== undefined && !covers(followed, rowId, day)) {
                rowId = followed.rowId;
                day = followed.from;
                start = startShowing(day, start, days);
            }
            if (!rows.some((row) => row.id === rowId)) rowId = rows[0]?.id ?? '';
            render();
        },
        focus: () => grid.focus(),
        get selection(): TimelineSpan | null {
            return selection();
        },
        get bar(): TimelineBar | null {
            return barAt(rowId, day);
        },
        goTo,
        turn(weeks): void {
            start = addDays(start, weeks * WEEK);
            day = addDays(day, weeks * WEEK);
            anchor = null;
            render();
        },
        adjust,
    };
}
