/**
 * A calendar of months, weeks, days or a list. One cursor moves with the arrows, Shift selects,
 * Tab goes through the entries of the day, Enter opens one or starts a new one. An entry is moved
 * or lengthened with the arrows after adjust(), or dragged. Changing the view, paging and going to
 * today belong to the page's keymap.
 */
import { h, uid } from '../core/dom.util.ts';
import { t } from '../i18n/shell.text.ts';
import {
    DAY_MINUTES,
    MINUTE_MS,
    SLOT_MINUTES,
    WEEK_DAYS,
} from '../utils/constants/time.constants.ts';
import {
    addDays,
    dayOf,
    formatDateLong,
    formatMonth,
    formatWeekday,
    todayIso,
} from '../utils/date.util.ts';
import { joinFacts } from '../utils/text.util.ts';
import { openAdjustBar } from '../windows/view/adjust-bar.view.ts';
import { agendaRows, drawAgenda } from './calendar-agenda.component.ts';
import { hoursOf, wordsOf } from './calendar-entry.component.ts';
import { drawMonth } from './calendar-month.component.ts';
import { drawTime, placeNow } from './calendar-time.component.ts';
import {
    addMinutes,
    addMonths,
    atOf,
    daysOf,
    inOrder,
    isBanner,
    lengthened,
    minutesBetween,
    minutesOf,
    monthWeeks,
    rangeOf,
    shifted,
    touches,
    weekStart,
} from './calendar.util.ts';
import { ARROW_DIRECTIONS } from './constants/arrow-keys.constants.ts';
import {
    AGENDA_DAYS,
    FIRST_SHOWN_MINUTES,
    MORNING_MINUTES,
    NAMED_ENTRIES,
    NEW_ENTRY_MINUTES,
} from './constants/calendar.constants.ts';
import type { ICalendarEntry } from './interfaces/calendar-entry.interface.ts';
import type { ICalendarOptions } from './interfaces/calendar-options.interface.ts';
import type { ICalendarRange } from './interfaces/calendar-range.interface.ts';
import type { ICalendar } from './interfaces/calendar.interface.ts';
import type { IDrawState } from './interfaces/draw-state.interface.ts';
import type { IPoint } from './interfaces/point.interface.ts';
import type { IPress } from './interfaces/press.interface.ts';
import type { ISpot } from './interfaces/spot.interface.ts';
import { openMenu } from './menu.component.ts';
import type { ArrowDirection } from './types/arrow-direction.type.ts';
import type { CalendarSource } from './types/calendar-source.type.ts';
import type { CalendarViewName } from './types/calendar-view-name.type.ts';
import type { ChangeKind } from './types/change-kind.type.ts';

/** The cell beneath the pointer, however many entries lie over it. */
function spotAt({ clientX, clientY }: MouseEvent): ISpot | null {
    for (const element of document.elementsFromPoint(clientX, clientY)) {
        const at = element instanceof HTMLElement ? element.dataset['at'] : undefined;
        if (element instanceof HTMLElement && at !== undefined) {
            return { at, isAllDay: element.dataset['allDay'] === 'true' };
        }
    }
    return null;
}

const isSameTime = (a: ICalendarRange, b: ICalendarRange): boolean =>
    a.start === b.start && a.end === b.end;

export function createCalendar({
    label,
    view: firstView = 'month',
    onOpen,
    onCreate,
    onChange,
    onDay,
}: ICalendarOptions): ICalendar {
    const id = uid('calendar');
    const grid = h('div', { role: 'grid', tabindex: 0, 'aria-label': label });
    const status = h('p', { class: 'calendar__status', 'aria-live': 'polite' });
    const el = h('div', { class: 'calendar' }, grid, status);

    let source: CalendarSource = () => [];
    let view = firstView;
    let day = todayIso();
    let month = day;
    let minutes = MORNING_MINUTES;
    let isInAllDay = false;
    let anchor: string | null = null;
    let pickedId: string | null = null;
    /** The first day of the list, which stays while the cursor goes down it. */
    let listStart = day;
    /** How far the hours are scrolled, kept while they are drawn again. */
    let scrolled: number | null = null;
    let moving: { entry: ICalendarEntry; to: ICalendarRange } | null = null;
    let press: IPress | null = null;
    let reported = '';
    let clock = 0;

    const isTimed = (): boolean => view === 'week' || view === 'day';

    function days(): string[] {
        if (view === 'month') return monthWeeks(month).flat();
        if (view === 'day') return [day];
        const [first, count] =
            view === 'week' ? [weekStart(day), WEEK_DAYS] : [listStart, AGENDA_DAYS];
        return Array.from({ length: count }, (_, i) => addDays(first, i));
    }

    function entries(): ICalendarEntry[] {
        const shown = days();
        const [first = day] = shown;
        return source(first, addDays(shown.at(-1) ?? first, 1));
    }

    const onDayOf = (on: string): ICalendarEntry[] =>
        inOrder(entries().filter((entry) => touches(entry, on)));

    const picked = (): ICalendarEntry | null =>
        onDayOf(day).find((entry) => entry.id === pickedId) ?? null;

    /** The entries on the very cell of the cursor. */
    function atCursor(): ICalendarEntry[] {
        if (view === 'agenda') return [];
        const own = onDayOf(day);
        if (!isTimed()) return own;
        if (isInAllDay) return own.filter(isBanner);
        const at = atOf(day, minutes);
        const end = addMinutes(at, SLOT_MINUTES);
        return own.filter((entry) => !isBanner(entry) && entry.start < end && at < entry.end);
    }

    function under(): ICalendarEntry | null {
        const own = atCursor();
        // On the hours the earliest is what one sees; a month day with several needs Tab.
        return picked() ?? (isTimed() || own.length === 1 ? (own[0] ?? null) : null);
    }

    const isWholeCursor = (): boolean => view === 'month' || view === 'agenda' || isInAllDay;

    const cursorAt = (): string => atOf(day, isWholeCursor() ? 0 : minutes);

    /** What Shift or a drag has selected, or null when only the cursor stands somewhere. */
    const dragged = (): ICalendarRange | null =>
        anchor === null ? null : rangeOf(anchor, cursorAt(), isWholeCursor());

    function selection(): ICalendarRange {
        const own = dragged();
        if (own !== null) return own;
        const start = cursorAt();
        const isAllDay = isWholeCursor();
        return {
            start,
            end: addMinutes(start, isAllDay ? DAY_MINUTES : NEW_ENTRY_MINUTES),
            isAllDay,
        };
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
            return joinFacts([range, hoursOf({ ...entry, ...to }), wordsOf(entry)]);
        }
        const chosen = picked();
        if (chosen !== null) {
            return joinFacts([formatDateLong(day), hoursOf(chosen), wordsOf(chosen)]);
        }
        const span = selection();
        const { first, last } = daysOf(span);
        const dates =
            first === last
                ? formatDateLong(first)
                : `${formatDateLong(first)} → ${formatDateLong(last)}`;
        const when = span.isAllDay ? dates : joinFacts([dates, hoursOf(span)]);
        const own = view === 'month' ? onDayOf(day) : atCursor();
        if (own.length === 0) return when;
        const count = own.length === 1 ? t('1 event') : t('{count} events', { count: own.length });
        const names = own.slice(0, NAMED_ENTRIES).map(wordsOf).join(', ');
        const rest = own.length > NAMED_ENTRIES ? ', …' : '';
        const hints = own.length > 1 ? [t('Space for all of them')] : [];
        return joinFacts([
            when,
            `${count}: ${names}${rest}`,
            t('Tab for the next event'),
            ...hints,
        ]);
    }

    function drawState(): IDrawState {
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
            onDayList: listDay,
        };
    }

    /**
     * `isFollowing` brings the cursor into sight, which the mouse wheel must not undo. Every part
     * that scrolls has a tabindex of -1: a browser puts it in the Tab order by itself, and Tab would
     * then never leave the calendar.
     */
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
            next.scrollTop = scrolled ?? (FIRST_SHOWN_MINUTES / DAY_MINUTES) * next.scrollHeight;
            next.dataset['isPlaced'] = 'true';
        }
        const active = activeId === null ? null : grid.querySelector(`#${activeId}`);
        if (active === null) grid.removeAttribute('aria-activedescendant');
        else {
            grid.setAttribute('aria-activedescendant', active.id);
            if (isFollowing) active.scrollIntoView({ block: 'nearest', inline: 'nearest' });
        }
        status.textContent = describe();
        keepTime();

        const now = `${view} ${day} ${title()}`;
        if (now !== reported) {
            // Not for the first drawing: the caller has no calendar yet to ask anything of.
            const isFirst = reported === '';
            reported = now;
            if (!isFirst) onDay?.();
        }
    }

    /** Moves the line of the present each minute, for as long as it is on a page. */
    function keepTime(): void {
        window.clearTimeout(clock);
        const line = grid.querySelector<HTMLElement>('.calendar__now');
        if (line === null) return;
        const drawnOn = todayIso();
        clock = window.setTimeout(
            () => {
                if (!grid.isConnected) return;
                // Not under a drag, which would lose what it holds.
                if (todayIso() !== drawnOn && press === null) render(false);
                else {
                    placeNow(line);
                    keepTime();
                }
            },
            MINUTE_MS - (Date.now() % MINUTE_MS),
        );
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
        else if (view === 'week') goTo(addDays(day, step * WEEK_DAYS));
        else if (view === 'day') goTo(addDays(day, step));
        else goTo(addDays(listStart, step * AGENDA_DAYS));
    }

    function move(direction: ArrowDirection, isSelecting: boolean): void {
        pickedId = null;
        const isSideways = direction === 'left' || direction === 'right';
        const sign = direction === 'left' || direction === 'up' ? -1 : 1;
        if (view === 'month') {
            anchor = isSelecting ? (anchor ?? atOf(day)) : null;
            setDay(addDays(day, sign * (isSideways ? 1 : WEEK_DAYS)));
        } else if (isSideways) {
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
    function pickEntry(next: ICalendarEntry | undefined): void {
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

    /** All the entries of a day as a menu, and the day itself: what a cell has no room for. */
    function listDay(on: string, at: IPoint): void {
        const own = onDayOf(on);
        if (own.length === 0) return;
        setDay(on);
        anchor = null;
        pickedId = null;
        render();
        grid.focus();
        void openMenu({
            title: `${formatWeekday(on, 'long')} ${formatDateLong(on)}`,
            at,
            items: [
                ...own.map((entry) => ({
                    title: isBanner(entry)
                        ? wordsOf(entry)
                        : joinFacts([hoursOf(entry), wordsOf(entry)]),
                    color: entry.color,
                    run: (): void => {
                        pickEntry(entry);
                        onOpen(entry);
                    },
                })),
                {
                    title: t('Open the day view'),
                    run: (): void => {
                        setView('day');
                    },
                },
            ],
        });
    }

    /** The same, under the cursor. */
    function listCursorDay(): void {
        const cell = grid.querySelector(`#${grid.getAttribute('aria-activedescendant') ?? id}`);
        const { left, top } = (cell ?? grid).getBoundingClientRect();
        listDay(day, { x: left, y: top });
    }

    function enter(): void {
        const chosen = picked() ?? (isTimed() && anchor === null ? (atCursor()[0] ?? null) : null);
        if (chosen !== null) onOpen(chosen);
        else onCreate(selection());
    }

    /** Puts the cursor where a range begins, or ends. */
    function follow(range: ICalendarRange, kind: ChangeKind): void {
        const at = kind === 'move' ? range.start : addMinutes(range.end, -SLOT_MINUTES);
        setDay(kind === 'move' ? daysOf(range).first : daysOf(range).last);
        if (isTimed()) {
            isInAllDay = isBanner(range);
            if (!isInAllDay) minutes = minutesOf(at) - (minutesOf(at) % SLOT_MINUTES);
        }
    }

    function stepped(
        { entry, to }: { entry: ICalendarEntry; to: ICalendarRange },
        direction: ArrowDirection,
        kind: ChangeKind,
    ): ICalendarRange {
        const isSideways = direction === 'left' || direction === 'right';
        const sign = direction === 'left' || direction === 'up' ? -1 : 1;
        const isOnHours = isTimed() && !isBanner(entry);
        if (isOnHours && isSideways && kind === 'resize') return to;
        let by = sign * DAY_MINUTES * (isSideways ? 1 : WEEK_DAYS);
        if (isOnHours && !isSideways) by = sign * SLOT_MINUTES;
        return kind === 'move' ? shifted(to, by) : lengthened(to, by);
    }

    function adjust(kind: ChangeKind): boolean {
        const entry = under();
        const canAdjust = kind === 'move' ? entry?.canMove : entry?.canResize;
        if (entry === null || canAdjust !== true) return false;
        const from: ICalendarRange = {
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
                    const direction: ArrowDirection = by.x === 0 ? vertical : horizontal;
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

    function setCursor({ at, isAllDay }: ISpot): void {
        setDay(dayOf(at));
        isInAllDay = isTimed() && isAllDay;
        if (!isAllDay) minutes = minutesOf(at);
    }

    function onPress(event: MouseEvent, entry: ICalendarEntry, kind: ChangeKind): void {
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

    // What scrolls inside takes the focus from a click, and loses it when it is drawn again.
    grid.addEventListener('focusin', (event) => {
        if (event.target !== grid) grid.focus();
    });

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
        const from: ICalendarRange = {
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
        const direction = ARROW_DIRECTIONS[event.key];
        if (direction !== undefined) move(direction, event.shiftKey);
        else if (event.key === 'Enter') enter();
        else if (event.key === ' ') listCursorDay();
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
        get entry(): ICalendarEntry | null {
            return under();
        },
        get selection(): ICalendarRange {
            return selection();
        },
        pick: (on): void => {
            pickEntry(onDayOf(day).find((entry) => entry.id === on));
        },
        adjust,
    };
}
