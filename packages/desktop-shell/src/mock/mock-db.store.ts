/** The pretend database: each table is one entry of the browser's storage. */

import type { IMockDb } from './interfaces/mock-db.interface.ts';
import type { IMockResource } from './interfaces/mock-resource.interface.ts';
import type { IMockRow } from './interfaces/mock-row.interface.ts';
import { uuidv7 } from './uuid.util.ts';

const isRecord = (value: unknown): value is Record<string, unknown> =>
    typeof value === 'object' && value !== null && !Array.isArray(value);

export function createMockDb(
    storage: Pick<Storage, 'getItem' | 'setItem'>,
    prefix: string,
): IMockDb {
    const save = (resource: IMockResource, rows: IMockRow[]): void => {
        storage.setItem(prefix + resource.type, JSON.stringify(rows));
    };
    const seeding = new Map<string, Promise<IMockRow[]>>();

    async function seed(resource: IMockResource): Promise<IMockRow[]> {
        const given = (await resource.seed?.()) ?? [];
        const now = new Date().toISOString();
        const rows = (Array.isArray(given) ? given.filter(isRecord) : []).map((row): IMockRow => ({
            created_at: now,
            updated_at: now,
            is_deleted: false,
            ...row,
            id: typeof row['id'] === 'string' ? row['id'] : uuidv7(),
        }));
        save(resource, rows);
        return rows;
    }

    return {
        save,
        async table(resource): Promise<IMockRow[]> {
            const stored = storage.getItem(prefix + resource.type);
            if (stored !== null) return JSON.parse(stored) as IMockRow[];
            // Two requests at once must not both write the seed.
            const pending = seeding.get(resource.type) ?? seed(resource);
            seeding.set(resource.type, pending);
            try {
                return await pending;
            } finally {
                seeding.delete(resource.type);
            }
        },
    };
}
