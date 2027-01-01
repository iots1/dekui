import type { MockSession } from '../types/mock-session.type.ts';
import type { MockStorage } from '../types/mock-storage.type.ts';
import type { IMockFiles } from './mock-files.interface.ts';
import type { IMockResource } from './mock-resource.interface.ts';

export interface IMockOptions {
    resources: IMockResource[];
    storage: MockStorage;
    /** Where uploaded files go; kept in memory when not given. */
    files?: IMockFiles;
    /** Before the table names in storage. */
    prefix: string;
    /**
     * The shape of the stored rows: raise it when rows stored before would no longer pass their
     * guard. Tables then stand under `<prefix>v<version>.`, and everything else under `prefix` is
     * removed, so the prefix must be the mock's alone. Give it for an application, whose users keep
     * their storage; without it nothing is removed, as suits a test with its own storage.
     */
    version?: number;
    /** The `baseUrl` of the client. */
    basePath: string;
    /**
     * Who is asking, read for each request: undefined while nobody is signed in, and then what not
     * everyone may do is answered 401. Without it every request is let through, as for an
     * application that has no access control.
     */
    session?: () => MockSession | undefined;
}
