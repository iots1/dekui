/**
 * What the pretend backend lets the asking user do, so that it refuses what a real server would.
 */
import { MOCK_ANYONE } from './constants/access.constants.ts';
import type { IMockAction } from './interfaces/mock-action.interface.ts';
import type { IMockResource } from './interfaces/mock-resource.interface.ts';
import type { IMockRow } from './interfaces/mock-row.interface.ts';
import type { IMockWrite } from './interfaces/mock-write.interface.ts';
import type { MockAction } from './types/mock-action.type.ts';
import type { MockCondition } from './types/mock-condition.type.ts';
import type { MockNeed } from './types/mock-need.type.ts';
import type { MockRowsOf } from './types/mock-rows-of.type.ts';
import type { MockRule } from './types/mock-rule.type.ts';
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

const listOfNeed = (need: MockNeed): readonly string[] =>
    typeof need === 'string' ? [need] : need;

function needsOfRule(rule: MockRule | undefined, write: IMockWrite): readonly string[] {
    if (rule === undefined) return [];
    return listOfNeed(typeof rule === 'function' ? rule(write) : rule);
}

/**
 * For which rows the asker holds one of these permissions: `everyRow` when held outright, null for
 * none at all. Without `session`, or for a user without a `permissions` list, there is no access
 * control.
 */
function heldOf(
    { conditions: conditionsBy }: IMockResource,
    needs: readonly string[],
    session: (() => MockSession | undefined) | undefined,
): MockCondition | null {
    if (session === undefined || needs.includes(MOCK_ANYONE)) return everyRow;
    const user = session();
    if (user === undefined) return null;
    const { permissions, conditional_permissions = [] } = user;
    if (permissions === undefined || needs.some((need) => permissions.includes(need))) {
        return everyRow;
    }
    const conditions = needs
        .filter((need) => conditional_permissions.includes(need))
        .map((need) => conditionsBy?.[need] ?? everyRow);
    if (conditions.length === 0) return null;
    return async (row: IMockRow, rowsOf: MockRowsOf): Promise<boolean> => {
        const answers = await Promise.all(conditions.map((holds) => holds(row, rowsOf)));
        return answers.includes(true);
    };
}

/**
 * Which rows the asker may act on this way: null for none at all. To a session with a `permissions`
 * list, what names no permission is closed, as a page is.
 */
export function grantOf(
    resource: IMockResource,
    action: MockAction,
    write: IMockWrite,
    session: (() => MockSession | undefined) | undefined,
): MockCondition | null {
    const isReading = action === 'read' || action === 'download';
    if (resource.isReadOnly === true && !isReading) return null;
    return heldOf(resource, needsOfRule(resource.permissions?.[action], write), session);
}

/** Which rows the asker may ask this action of, as `grantOf` says it of the other requests. */
export function grantOfAction(
    resource: IMockResource,
    { permission }: IMockAction,
    write: IMockWrite,
    session: (() => MockSession | undefined) | undefined,
): MockCondition | null {
    return heldOf(resource, needsOfRule(permission, write), session);
}

/**
 * The columns that the asker is not given of this row. Without a row, those not given of every row:
 * a permission held under a condition does not count there, as a query would answer for rows that
 * the condition refuses.
 */
export async function withheldOf(
    resource: IMockResource,
    row: IMockRow | undefined,
    session: (() => MockSession | undefined) | undefined,
    rowsOf: MockRowsOf,
): Promise<readonly string[]> {
    const { withheld } = resource;
    if (withheld === undefined) return [];
    const held = heldOf(resource, listOfNeed(withheld.unless), session);
    if (held === everyRow) return [];
    if (held === null || row === undefined) return withheld.columns;
    return (await held(row, rowsOf)) ? [] : withheld.columns;
}
