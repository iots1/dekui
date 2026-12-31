/**
 * What the pretend backend lets the asking user do, so that it refuses what a real server would.
 */
import { MOCK_ANYONE } from './constants/access.constants.ts';
import type { IMockResource } from './interfaces/mock-resource.interface.ts';
import type { IMockRow } from './interfaces/mock-row.interface.ts';
import type { IMockWrite } from './interfaces/mock-write.interface.ts';
import type { MockAction } from './types/mock-action.type.ts';
import type { MockCondition } from './types/mock-condition.type.ts';
import type { MockRowsOf } from './types/mock-rows-of.type.ts';
import type { MockSession } from './types/mock-session.type.ts';

const everyRow: MockCondition = () => Promise.resolve(true);

export function writeOf(values: Record<string, unknown>, row: IMockRow | undefined): IMockWrite {
    // A column that is missing and one that is null hold the same.
    const textOf = (value: unknown): string => JSON.stringify(value ?? null);
    const changed = Object.keys(values).filter(
        (column) => row === undefined || textOf(values[column]) !== textOf(row[column]),
    );
    return { values, row, changed };
}

function needsOf(
    { permissions }: IMockResource,
    action: MockAction,
    write: IMockWrite,
): readonly string[] {
    const rule = permissions?.[action];
    if (rule === undefined) return [];
    const need = typeof rule === 'function' ? rule(write) : rule;
    return typeof need === 'string' ? [need] : need;
}

/**
 * Which rows the asker may act on this way: null for none at all. To a session with a `permissions`
 * list, what names no permission is closed, as a page is. Without `session`, or for a user without
 * that list, there is no access control.
 */
export function grantOf(
    resource: IMockResource,
    action: MockAction,
    write: IMockWrite,
    session: (() => MockSession | undefined) | undefined,
): MockCondition | null {
    const isReading = action === 'read' || action === 'download';
    if (resource.isReadOnly === true && !isReading) return null;
    if (session === undefined) return everyRow;
    const needs = needsOf(resource, action, write);
    if (needs.includes(MOCK_ANYONE)) return everyRow;
    const user = session();
    if (user === undefined) return null;
    const { permissions, conditional_permissions = [] } = user;
    if (permissions === undefined || needs.some((need) => permissions.includes(need))) {
        return everyRow;
    }
    const conditions = needs
        .filter((need) => conditional_permissions.includes(need))
        .map((need) => resource.conditions?.[need] ?? everyRow);
    if (conditions.length === 0) return null;
    return async (row: IMockRow, rowsOf: MockRowsOf): Promise<boolean> => {
        const answers = await Promise.all(conditions.map((holds) => holds(row, rowsOf)));
        return answers.includes(true);
    };
}
