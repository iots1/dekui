/** The pretend object storage: in the browser's IndexedDB, or in memory for tests. */
export interface MockFiles {
    put: (key: string, file: Blob) => Promise<void>;
    get: (key: string) => Promise<Blob | null>;
    remove: (key: string) => Promise<void>;
}

export function createMemoryFiles(): MockFiles {
    const map = new Map<string, Blob>();
    return {
        put: (key, file): Promise<void> => {
            map.set(key, file);
            return Promise.resolve();
        },
        get: (key) => Promise.resolve(map.get(key) ?? null),
        remove: (key): Promise<void> => {
            map.delete(key);
            return Promise.resolve();
        },
    };
}

const STORE = 'files';

export function createIdbFiles(name: string): MockFiles {
    let opening: Promise<IDBDatabase> | null = null;

    function open(): Promise<IDBDatabase> {
        opening ??= new Promise<IDBDatabase>((resolve, reject) => {
            const request = indexedDB.open(name, 1);
            request.onupgradeneeded = (): void => {
                request.result.createObjectStore(STORE);
            };
            request.onsuccess = (): void => resolve(request.result);
            request.onerror = (): void => {
                // Private windows may refuse; the next call tries again.
                opening = null;
                reject(request.error ?? new Error('IndexedDB cannot be opened'));
            };
        });
        return opening;
    }

    /** One request in its own transaction, answered once the transaction is done. */
    async function run(
        mode: IDBTransactionMode,
        act: (store: IDBObjectStore) => IDBRequest,
    ): Promise<unknown> {
        const transaction = (await open()).transaction(STORE, mode);
        const request = act(transaction.objectStore(STORE));
        await new Promise<void>((resolve, reject) => {
            transaction.oncomplete = (): void => resolve();
            // A full disk shows up here, not on the request.
            transaction.onabort = (): void =>
                reject(transaction.error ?? new Error('IndexedDB transaction failed'));
        });
        const result: unknown = request.result;
        return result;
    }

    return {
        async put(key, file): Promise<void> {
            await run('readwrite', (store) => store.put(file, key));
        },
        async get(key): Promise<Blob | null> {
            const found = await run('readonly', (store) => store.get(key));
            return found instanceof Blob ? found : null;
        },
        async remove(key): Promise<void> {
            await run('readwrite', (store) => store.delete(key));
        },
    };
}
