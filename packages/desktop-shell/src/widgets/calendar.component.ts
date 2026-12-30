/**
 * A calendar of months, weeks, days or a list. One cursor moves with the arrows, Shift selects,
 * Tab goes through the entries of the day, Enter opens one or starts a new one. An entry is moved
 * or lengthened with the arrows after adjust(), or dragged. Changing the view, paging and going to
 * today belong to the page's keymap.
 */
import { h, uid } from '../core/dom.util.ts';
import { t } from '../i18n/shell.text.ts';
import {
    addDays,
    formatDateLong,
    formatMonth,
    formatWeekday,
    todayIso,
} from '../utils/date.util.ts';
import { openAdjustBar } from '../windows/view/adjust-bar.view.ts';
import { agendaRows, drawAgenda } from './calendar-agenda.component.ts';
import type { DrawState, PressKind } from './calendar-draw.type.ts';
import { hoursOf, wordsOf } from './calendar-entry.component.ts';
import { drawMonth } from './calendar-month.component.ts';
import { drawTime } from './calendar-time.component.ts';
import type {
    CalendarEntry,
    CalendarRange,
    CalendarSource,
    CalendarViewName,
} from './calendar.type.ts';
import {
    addMinutes,
    addMonths,
    atOf,
    DAY_MINUTES,
    dayOf,
    daysOf,
    inOrder,
    isBanner,
    lengthened,
    minutesBetween,
    minutesOf,
    monthWeeks,
    rangeOf,
    shifted,
    SLOT_MINUTES,
    touches,
    weekStart,
} from './calendar.util.ts';
import type { Direction } from './timeline.util.ts';

/** How far the list looks ahead. */
const AGENDA_DAYS = 30;
const WEEK = 7;
/** Where the cursor starts on the hours, and where they are scrolled to. */
const MORNING = 9 * 60;
const FIRST_SHOWN = 7 * 60;
/** How many entries the status line names. */
const NAMED = 3;
/** How long a new entry is when only one slot is picked. */
const NEW_MINUTES = 60;

const ARROWS: Record<string, Direction> = {
    ArrowLeft: 'left',
    ArrowRight: 'right',
    ArrowUp: 'up',
    ArrowDown: 'down',
};

export interface CalendarOptions {
    label: string;
    view?: CalendarViewName;
    /** Enter or a click on an entry. */
    onOpen: (entry: CalendarEntry) => void;
    /** Enter, a double click or a drag over free time. */
    onCreate: (range: CalendarRange) => void;
    /** An entry was moved or lengthened. Refuse by showing the old entries again. */
    onChange?: (entry: CalendarEntry, to: CalendarRange) => void;
    /** The view or the cursor's day changed. */
    onDay?: () => void;
}

export interface Calendar {
    el: HTMLElement;
    /** Draws from `source`, which is asked for the days on screen each time. */
    show: (source: CalendarSource) => void;
    focus: () => void;
    readonly view: CalendarViewName;
    setView: (view: CalendarViewName) => void;
    /** The cursor's day. */
    readonly day: string;
    goTo: (day: string) => void;
    /** A month, a week or a day back or forward, as the view has it. */
    turn: (step: number) => void;
    /** The words for what is on screen, such as the month. */
    readonly title: string;
    /** The entry the keys act on: picked with Tab, or the only one under the cursor. */
    readonly entry: CalendarEntry | null;
    /** What a new entry would take: the selection, or the cursor. */
    readonly selection: CalendarRange;
    /** Picks an entry of the cursor's day, as Tab would, such as one that was searched for. */
    pick: (id: string) => void;
    /** Takes the arrows for that entry; false when it may not change. */
    adjust: (kind: 'move' | 'resize') => boolean;
}

interface Press {
    kind: PressKind | 'select';
    entry: CalendarEntry | null;
    /** The moment under the pointer when it went down. */
    at: string;
    isAllDay: boolean;
    hasMoved: boolean;
}

interface Spot {
    at: string;
    isAllDay: boolean;
}

/** The cell beneath the pointer, however many entries lie over it. */
function spotAt({ clientX, clientY }: MouseEvent): Spot | null {
    for (const element of document.elementsFromPoint(clientX, clientY)) {
        const at = element instanceof HTMLElement ? element.dataset['at'] : undefined;
        if (element instanceof HTMLElement && at !== undefined) {
            return { at, isAllDay: element.dataset['allDay'] === 'true' };
        }
    }
    return null;
}

const isSameTime = (a: CalendarRange, b: CalendarRange): boolean =>
    a.start === b.start && a.end === b.end;

export function createCalendar({
    label,
    view: firstView = 'month',
    onOpen,
    onCreate,
    onChange,
    onDay,
}: CalendarOptions): Calendar {
    const id = uid('calendar');
    const grid = h('div', { role: 'grid', tabindex: 0, 'aria-label': label });
    const status = h('p', { class: 'calendar__status', 'aria-live': 'polite' });
    const el = h('div', { class: 'calendar' }, grid, status);

    let source: CalendarSource = () => [];
    let view = firstView;
    let day = todayIso();
    let month = day;
    let minutes = MORNING;
    let isInAllDay = false;
    let anchor: string | null = null;
    let pickedId: string | null = null;
    /** The first day of the list, which stays while the cursor goes down it. */
    let listStart = day;
    /** How far the hours are scrolled, kept while they are drawn again. */
    let scrolled: number | null = null;
    let moving: { entry: CalendarEntry; to: CalendarRange } | null = null;
    let press: Press | null = null;
    let reported = '';

    const isTimed = (): boolean => view === 'week' || view === 'day';

    function days(): string[] {
        if (view === 'month') return monthWeeks(month).flat();
        if (view === 'day') return [day];
        const [first, count] = view === 'week' ? [weekStart(day), WEEK] : [listStart, AGENDA_DAYS];
        return Array.from({ length: count }, (_, i) => addDays(first, i));
    }

    function entries(): CalendarEntry[] {
        const shown = days();
        const [first = day] = shown;
        return source(first, addDays(shown.at(-1) ?? first, 1));
    }

    const onDayOf = (on: string): CalendarEntry[] =>
        inOrder(entries().filter((entry) => touches(entry, on)));

    const picked = (): CalendarEntry | null =>
        onDayOf(day).find((entry) => entry.id === pickedId) ?? null;

    /** The entries on the very cell of the cursor. */
    function atCursor(): CalendarEntry[] {
        if (view === 'agenda') return [];
        const own = onDayOf(day);
        if (!isTimed()) return own;
        if (isInAllDay) return own.filter(isBanner);
        const at = atOf(day, minutes);
        const end = addMinutes(at, SLOT_MINUTES);
        return own.filter((entry) => !isBanner(entry) && entry.start < end && at < entry.end);
    }

    function under(): CalendarEntry | null {
        const own = atCursor();
        // On the hours the earliest is what one sees; a month day with several needs Tab.
        return picked() ?? (isTimed() || own.length === 1 ? (own[0] ?? null) : null);
    }

    const isWholeCursor = (): boolean => view === 'month' || view === 'agenda' || isInAllDay;

    const cursorAt = (): string => atOf(day, isWholeCursor() ? 0 : minutes);

    /** What Shift or a drag has selected, or null when only the cursor stands somewhere. */
    const dragged = (): CalendarRange | null =>
        anchor === null ? null : rangeOf(anchor, cursorAt(), isWholeCursor());

    function selection(): CalendarRange {
        const own = dragged();
        if (own !== null) return own;
        const start = cursorAt();
        const isAllDay = isWholeCursor();
        return { start, end: addMinutes(start, isAllDay ? DAY_MINUTES : NEW_MINUTES), isAllDay };
    }

    function title(): string {
        if (view === 'month') return formatMonth(month);
        if (view === 'day') return `${formatWeekday(day, 'long')} ${formatDateLong(day)}`;
        const shown = days();
        const [first = day] = shown;
        return `${formatDateLong(first)} – ${formatDateLong(shown.at(-1) ?? first)}`;
    }

    function describe(): string {
        if (moving !== null) {
            const { entry, to } = moving;
            const { first, last } = daysOf(to);
            const range =
                first === last
                    ? formatDateLong(first)
                    : `${formatDateLong(first)} → ${formatDateLong(last)}`;
            return `${range} · ${hoursOf({ ...entry, ...to })} · ${wordsOf(entry)}`;
        }
        const chosen = picked();
        if (chosen !== null) {
            return `${formatDateLong(day)} · ${hoursOf(chosen)} · ${wordsOf(chosen)}`;
        }
        const span = selection();
        const { first, last } = daysOf(span);
        const dates =
            first === last
                ? formatDateLong(first)
                : `${formatDateLong(first)} → ${formatDateLong(last)}`;
        const hours = span.isAllDay ? '' : ` · ${hoursOf(span)}`;
        const own = view === 'month' ? onDayOf(day) : atCursor();
        if (own.length === 0) return `${dates}${hours}`;
        const count = own.length === 1 ? t('1 event') : t('{count} events', { count: own.length });
        const names = own.slice(0, NAMED).map(wordsOf).join(', ');
        const rest = own.length > NAMED ? ', …' : '';
        return `${dates}${hours} · ${count}: ${names}${rest} · ${t('Tab for the next event')}`;
    }

    function drawState(): DrawState {
        const shown = days();
        return {
            id,
            days: shown,
            weeks: view === 'month' ? monthWeeks(month) : [],
            month,
            day,
            minutes,
            isInAllDay,
            selection: dragged(),
            pickedId,
            entries: entries(),
            preview: moving === null ? null : { ...moving.entry, ...moving.to },
            onPress,
            onDayView: (on): void => {
                day = on;
                setView('day');
                grid.focus();
            },
        };
    }

    /** `isFollowing` brings the cursor into sight, which the mouse wheel must not undo. */
    function render(isFollowing: boolean = true): void {
        const hours = grid.querySelector<HTMLElement>('.calendar__hours');
        if (hours?.dataset['isPlaced'] === 'true') scrolled = hours.scrollTop;
        grid.className = `calendar__grid calendar__grid--${view}`;
        const state = drawState();
        const draw = { month: drawMonth, week: drawTime, day: drawTime, agenda: drawAgenda }[view];
        const { nodes, activeId } = draw(state);
        grid.replaceChildren(...nodes);

        const next = grid.querySelector<HTMLElement>('.calendar__hours');
        // A page not yet on screen has no height to scroll.
        if (next !== null && next.clientHeight > 0) {
            next.scrollTop = scrolled ?? (FIRST_SHOWN / DAY_MINUTES) * next.scrollHeight;
            next.dataset['isPlaced'] = 'true';
        }
        const active = activeId === null ? null : grid.querySelector(`#${activeId}`);
        if (active === null) grid.removeAttribute('aria-activedescendant');
        else {
            grid.setAttribute('aria-activedescendant', active.id);
            if (isFollowing) active.scrollIntoView({ block: 'nearest', inline: 'nearest' });
        }
        status.textContent = describe();

        const now = `${view} ${day} ${title()}`;
        if (now !== reported) {
            // Not for the first drawing: the caller has no calendar yet to ask anything of.
            const isFirst = reported === '';
            reported = now;
            if (!isFirst) onDay?.();
        }
    }

    /** The month on screen follows the cursor only when it leaves the weeks shown. */
    function setDay(on: string): void {
        day = on;
        if (!monthWeeks(month).flat().includes(on)) month = on;
    }

    /** In the list the cursor is a row, so it always stands on one when there is one. */
    function pickRow(step: number): void {
        const rows = agendaRows(days(), entries());
        const at = rows.findIndex((row) => row.day === day && row.entry.id === pickedId);
        const from = at < 0 ? rows.findIndex((row) => row.day >= day) : at + step;
        const row = rows[Math.min(rows.length - 1, Math.max(0, from))];
        pickedId = row?.entry.id ?? null;
        if (row !== undefined) day = row.day;
    }

    function goTo(on: string): void {
        day = on;
        month = on;
        listStart = on;
        anchor = null;
        pickedId = null;
        if (view === 'agenda') pickRow(0);
        render();
    }

    function setView(next: CalendarViewName): void {
        if (next === view) return;
        // The row picked in the list is where the other views then stand.
        const row = view === 'agenda' ? picked() : null;
        if (row !== null && !isBanner(row)) {
            minutes = minutesOf(row.start) - (minutesOf(row.start) % SLOT_MINUTES);
        }
        view = next;
        month = day;
        listStart = day;
        anchor = null;
        pickedId = null;
        isInAllDay = false;
        if (view === 'agenda') pickRow(0);
        render();
    }

    function turn(step: number): void {
        if (view === 'month') goTo(addMonths(day, step));
        else if (view === 'week') goTo(addDays(day, step * WEEK));
        else if (view === 'day') goTo(addDays(day, step));
        else goTo(addDays(listStart, step * AGENDA_DAYS));
    }

    function move(direction: Direction, isSelecting: boolean): void {
        pickedId = null;
        const sideways = direction === 'left' || direction === 'right';
        const sign = direction === 'left' || direction === 'up' ? -1 : 1;
        if (view === 'month') {
            anchor = isSelecting ? (anchor ?? atOf(day)) : null;
            setDay(addDays(day, sign * (sideways ? 1 : WEEK)));
        } else if (sideways) {
            // A stretch of hours stays within its day; whole days may be many.
            anchor = isSelecting && isInAllDay ? (anchor ?? atOf(day)) : null;
            setDay(addDays(day, sign));
        } else if (isInAllDay) {
            if (direction === 'down') {
                isInAllDay = false;
                minutes = 0;
                anchor = null;
            }
        } else if (direction === 'up' && minutes === 0) {
            if (!isSelecting) {
                isInAllDay = true;
                anchor = null;
            }
        } else {
            anchor = isSelecting ? (anchor ?? atOf(day, minutes)) : null;
            minutes = Math.min(DAY_MINUTES - SLOT_MINUTES, minutes + sign * SLOT_MINUTES);
        }
        render();
    }

    /** Picks an entry of the cursor's day, and brings the cursor to it on the hours. */
    function pickEntry(next: CalendarEntry | undefined): void {
        anchor = null;
        pickedId = next?.id ?? null;
        if (next !== undefined && isTimed()) {
            isInAllDay = isBanner(next);
            if (!isInAllDay) {
                const start = dayOf(next.start) === day ? minutesOf(next.start) : 0;
                minutes = start - (start % SLOT_MINUTES);
            }
        }
        render();
    }

    /** Tab through the entries of the day. False lets it leave the calendar. */
    function cycle(step: number): boolean {
        const own = onDayOf(day);
        const at = own.findIndex((entry) => entry.id === pickedId);
        const next = own[at < 0 && step < 0 ? own.length - 1 : at + step];
        pickEntry(next);
        return next !== undefined;
    }

    function enter(): void {
        const chosen = picked() ?? (isTimed() && anchor === null ? (atCursor()[0] ?? null) : null);
        if (chosen !== null) onOpen(chosen);
        else onCreate(selection());
    }

    /** Puts the cursor where a range begins, or ends. */
    function follow(range: CalendarRange, kind: 'move' | 'resize'): void {
        const at = kind === 'move' ? range.start : addMinutes(range.end, -SLOT_MINUTES);
        setDay(kind === 'move' ? daysOf(range).first : daysOf(range).last);
        if (isTimed()) {
            isInAllDay = isBanner(range);
            if (!isInAllDay) minutes = minutesOf(at) - (minutesOf(at) % SLOT_MINUTES);
        }
    }

    function stepped(
        { entry, to }: { entry: CalendarEntry; to: CalendarRange },
        direction: Direction,
        kind: 'move' | 'resize',
    ): CalendarRange {
        const sideways = direction === 'left' || direction === 'right';
        const sign = direction === 'left' || direction === 'up' ? -1 : 1;
        const onHours = isTimed() && !isBanner(entry);
        if (onHours && sideways && kind === 'resize') return to;
        let by = sign * DAY_MINUTES * (sideways ? 1 : WEEK);
        if (onHours && !sideways) by = sign * SLOT_MINUTES;
        return kind === 'move' ? shifted(to, by) : lengthened(to, by);
    }

    function adjust(kind: 'move' | 'resize'): boolean {
        const entry = under();
        const may = kind === 'move' ? entry?.canMove : entry?.canResize;
        if (entry === null || may !== true) return false;
        const from: CalendarRange = {
            start: entry.start,
            end: entry.end,
            isAllDay: entry.isAllDay,
        };
        const was = { day, minutes, isInAllDay };
        moving = { entry, to: from };
        anchor = null;
        pickedId = entry.id;
        render();
        openAdjustBar(
            `${kind === 'move' ? t('Move') : t('Change the end')}: ${entry.title}`,
            {
                step(by): void {
                    if (moving === null) return;
                    const vertical = by.y < 0 ? 'up' : 'down';
                    const horizontal = by.x < 0 ? 'left' : 'right';
                    const direction: Direction = by.x === 0 ? vertical : horizontal;
                    moving = { entry, to: stepped(moving, direction, kind) };
                    follow(moving.to, kind);
                    render();
                },
                done(isKept): void {
                    const to = moving?.to ?? from;
                    moving = null;
                    const isChanged = isKept && !isSameTime(from, to);
                    if (!isChanged) {
                        setDay(was.day);
                        minutes = was.minutes;
                        isInAllDay = was.isInAllDay;
                    }
                    render();
                    if (isChanged) onChange?.(entry, to);
                },
            },
            // A click elsewhere must not move anything.
            { hint: t('Arrows move · Enter keeps · Esc cancels'), keepsOnBlur: false },
        );
        return true;
    }

    function setCursor({ at, isAllDay }: Spot): void {
        setDay(dayOf(at));
        isInAllDay = isTimed() && isAllDay;
        if (!isAllDay) minutes = minutesOf(at);
    }

    function onPress(event: MouseEvent, entry: CalendarEntry, kind: PressKind): void {
        if (event.button !== 0) return;
        event.preventDefault();
        event.stopPropagation();
        grid.focus();
        const row = event.currentTarget instanceof HTMLElement ? event.currentTarget : null;
        const spot = spotAt(event) ?? { at: atOf(row?.dataset['day'] ?? day), isAllDay: true };
        // What was selected before has nothing to do with this entry.
        anchor = null;
        press = { kind, entry, at: spot.at, isAllDay: spot.isAllDay, hasMoved: false };
    }

    grid.addEventListener('mousedown', (event) => {
        const spot = event.button === 0 ? spotAt(event) : null;
        if (spot === null) return;
        event.preventDefault();
        grid.focus();
        anchor = null;
        pickedId = null;
        setCursor(spot);
        press = { kind: 'select', entry: null, ...spot, hasMoved: false };
        render(false);
    });

    grid.addEventListener('mousemove', (event) => {
        if (press === null) return;
        const spot = spotAt(event);
        // Whole days and hours do not turn into one another by dragging.
        if (spot === null || spot.isAllDay !== press.isAllDay) return;
        const { entry, kind, at } = press;
        if (kind === 'select') {
            if (spot.at === cursorAt()) return;
            if (!spot.isAllDay && dayOf(spot.at) !== day) return;
            anchor ??= cursorAt();
            setCursor(spot);
            press.hasMoved = true;
            render(false);
            return;
        }
        if (entry === null || (spot.at === at && !press.hasMoved)) return;
        // One that may not move was dragged, not clicked: it stays and is not opened.
        press.hasMoved = true;
        if ((kind === 'move' ? entry.canMove : entry.canResize) !== true) return;
        const by = minutesBetween(at, spot.at);
        const from: CalendarRange = {
            start: entry.start,
            end: entry.end,
            isAllDay: entry.isAllDay,
        };
        // The handle is dragged to the last slot that is part of it.
        const to =
            kind === 'move'
                ? shifted(from, by)
                : lengthened(from, minutesBetween(entry.end, addMinutes(spot.at, SLOT_MINUTES)));
        if (moving !== null && isSameTime(moving.to, to)) return;
        moving = { entry, to };
        render(false);
    });

    grid.addEventListener('mouseup', (event) => {
        const done = press;
        press = null;
        if (done === null) return;
        const { entry } = done;
        if (done.kind === 'select') {
            if (done.hasMoved || event.detail === 2) onCreate(selection());
            return;
        }
        if (entry === null) return;
        const to = moving?.to ?? null;
        moving = null;
        if (done.hasMoved) {
            render(false);
            if (to !== null && !isSameTime(entry, to)) onChange?.(entry, to);
            return;
        }
        if (view === 'agenda') day = dayOf(done.at);
        else setCursor(done);
        pickedId = entry.id;
        render(false);
        onOpen(entry);
    });

    grid.addEventListener('mouseleave', () => {
        if (press === null) return;
        press = null;
        moving = null;
        render(false);
    });

    function listKey(event: KeyboardEvent): boolean {
        if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
            pickRow(event.key === 'ArrowUp' ? -1 : 1);
            render();
            return true;
        }
        if (event.key !== 'Enter') return false;
        const chosen = picked();
        if (chosen === null) onCreate(selection());
        else onOpen(chosen);
        return true;
    }

    function gridKey(event: KeyboardEvent): boolean {
        const direction = ARROWS[event.key];
        if (direction !== undefined) move(direction, event.shiftKey);
        else if (event.key === 'Enter') enter();
        else if (event.key === 'Tab') return cycle(event.shiftKey ? -1 : 1);
        // Only a selection is undone here; otherwise the key is the page's.
        else if (event.key === 'Escape' && (anchor !== null || pickedId !== null)) {
            anchor = null;
            pickedId = null;
            render();
        } else return false;
        return true;
    }

    grid.addEventListener('keydown', (event) => {
        if (event.ctrlKey || event.metaKey || event.altKey) return;
        const isUsed = view === 'agenda' ? listKey(event) : gridKey(event);
        if (isUsed) event.preventDefault();
    });

    render();
    return {
        el,
        show(next): void {
            source = next;
            if (view === 'agenda' && picked() === null) pickRow(0);
            else if (view !== 'agenda' && picked() === null) pickedId = null;
            render(false);
        },
        focus: () => grid.focus(),
        get view(): CalendarViewName {
            return view;
        },
        setView,
        get day(): string {
            return day;
        },
        goTo,
        turn,
        get title(): string {
            return title();
        },
        get entry(): CalendarEntry | null {
            return under();
        },
        get selection(): CalendarRange {
            return selection();
        },
        pick: (on): void => {
            pickEntry(onDayOf(day).find((entry) => entry.id === on));
        },
        adjust,
    };
}
