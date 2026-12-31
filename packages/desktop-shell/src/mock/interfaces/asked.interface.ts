import type { MockRowsOf } from '../types/mock-rows-of.type.ts';
import type { MockSession } from '../types/mock-session.type.ts';
import type { ILinks } from './links.interface.ts';
import type { IMockDb } from './mock-db.interface.ts';
import type { IMockFiles } from './mock-files.interface.ts';
import type { IMockResource } from './mock-resource.interface.ts';
import type { ITickets } from './tickets.interface.ts';

export interface IAsked {
    db: IMockDb;
    files: IMockFiles;
    links: ILinks;
    tickets: ITickets;
    /** Every table, which an action may read and write. */
    resources: IMockResource[];
    resource: IMockResource;
    method: string;
    id: string | undefined;
    url: URL;
    sent: RequestInit['body'];
    session: (() => MockSession | undefined) | undefined;
    rowsOf: MockRowsOf;
}
