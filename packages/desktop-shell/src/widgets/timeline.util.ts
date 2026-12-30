/**
 * The arithmetic of a timeline: rows against days. A span is `[from, to)` in ISO dates, so the
 * last day of a stay is free for the next one.
 */
import { addDays, daysBetween } from '../utils/date.util.ts';

export interface TimelineSpan {
    rowId: string;
    from: string;
    /** The first day that is not part of it. */
    to: string;
}

export type Direction = 'left' | 'right' | 'up' | 'down';

export const overlaps = (a: TimelineSpan, b: TimelineSpan): boolean =>
    a.rowId === b.rowId && a.from < b.to && b.from < a.to;

export const covers = (span: TimelineSpan, rowId: string, day: string): boolean =>
    span.rowId === rowId && span.from <= day && day < span.to;

/** The days between two cursor positions, both included, whichever came first. */
export function selectionOf(rowId: string, anchor: string, cursor: string): TimelineSpan {
    const [first, last] = anchor <= cursor ? [anchor, cursor] : [cursor, anchor];
    return { rowId, from: first, to: addDays(last, 1) };
}

export interface Placement {
    /** Zero-based column of the first day shown of it. */
    column: number;
    length: number;
    startsBefore: boolean;
    endsAfter: boolean;
}

/** Where a span lies among `days` columns beginning at `start`, or null when outside. */
export function placementOf(span: TimelineSpan, start: string, days: number): Placement | null {
    const first = daysBetween(start, span.from);
    const end = daysBetween(start, span.to);
    if (end <= 0 || first >= days) return null;
    const column = Math.max(0, first);
    return {
        column,
        length: Math.min(days, end) - column,
        startsBefore: first < 0,
        endsAfter: end > days,
    };
}

/** The first day to show so that `day` is among the columns, moving as little as possible. */
export function startShowing(day: string, start: string, days: number): string {
    const column = daysBetween(start, day);
    if (column < 0) return day;
    return column < days ? start : addDays(day, 1 - days);
}

export interface Change {
    direction: Direction;
    /** 'move' shifts the whole span; 'resize' only its end. */
    kind: 'move' | 'resize';
    /** How many days a left or right arrow is worth. */
    step: number;
}

/** A span after one arrow. It keeps at least one day, and stays on a row that exists. */
export function changed(
    span: TimelineSpan,
    { direction, kind, step }: Change,
    rowIds: string[],
): TimelineSpan {
    const sign = direction === 'left' || direction === 'up' ? -1 : 1;
    if (direction === 'up' || direction === 'down') {
        if (kind === 'resize') return span;
        const next = rowIds[rowIds.indexOf(span.rowId) + sign];
        return next === undefined ? span : { ...span, rowId: next };
    }
    if (kind === 'move') {
        return {
            ...span,
            from: addDays(span.from, sign * step),
            to: addDays(span.to, sign * step),
        };
    }
    const to = addDays(span.to, sign * step);
    return { ...span, to: to > span.from ? to : addDays(span.from, 1) };
}
