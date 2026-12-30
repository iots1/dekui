/**
 * A backend that runs in the page: a fetch() look-alike with the envelope, errors, query
 * parameters, soft delete and two-language columns of the real one. Each resource has
 * GET and POST /<type>, and GET, PUT and DELETE /<type>/:id.
 */
import type { ErrorBody, Fetch, Resource, SuccessBody } from '../api/envelope.type.ts';
import { collapsed, flattened, type Warning } from './localized.util.ts';
import { createMockDb, type MockDb } from './mock-db.store.ts';
import type { MockResource, MockRow } from './mock.type.ts';
import { duplicate, invalid, notFound, Problem } from './problem.util.ts';
import { listed } from './query.util.ts';
import { uuidv7 } from './uuid.util.ts';

interface MockOptions {
    resources: MockResource[];
    storage: Pick<Storage, 'getItem' | 'setItem'>;
    /** Before the table names in storage. */
    prefix: string;
    /** The `baseUrl` of the client. */
    basePath: string;
}

const OWN_COLUMNS = ['id', 'created_at', 'updated_at'];
const meta = (extra: object = {}): { timestamp: string } => ({
    ...extra,
    timestamp: new Date().toISOString(),
});

function resourceOf(type: string, row: MockRow, fields: string[] | null = null): Resource {
    const attributes = Object.fromEntries(
        Object.entries(row).filter(
            ([key]) =>
                key !== 'id' &&
                key !== 'is_deleted' &&
                key !== 'deleted_at' &&
                (fields === null || fields.includes(key)),
        ),
    );
    return { type, id: row.id, attributes: collapsed(attributes) };
}

function bodyOf(sent: RequestInit['body']): Record<string, unknown> {
    let parsed: unknown = null;
    try {
        if (typeof sent === 'string') parsed = JSON.parse(sent);
    } catch {
        parsed = null;
    }
    if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
        throw new Problem(400000, 'Body must be a JSON object', [
            { code: 'BAD_REQUEST', title: 'Bad Request', detail: 'Body must be a JSON object' },
        ]);
    }
    return parsed as Record<string, unknown>;
}

const isBlank = (value: unknown): boolean => value === null || value === undefined || value === '';

interface Answer {
    status: number;
    body: SuccessBody | ErrorBody;
}

function success(
    code: number,
    data: Resource | Resource[],
    { self, warnings = [], ...rest }: { self: string; warnings?: Warning[] },
    extra: object = {},
): Answer {
    return {
        status: Math.floor(code / 1000),
        body: {
            status: {
                code,
                message: code === 201000 ? 'Created successfully' : 'Request Succeeded',
            },
            data,
            meta: meta({ ...extra, ...(warnings.length > 0 ? { warnings } : {}) }),
            links: { self, ...rest },
        },
    };
}

/** What a body may write, checked as the DTO would be. */
function accepted(
    resource: MockResource,
    rows: MockRow[],
    sent: Record<string, unknown>,
    own: MockRow | undefined,
): { values: Record<string, unknown>; warnings: Warning[] } {
    const { body, warnings } = flattened(sent, resource.columns);
    const values = Object.fromEntries(
        Object.entries(body).filter(([key]) => resource.columns.includes(key)),
    );
    const missing = (resource.required ?? []).filter((column) =>
        // A change may leave a column out, but may not empty it.
        own === undefined || column in values ? isBlank(values[column]) : false,
    );
    if (missing.length > 0) {
        throw invalid(missing.map((field) => ({ field, detail: `${field} should not be empty` })));
    }
    for (const column of resource.unique ?? []) {
        const value = values[column];
        const isTaken = rows.some(
            (row) => row.id !== own?.id && row['is_deleted'] !== true && row[column] === value,
        );
        if (!isBlank(value) && isTaken) throw duplicate(column);
    }
    return { values, warnings };
}

async function answer(
    db: MockDb,
    resource: MockResource,
    method: string,
    id: string | undefined,
    url: URL,
    sent: RequestInit['body'],
): Promise<Answer> {
    const rows = await db.table(resource);
    const live = rows.filter((row) => row['is_deleted'] !== true);
    const path = url.pathname;
    const { type } = resource;

    if (id === undefined && method === 'GET') {
        const columns = [...OWN_COLUMNS, ...resource.columns];
        const list = listed(live, url.searchParams, columns);
        const { page, page_size, total_pages, is_large_dataset } = list.pagination;
        const at = (number: number): string => `${path}?page=${number}&limit=${page_size}`;
        const links = list.isPaged
            ? {
                  self: at(page),
                  first: at(1),
                  last: at(Math.max(1, total_pages)),
                  ...(page > 1 ? { prev: at(page - 1) } : {}),
                  ...(page < total_pages ? { next: at(page + 1) } : {}),
              }
            : { self: `${path}${url.search}` };
        return success(
            is_large_dataset === true ? 200002 : 200000,
            list.rows.map((row) => resourceOf(type, row, list.fields)),
            links,
            { pagination: list.pagination },
        );
    }
    const now = new Date().toISOString();
    if (id === undefined && method === 'POST') {
        const { values, warnings } = accepted(resource, rows, bodyOf(sent), undefined);
        const blank = Object.fromEntries(resource.columns.map((column) => [column, null]));
        const row: MockRow = {
            ...blank,
            ...values,
            id: uuidv7(),
            created_at: now,
            updated_at: now,
            is_deleted: false,
        };
        db.save(resource, [...rows, row]);
        return success(201000, resourceOf(type, row), { self: `${path}/${row.id}`, warnings });
    }

    const own = live.find((row) => row.id === id);
    if (own === undefined) throw notFound(type);
    if (method === 'GET') return success(200000, resourceOf(type, own), { self: path });
    if (method === 'PUT') {
        const { values, warnings } = accepted(resource, rows, bodyOf(sent), own);
        const row: MockRow = { ...own, ...values, updated_at: now };
        db.save(
            resource,
            rows.map((other) => (other.id === id ? row : other)),
        );
        return success(200000, resourceOf(type, row), { self: path, warnings });
    }
    if (method === 'DELETE') {
        const row: MockRow = { ...own, is_deleted: true, deleted_at: now };
        db.save(
            resource,
            rows.map((other) => (other.id === id ? row : other)),
        );
        return success(200000, resourceOf(type, row), { self: path });
    }
    throw notFound(`${method} ${path}`);
}

function failure(caught: unknown): Answer {
    if (!(caught instanceof Problem)) console.error(caught);
    const problem =
        caught instanceof Problem
            ? caught
            : new Problem(500000, 'Internal server error', [
                  {
                      code: 'INTERNAL_SERVER_ERROR',
                      title: 'Error',
                      detail: 'Internal server error',
                  },
              ]);
    return {
        status: problem.status,
        body: {
            status: { code: problem.code, message: problem.message },
            errors: problem.errors,
            meta: meta(),
        },
    };
}

export function createMockFetch({ resources, storage, prefix, basePath }: MockOptions): Fetch {
    const db = createMockDb(storage, prefix);

    return async (address, { method = 'GET', body }) => {
        const url = new URL(address, 'http://mock.local');
        const [type, id, ...rest] = url.pathname.slice(basePath.length + 1).split('/');
        const resource = resources.find((r) => r.type === type);
        let result: Answer;
        try {
            if (resource === undefined || rest.length > 0) {
                throw notFound(`${method} ${url.pathname}`);
            }
            result = await answer(db, resource, method, id, url, body);
        } catch (error) {
            result = failure(error);
        }
        return new Response(JSON.stringify(result.body), {
            status: result.status,
            headers: { 'Content-Type': 'application/json' },
        });
    };
}

/** A seed that is a JSON file next to the page. */
export const seedFrom = (url: string) => async (): Promise<unknown> => {
    const response = await fetch(url);
    if (!response.ok) throw new Error(`${url} was not found`);
    return response.json();
};
