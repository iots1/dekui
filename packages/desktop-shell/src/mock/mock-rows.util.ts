/**
 * What a request does to the rows of a table: said once, for a request of its own and for the
 * writes of an action.
 */
import type { IResource } from '../api/interfaces/resource.interface.ts';
import { isRecord } from '../utils/object.util.ts';
import type { IAsked } from './interfaces/asked.interface.ts';
import type { IMockResource } from './interfaces/mock-resource.interface.ts';
import type { IMockRow } from './interfaces/mock-row.interface.ts';
import type { IMockWrite } from './interfaces/mock-write.interface.ts';
import type { IWarning } from './interfaces/warning.interface.ts';
import { collapsed, flattened } from './localized.util.ts';
import { grantOf } from './mock-access.util.ts';
import { badBody, duplicate, forbidden, invalid } from './problem.util.ts';
import type { MockAction } from './types/mock-action.type.ts';
import { uuidv7 } from './uuid.util.ts';

/**
 * Every column of the table is answered, as a database does: null where nothing was written. A
 * withheld one is not there at all, as null would say that the row holds nothing.
 */
export function resourceOf(
    { type, columns }: IMockResource,
    row: IMockRow,
    withheld: readonly string[],
    fields: string[] | null,
): IResource {
    const blank = Object.fromEntries(columns.map((column) => [column, null]));
    const attributes = Object.fromEntries(
        Object.entries({ ...blank, ...row }).filter(
            ([key]) =>
                key !== 'id' &&
                key !== 'is_deleted' &&
                key !== 'deleted_at' &&
                !withheld.includes(key) &&
                (fields === null || fields.includes(key)),
        ),
    );
    return { type, id: row.id, attributes: collapsed(attributes) };
}

export function bodyOf(sent: RequestInit['body']): Record<string, unknown> {
    let parsed: unknown = null;
    try {
        if (typeof sent === 'string') parsed = JSON.parse(sent);
    } catch {
        parsed = null;
    }
    if (!isRecord(parsed)) {
        throw badBody('Body must be a JSON object');
    }
    return parsed;
}

const isBlank = (value: unknown): boolean => value === null || value === undefined || value === '';

/** The columns of the table that a body writes, as a whitelisting pipe leaves them. */
export function writtenBy(
    { columns }: IMockResource,
    sent: Record<string, unknown>,
): { values: Record<string, unknown>; warnings: IWarning[] } {
    const { body, warnings } = flattened(sent, columns);
    const values = Object.fromEntries(
        Object.entries(body).filter(([key]) => columns.includes(key)),
    );
    return { values, warnings };
}

/** The values of a write, checked as the DTO would be. */
export function checkValues(
    resource: IMockResource,
    rows: IMockRow[],
    values: Record<string, unknown>,
    own: IMockRow | undefined,
): void {
    const missing = (resource.required ?? []).filter((column) =>
        // A change may leave a column out, but may not empty it.
        own === undefined || column in values ? isBlank(values[column]) : false,
    );
    if (missing.length > 0) {
        throw invalid(missing.map((field) => ({ field, detail: `${field} should not be empty` })));
    }
    for (const column of resource.unique ?? []) {
        const value = values[column];
        const isTaken = rows.some(
            (row) => row.id !== own?.id && row['is_deleted'] !== true && row[column] === value,
        );
        if (!isBlank(value) && isTaken) throw duplicate(column);
    }
}

/** Throws unless the asker may do this to this row. */
export async function permit(
    { resource, session, rowsOf }: Pick<IAsked, 'resource' | 'session' | 'rowsOf'>,
    action: MockAction,
    row: IMockRow,
    write: IMockWrite,
): Promise<void> {
    const grant = grantOf(resource, action, write, session);
    if (grant === null || !(await grant(row, rowsOf))) throw forbidden(resource.type);
}

/** A new row: every column, null where nothing was written. */
export function insertedRow(
    { columns }: IMockResource,
    values: Record<string, unknown>,
    now: string,
): IMockRow {
    const blank = Object.fromEntries(columns.map((column) => [column, null]));
    return {
        ...blank,
        ...values,
        id: uuidv7(),
        created_at: now,
        updated_at: now,
        is_deleted: false,
    };
}

/** A record keeps the file it was made with. */
function changes(
    resource: IMockResource,
    values: Record<string, unknown>,
): Record<string, unknown> {
    if (resource.holdsFiles !== true) return values;
    const fixed = ['object_key', 'content_type', 'size'];
    return Object.fromEntries(Object.entries(values).filter(([key]) => !fixed.includes(key)));
}

/** The row after a change. */
export const changedRow = (
    resource: IMockResource,
    own: IMockRow,
    values: Record<string, unknown>,
    now: string,
): IMockRow => ({ ...own, ...changes(resource, values), updated_at: now });

/** A delete keeps the row, and marks it. */
export const removedRow = (own: IMockRow, now: string): IMockRow => ({
    ...own,
    is_deleted: true,
    deleted_at: now,
});

export const isLive = (row: IMockRow): boolean => row['is_deleted'] !== true;
