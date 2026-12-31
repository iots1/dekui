/** The pretend database: each table is one entry of the browser's storage. */

import { isRecord } from '../utils/object.util.ts';
import type { IMockDb } from './interfaces/mock-db.interface.ts';
import type { IMockResource } from './interfaces/mock-resource.interface.ts';
import type { IMockRow } from './interfaces/mock-row.interface.ts';
import type { MockStorage } from './types/mock-storage.type.ts';
import { uuidv7 } from './uuid.util.ts';

const isRows = (value: unknown): value is IMockRow[] =>
    Array.isArray(value) && value.every((row) => isRecord(row) && typeof row['id'] === 'string');

/** The rows of a stored table, or null when the text is not one. */
function rowsIn(text: string): IMockRow[] | null {
    try {
        const parsed: unknown = JSON.parse(text);
        return isRows(parsed) ? parsed : null;
    } catch {
        return null;
    }
}

/**
 * Somebody may want the text that the seed was just written over. It is stored after the seed, so
 * that where both do not fit, the copy is what is lost and not the table.
 */
function keepAside(storage: MockStorage, key: string, text: string): void {
    const copy = `${key}.broken`;
    try {
        storage.setItem(copy, text);
        console.error(`${key} is not a table and is seeded again. Its text is in ${copy}.`);
    } catch (error) {
        console.error(`${key} is not a table and is seeded again. No copy could be kept.`, error);
    }
}

/** Entries of another version, or of none, hold rows in a shape that is no longer read. */
function removeOtherVersions(storage: MockStorage, prefix: string, current: string): void {
    if (storage.length === undefined || storage.key === undefined) return;
    // All are listed before one is removed: a removal moves those behind it to another index.
    const stale: string[] = [];
    for (let index = 0; index < storage.length; index += 1) {
        const key = storage.key(index);
        if (key !== null && key.startsWith(prefix) && !key.startsWith(current)) stale.push(key);
    }
    for (const key of stale) storage.removeItem?.(key);
}

export function createMockDb(storage: MockStorage, prefix: string, version?: number): IMockDb {
    const tables = version === undefined ? prefix : `${prefix}v${version}.`;
    if (version !== undefined) {
        try {
            removeOtherVersions(storage, prefix, tables);
        } catch (error) {
            // Old entries only take up room: the application starts without removing them.
            console.error('Old mock tables could not be removed.', error);
        }
    }
    const save = (resource: IMockResource, rows: IMockRow[]): void => {
        storage.setItem(tables + resource.type, JSON.stringify(rows));
    };
    const seeding = new Map<string, Promise<IMockRow[]>>();

    async function seeded(resource: IMockResource): Promise<IMockRow[]> {
        const given = (await resource.seed?.()) ?? [];
        const now = new Date().toISOString();
        const rows = (Array.isArray(given) ? given.filter(isRecord) : []).map((row): IMockRow => ({
            created_at: now,
            updated_at: now,
            is_deleted: false,
            ...row,
            id: typeof row['id'] === 'string' ? row['id'] : uuidv7(),
        }));
        return rows;
    }

    /** `broken` is the stored text that could not be read, or null when nothing was stored. */
    async function seed(resource: IMockResource, broken: string | null): Promise<IMockRow[]> {
        const rows = await seeded(resource);
        save(resource, rows);
        if (broken !== null) keepAside(storage, tables + resource.type, broken);
        return rows;
    }

    return {
        save,
        async table(resource): Promise<IMockRow[]> {
            // A copy kept in storage would stay as it was when the seed changes.
            if (resource.isReadOnly === true) return seeded(resource);
            // Two requests at once must not both write the seed, so the second joins the first
            // before it looks at storage.
            const running = seeding.get(resource.type);
            if (running !== undefined) return running;
            const stored = storage.getItem(tables + resource.type);
            if (stored !== null) {
                const rows = rowsIn(stored);
                if (rows !== null) return rows;
            }
            const pending = seed(resource, stored);
            seeding.set(resource.type, pending);
            try {
                return await pending;
            } finally {
                seeding.delete(resource.type);
            }
        },
    };
}
