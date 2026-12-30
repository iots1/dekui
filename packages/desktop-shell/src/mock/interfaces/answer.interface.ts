import type { IErrorBody } from '../../api/interfaces/error-body.interface.ts';
import type { ISuccessBody } from '../../api/interfaces/success-body.interface.ts';

export interface IAnswer {
    status: number;
    body: ISuccessBody | IErrorBody;
}
