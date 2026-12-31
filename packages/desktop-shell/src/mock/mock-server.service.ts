/**
 * A backend that runs in the page: a fetch() look-alike with the envelope, errors, query
 * parameters, soft delete and two-language columns of the real one. Each resource has
 * GET and POST /<type>, and GET, PUT and DELETE /<type>/:id. A resource that holds files also has
 * the routes of a presigned upload.
 */

import { CODE_SPAN } from '../api/constants/status-code.constants.ts';
import type { IResource } from '../api/interfaces/resource.interface.ts';
import type { Fetch } from '../api/types/fetch.type.ts';
import { SERVER_COLUMNS } from './constants/columns.constants.ts';
import { STORAGE_PATH } from './constants/upload.constants.ts';
import type { IAnswer } from './interfaces/answer.interface.ts';
import type { IAsked } from './interfaces/asked.interface.ts';
import type { IMockFiles } from './interfaces/mock-files.interface.ts';
import type { IMockOptions } from './interfaces/mock-options.interface.ts';
import type { IMockResource } from './interfaces/mock-resource.interface.ts';
import type { IMockRow } from './interfaces/mock-row.interface.ts';
import type { IWarning } from './interfaces/warning.interface.ts';
import { collapsed, flattened } from './localized.util.ts';
import { createMockDb } from './mock-db.store.ts';
import { createMemoryFiles } from './mock-files.store.ts';
import { createLinks, refusalOf, storedFile } from './mock-upload.service.ts';
import { duplicate, invalid, notFound, Problem } from './problem.util.ts';
import { listed } from './query.util.ts';
import { uuidv7 } from './uuid.util.ts';

const meta = (extra: object = {}): { timestamp: string } => ({
    ...extra,
    timestamp: new Date().toISOString(),
});

/** Every column of the table is answered, as a database does: null where nothing was written. */
function resourceOf(
    { type, columns }: IMockResource,
    row: IMockRow,
    fields: string[] | null = null,
): IResource {
    const blank = Object.fromEntries(columns.map((column) => [column, null]));
    const attributes = Object.fromEntries(
        Object.entries({ ...blank, ...row }).filter(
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

function success(
    code: number,
    data: IResource | IResource[],
    { self, warnings = [], ...rest }: { self: string; warnings?: IWarning[] },
    extra: object = {},
): IAnswer {
    return {
        status: Math.floor(code / CODE_SPAN),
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
    resource: IMockResource,
    rows: IMockRow[],
    sent: Record<string, unknown>,
    own: IMockRow | undefined,
): { values: Record<string, unknown>; warnings: IWarning[] } {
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

/** A record keeps the file it was made with. */
function changes(
    resource: IMockResource,
    values: Record<string, unknown>,
): Record<string, unknown> {
    if (resource.holdsFiles !== true) return values;
    const fixed = ['object_key', 'content_type', 'size'];
    return Object.fromEntries(Object.entries(values).filter(([key]) => !fixed.includes(key)));
}

async function answer(asked: IAsked): Promise<IAnswer> {
    const { db, files, links, resource, method, id, url, sent } = asked;
    const rows = await db.table(resource);
    const live = rows.filter((row) => row['is_deleted'] !== true);
    const path = url.pathname;
    const { type } = resource;

    if (id === undefined && method === 'GET') {
        const columns = [...SERVER_COLUMNS, ...resource.columns];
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
            list.rows.map((row) => resourceOf(resource, row, list.fields)),
            links,
            { pagination: list.pagination },
        );
    }
    const now = new Date().toISOString();
    if (id === undefined && method === 'POST') {
        const { values, warnings } = accepted(resource, rows, bodyOf(sent), undefined);
        const about =
            resource.holdsFiles === true ? await storedFile(files, type, values['object_key']) : {};
        const blank = Object.fromEntries(resource.columns.map((column) => [column, null]));
        const row: IMockRow = {
            ...blank,
            ...values,
            ...about,
            id: uuidv7(),
            created_at: now,
            updated_at: now,
            is_deleted: false,
        };
        db.save(resource, [...rows, row]);
        return success(201000, resourceOf(resource, row), { self: `${path}/${row.id}`, warnings });
    }

    const own = live.find((row) => row.id === id);
    if (own === undefined) throw notFound(type);
    if (method === 'GET') return success(200000, resourceOf(resource, own), { self: path });
    if (method === 'PUT') {
        const { values, warnings } = accepted(resource, rows, bodyOf(sent), own);
        const row: IMockRow = { ...own, ...changes(resource, values), updated_at: now };
        db.save(
            resource,
            rows.map((other) => (other.id === id ? row : other)),
        );
        return success(200000, resourceOf(resource, row), { self: path, warnings });
    }
    if (method === 'DELETE') {
        const row: IMockRow = { ...own, is_deleted: true, deleted_at: now };
        db.save(
            resource,
            rows.map((other) => (other.id === id ? row : other)),
        );
        const key = own['object_key'];
        if (resource.holdsFiles === true && typeof key === 'string') {
            links.drop(key);
            await files.remove(key);
        }
        return success(200000, resourceOf(resource, row), { self: path });
    }
    throw notFound(`${method} ${path}`);
}

/** POST /<type>/presign: where to PUT the bytes. */
function ticketFor({ resource, sent, url }: IAsked, basePath: string): IAnswer {
    const body = bodyOf(sent);
    const refusal = refusalOf(body['content_type'], body['size']);
    if (refusal !== null) throw refusal;
    const key = `${resource.type}/${uuidv7()}`;
    const ticket = { upload_url: `${basePath}/${STORAGE_PATH}/${key}`, object_key: key };
    return success(
        201000,
        { type: 'uploads', id: uuidv7(), attributes: ticket },
        { self: url.pathname },
    );
}

/** GET /<type>/:id/download-url: a link that works without the client's headers. */
async function linkTo({ db, files, links, resource, id, url }: IAsked): Promise<IAnswer> {
    const rows = await db.table(resource);
    const own = rows.find((row) => row.id === id && row['is_deleted'] !== true);
    const key = own?.['object_key'];
    const file = typeof key === 'string' ? await files.get(key) : null;
    if (typeof key !== 'string' || file === null) throw notFound(resource.type);
    const link = links.to(key, file);
    return success(
        200000,
        { type: 'download-urls', id: uuidv7(), attributes: { url: link } },
        { self: url.pathname },
    );
}

/** The object storage's own answer to a PUT: no envelope. */
async function store(files: IMockFiles, key: string, sent: RequestInit['body']): Promise<Response> {
    if (!(sent instanceof Blob) || refusalOf(sent.type, sent.size) !== null) {
        return new Response(null, { status: 400 });
    }
    await files.put(key, sent);
    return new Response(null, { status: 200 });
}

async function route(asked: IAsked, rest: string[], basePath: string): Promise<IAnswer> {
    const { resource, method, id, url } = asked;
    if (resource.holdsFiles === true) {
        if (method === 'POST' && id === 'presign' && rest.length === 0) {
            return ticketFor(asked, basePath);
        }
        if (method === 'GET' && rest.join('/') === 'download-url') return linkTo(asked);
    }
    if (rest.length > 0) throw notFound(`${method} ${url.pathname}`);
    return answer(asked);
}

function failure(caught: unknown): IAnswer {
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

export function createMockFetch({
    resources,
    storage,
    files = createMemoryFiles(),
    prefix,
    basePath,
}: IMockOptions): Fetch {
    const db = createMockDb(storage, prefix);
    const links = createLinks();

    return async (address, { method = 'GET', body }) => {
        const url = new URL(address, 'http://mock.local');
        const [type, id, ...rest] = url.pathname.slice(basePath.length + 1).split('/');
        if (type === STORAGE_PATH && method === 'PUT') {
            return store(files, [id, ...rest].join('/'), body);
        }
        const resource = resources.find((r) => r.type === type);
        let result: IAnswer;
        try {
            if (resource === undefined) throw notFound(`${method} ${url.pathname}`);
            const asked = { db, files, links, resource, method, id, url, sent: body };
            result = await route(asked, rest, basePath);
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
