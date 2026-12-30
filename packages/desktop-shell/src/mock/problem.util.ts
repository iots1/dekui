/** What the mock throws, shaped like the errors of the backend. */
import type { ErrorObject } from '../api/envelope.type.ts';

export class Problem extends Error {
    readonly status: number;
    readonly code: number;
    readonly errors: ErrorObject[];

    constructor(code: number, message: string, errors: ErrorObject[]) {
        super(message);
        this.status = Math.floor(code / 1000);
        this.code = code;
        this.errors = errors;
    }
}

export const notFound = (what: string): Problem =>
    new Problem(404000, `${what} not found`, [
        { code: 'NOT_FOUND', title: 'Not Found', detail: `${what} not found` },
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

export const duplicate = (field: string): Problem =>
    new Problem(409000, `${field} already exists`, [
        {
            code: '23505',
            title: 'Conflict',
            detail: `${field} already exists`,
            source: { pointer: `/data/attributes/${field}` },
        },
    ]);
