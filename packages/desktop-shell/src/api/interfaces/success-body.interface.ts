import type { ILinks } from './links.interface.ts';
import type { IMeta } from './meta.interface.ts';
import type { IResource } from './resource.interface.ts';
import type { IStatus } from './status.interface.ts';

export interface ISuccessBody<Data = IResource | IResource[]> {
    status: IStatus;
    data: Data;
    meta: IMeta;
    links: ILinks;
}
