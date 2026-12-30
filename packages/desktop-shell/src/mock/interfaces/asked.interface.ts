import type { ILinks } from './links.interface.ts';
import type { IMockDb } from './mock-db.interface.ts';
import type { IMockFiles } from './mock-files.interface.ts';
import type { IMockResource } from './mock-resource.interface.ts';

export interface IAsked {
    db: IMockDb;
    files: IMockFiles;
    links: ILinks;
    resource: IMockResource;
    method: string;
    id: string | undefined;
    url: URL;
    sent: RequestInit['body'];
}
