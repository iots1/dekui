/** What an action reads and writes, kept aside until it is done, and then stored as one. */
import type { Guard } from '../utils/types/guard.type.ts';
import type { IMockResource } from './interfaces/mock-resource.interface.ts';
import type { IMockRow } from './interfaces/mock-row.interface.ts';
import type { IMockStaged } from './interfaces/mock-staged.interface.ts';
import type { IMockUnitOptions } from './interfaces/mock-unit-options.interface.ts';
import type { IMockUnit } from './interfaces/mock-unit.interface.ts';
import { writeOf } from './mock-access.util.ts';
import {
    bodyOf,
    changedRow,
    checkValues,
    insertedRow,
    isLive,
    permit,
    removedRow,
    resourceOf,
    writtenBy,
} from './mock-rows.util.ts';
import { notFound } from './problem.util.ts';
import type { MockRowsOf } from './types/mock-rows-of.type.ts';

/** A new row and a deleted one have a file to look after, which a unit does not. */
function takesNoFile({ type, holdsFiles }: IMockResource): void {
    if (holdsFiles === true) throw new Error(`An action may not add or remove a row of ${type}`);
}

function recordOf<Item>(resource: IMockResource, row: IMockRow, isItem: Guard<Item>): Item {
    const { id, attributes } = resourceOf(resource, row, [], null);
    const record: unknown = { ...attributes, id };
    if (!isItem(record)) throw new Error(`A row of ${resource.type} is not what an action reads`);
    return record;
}

/** The columns that `values` writes, as a body of a request would. */
const columnsOf = (resource: IMockResource, values: object): Record<string, unknown> =>
    writtenBy(resource, bodyOf(JSON.stringify(values))).values;

function liveRow({ resource, after }: IMockStaged, id: string): IMockRow {
    const row = after.find((other) => other.id === id && isLive(other));
    if (row === undefined) throw notFound(resource.type);
    return row;
}

export function createMockUnit({
    db,
    resources,
    session,
    shouldPermitEachWrite,
}: IMockUnitOptions): IMockUnit {
    const staged = new Map<string, IMockStaged>();

    async function load(type: string): Promise<IMockStaged> {
        const resource = resources.find((candidate) => candidate.type === type);
        if (resource === undefined) throw new Error(`There is no table ${type}`);
        const rows = staged.get(type)?.after ?? (await db.table(resource));
        const held = staged.get(type) ?? { resource, before: rows, after: rows };
        staged.set(type, held);
        return held;
    }

    async function toWrite(type: string): Promise<IMockStaged> {
        const table = await load(type);
        if (table.resource.isReadOnly === true) throw new Error(`${type} takes no write`);
        return table;
    }

    const rowsOf: MockRowsOf = async (type) =>
        resources.some((resource) => resource.type === type)
            ? (await load(type)).after.filter(isLive)
            : [];

    const replace = (table: IMockStaged, next: IMockRow): void => {
        table.after = table.after.map((row) => (row.id === next.id ? next : row));
    };

    return {
        tables: {
            findAll: async <Item>(type: string, isItem: Guard<Item>): Promise<Item[]> => {
                const { resource, after } = await load(type);
                return after.filter(isLive).map((row) => recordOf(resource, row, isItem));
            },
            findOne: async <Item>(type: string, id: string, isItem: Guard<Item>): Promise<Item> => {
                const table = await load(type);
                return recordOf(table.resource, liveRow(table, id), isItem);
            },
            create: async (type, values): Promise<string> => {
                const table = await toWrite(type);
                const { resource } = table;
                takesNoFile(resource);
                const written = columnsOf(resource, values);
                if (shouldPermitEachWrite) {
                    const asked = { resource, session, rowsOf };
                    const write = writeOf(written, undefined);
                    await permit(asked, 'create', { ...written, id: '' }, write);
                }
                checkValues(resource, table.after, written, undefined);
                const row = insertedRow(resource, written, new Date().toISOString());
                table.after = [...table.after, row];
                return row.id;
            },
            update: async (type, id, values): Promise<void> => {
                const table = await toWrite(type);
                const { resource } = table;
                const own = liveRow(table, id);
                const written = columnsOf(resource, values);
                if (shouldPermitEachWrite) {
                    const asked = { resource, session, rowsOf };
                    await permit(asked, 'update', own, writeOf(written, own));
                }
                checkValues(resource, table.after, written, own);
                replace(table, changedRow(resource, own, written, new Date().toISOString()));
            },
            remove: async (type, id): Promise<void> => {
                const table = await toWrite(type);
                const { resource } = table;
                takesNoFile(resource);
                const own = liveRow(table, id);
                if (shouldPermitEachWrite) {
                    await permit({ resource, session, rowsOf }, 'delete', own, writeOf({}, own));
                }
                replace(table, removedRow(own, new Date().toISOString()));
            },
        },
        commit(): void {
            const stored: IMockStaged[] = [];
            try {
                for (const table of staged.values()) {
                    if (table.after === table.before) continue;
                    db.save(table.resource, table.after);
                    stored.push(table);
                }
            } catch (error) {
                for (const { resource, before } of stored) db.save(resource, before);
                throw error;
            }
        },
    };
}
