import type { IErrorObject } from './error-object.interface.ts';
import type { IMeta } from './meta.interface.ts';
import type { IStatus } from './status.interface.ts';

export interface IErrorBody {
    status: IStatus;
    errors: IErrorObject[];
    meta: IMeta;
}
