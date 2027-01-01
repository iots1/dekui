/** What the mock throws, shaped like the errors of the backend. */
import { CODE_SPAN } from '../api/constants/status-code.constants.ts';
import type { IErrorObject } from '../api/interfaces/error-object.interface.ts';
import type { IMockRefusal } from './interfaces/mock-refusal.interface.ts';

export class Problem extends Error {
    readonly status: number;
    readonly code: number;
    readonly errors: IErrorObject[];

    constructor(code: number, message: string, errors: IErrorObject[]) {
        super(message);
        this.status = Math.floor(code / CODE_SPAN);
        this.code = code;
        this.errors = errors;
    }
}

export const notFound = (what: string): Problem =>
    new Problem(404000, `${what} not found`, [
        { code: 'NOT_FOUND', title: 'Not Found', detail: `${what} not found` },
    ]);

/** Nobody is signed in: the server does not get as far as asking what the user may do. */
export const unauthorized = (): Problem =>
    new Problem(401000, 'Unauthorized', [
        { code: 'UNAUTHORIZED', title: 'Unauthorized', detail: 'Nobody is signed in' },
    ]);

export const forbidden = (what: string): Problem =>
    new Problem(403000, 'Forbidden', [
        { code: 'FORBIDDEN', title: 'Forbidden', detail: `You may not do this to ${what}` },
    ]);

export const badParameter = (parameter: string, detail: string): Problem =>
    new Problem(400002, 'Invalid Parameter', [
        { code: 'INVALID_PARAMETER', title: 'Invalid Parameter', detail, source: { parameter } },
    ]);

export const invalid = (problems: { field: string; detail: string }[]): Problem =>
    new Problem(
        400001,
        'Validation Failed',
        problems.map(({ field, detail }) => ({
            code: 'VALIDATION_ERROR',
            title: 'Invalid Input',
            detail,
            source: { pointer: `/data/attributes/${field}` },
        })),
    );

export const badBody = (detail: string): Problem =>
    new Problem(400000, detail, [{ code: 'BAD_REQUEST', title: 'Bad Request', detail }]);

/** A rule of the application says no: the state of the rows no longer allows it. */
export function refused(refusal: IMockRefusal): Problem {
    const { code, ...meta } = { ...refusal };
    const detail = `Refused: ${code}`;
    return new Problem(409001, 'Refused', [{ code, title: 'Conflict', detail, meta }]);
}

export const duplicate = (field: string): Problem =>
    new Problem(409000, `${field} already exists`, [
        {
            code: '23505',
            title: 'Conflict',
            detail: `${field} already exists`,
            source: { pointer: `/data/attributes/${field}` },
        },
    ]);
