/** The pretend database: each table is one entry of the browser's storage. */
import type { MockResource, MockRow } from './mock.type.ts';
import { uuidv7 } from './uuid.util.ts';

const isRecord = (value: unknown): value is Record<string, unknown> =>
    typeof value === 'object' && value !== null && !Array.isArray(value);

export interface MockDb {
    /** Every row, soft-deleted ones included. */
    table: (resource: MockResource) => Promise<MockRow[]>;
    save: (resource: MockResource, rows: MockRow[]) => void;
}

export function createMockDb(
    storage: Pick<Storage, 'getItem' | 'setItem'>,
    prefix: string,
): MockDb {
    const save = (resource: MockResource, rows: MockRow[]): void => {
        storage.setItem(prefix + resource.type, JSON.stringify(rows));
    };
    const seeding = new Map<string, Promise<MockRow[]>>();

    async function seed(resource: MockResource): Promise<MockRow[]> {
        const given = (await resource.seed?.()) ?? [];
        const now = new Date().toISOString();
        const rows = (Array.isArray(given) ? given.filter(isRecord) : []).map((row): MockRow => ({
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
        async table(resource): Promise<MockRow[]> {
            const stored = storage.getItem(prefix + resource.type);
            if (stored !== null) return JSON.parse(stored) as MockRow[];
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
