import type { MockSession } from '../types/mock-session.type.ts';
import type { IMockFiles } from './mock-files.interface.ts';
import type { IMockResource } from './mock-resource.interface.ts';

export interface IMockOptions {
    resources: IMockResource[];
    storage: Pick<Storage, 'getItem' | 'setItem'>;
    /** Where uploaded files go; kept in memory when not given. */
    files?: IMockFiles;
    /** Before the table names in storage. */
    prefix: string;
    /** The `baseUrl` of the client. */
    basePath: string;
    /**
     * Who is asking, read for each request: undefined while nobody is signed in. Without it every
     * request is let through, as for an application that has no access control.
     */
    session?: () => MockSession | undefined;
}
