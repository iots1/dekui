import type { MockNeed } from '../types/mock-need.type.ts';

/**
 * Columns that an answer leaves out for a reader who holds none of `unless`: the row is read, and
 * those are not in it. Name both sides of a two-language column, or the other reads as never written.
 */
export interface IMockWithheld {
    columns: readonly string[];
    unless: MockNeed;
}
