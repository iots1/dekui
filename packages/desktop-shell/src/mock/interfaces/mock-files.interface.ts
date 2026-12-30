/** The pretend object storage: in the browser's IndexedDB, or in memory for tests. */
export interface IMockFiles {
    put: (key: string, file: Blob) => Promise<void>;
    get: (key: string) => Promise<Blob | null>;
    remove: (key: string) => Promise<void>;
}
