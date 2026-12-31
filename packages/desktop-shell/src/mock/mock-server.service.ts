/**
 * A backend that runs in the page: a fetch() look-alike with the envelope, errors, query
 * parameters, soft delete and two-language columns of the real one. Each resource has
 * GET and POST /<type>, and GET, PUT and DELETE /<type>/:id. A resource that holds files also has
 * the routes of a presigned upload. Told who is asking, it refuses what the user may not do.
 */

import { CODE_SPAN } from '../api/constants/status-code.constants.ts';
import type { IResource } from '../api/interfaces/resource.interface.ts';
import type { Fetch } from '../api/types/fetch.type.ts';
import { isRecord } from '../utils/object.util.ts';
import { SERVER_COLUMNS } from './constants/columns.constants.ts';
import { STORAGE_PATH } from './constants/upload.constants.ts';
import type { IAnswer } from './interfaces/answer.interface.ts';
import type { IAsked } from './interfaces/asked.interface.ts';
import type { IMockFiles } from './interfaces/mock-files.interface.ts';
import type { IMockOptions } from './interfaces/mock-options.interface.ts';
import type { IMockResource } from './interfaces/mock-resource.interface.ts';
import type { IMockRow } from './interfaces/mock-row.interface.ts';
import type { IMockWrite } from './interfaces/mock-write.interface.ts';
import type { ITickets } from './interfaces/tickets.interface.ts';
import type { IWarning } from './interfaces/warning.interface.ts';
import { collapsed, flattened } from './localized.util.ts';
import { grantOf, withheldOf, writeOf } from './mock-access.util.ts';
import { createMockDb } from './mock-db.store.ts';
import { createMemoryFiles } from './mock-files.store.ts';
import { createLinks, createTickets, refusalOf, storedFile } from './mock-upload.service.ts';
import { duplicate, forbidden, invalid, notFound, Problem } from './problem.util.ts';
import { listed } from './query.util.ts';
import type { MockAction } from './types/mock-action.type.ts';
import type { MockRowsOf } from './types/mock-rows-of.type.ts';
import { uuidv7 } from './uuid.util.ts';

const meta = (extra: object = {}): { timestamp: string } => ({
    ...extra,
    timestamp: new Date().toISOString(),
});

/**
 * Every column of the table is answered, as a database does: null where nothing was written. A
 * withheld one is not there at all, as null would say that the row holds nothing.
 */
function resourceOf(
    { type, columns }: IMockResource,
    row: IMockRow,
    withheld: readonly string[],
    fields: string[] | null,
): IResource {
    const blank = Object.fromEntries(columns.map((column) => [column, null]));
    const attributes = Object.fromEntries(
        Object.entries({ ...blank, ...row }).filter(
            ([key]) =>
                key !== 'id' &&
                key !== 'is_deleted' &&
                key !== 'deleted_at' &&
                !withheld.includes(key) &&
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
    if (!isRecord(parsed)) {
        throw new Problem(400000, 'Body must be a JSON object', [
            { code: 'BAD_REQUEST', title: 'Bad Request', detail: 'Body must be a JSON object' },
        ]);
    }
    return parsed;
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

/** The columns of the table that a body writes, as a whitelisting pipe leaves them. */
function writtenBy(
    { columns }: IMockResource,
    sent: Record<string, unknown>,
): { values: Record<string, unknown>; warnings: IWarning[] } {
    const { body, warnings } = flattened(sent, columns);
    const values = Object.fromEntries(
        Object.entries(body).filter(([key]) => columns.includes(key)),
    );
    return { values, warnings };
}

/** The values of a write, checked as the DTO would be. */
function check(
    resource: IMockResource,
    rows: IMockRow[],
    values: Record<string, unknown>,
    own: IMockRow | undefined,
): void {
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
}

/** Throws unless the asker may do this to this row. */
async function permit(
    { resource, session, rowsOf }: IAsked,
    action: MockAction,
    row: IMockRow,
    write: IMockWrite,
): Promise<void> {
    const grant = grantOf(resource, action, write, session);
    if (grant === null || !(await grant(row, rowsOf))) throw forbidden(resource.type);
}

/** The rows of a list that the asker may read. */
async function readable(
    { resource, session, rowsOf }: IAsked,
    rows: IMockRow[],
): Promise<IMockRow[]> {
    const grant = grantOf(resource, 'read', writeOf({}, undefined), session);
    if (grant === null) throw forbidden(resource.type);
    const answers = await Promise.all(rows.map((row) => grant(row, rowsOf)));
    return rows.filter((_, i) => answers[i] === true);
}

/** A row as this asker is given it. */
async function answeredRow(
    { resource, session, rowsOf }: IAsked,
    row: IMockRow,
    fields: string[] | null = null,
): Promise<IResource> {
    const withheld = await withheldOf(resource, row, session, rowsOf);
    return resourceOf(resource, row, withheld, fields);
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
    const { db, files, links, tickets, resource, method, id, url, sent } = asked;
    const rows = await db.table(resource);
    const live = rows.filter((row) => row['is_deleted'] !== true);
    const path = url.pathname;
    const { type } = resource;

    if (id === undefined && method === 'GET') {
        // To a query, a withheld column is no column: nothing can be asked about what it holds.
        const withheld = await withheldOf(resource, undefined, asked.session, asked.rowsOf);
        const columns = [...SERVER_COLUMNS, ...resource.columns].filter(
            (column) => !withheld.includes(column),
        );
        const list = listed(await readable(asked, live), url.searchParams, columns);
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
            await Promise.all(list.rows.map((row) => answeredRow(asked, row, list.fields))),
            links,
            { pagination: list.pagination },
        );
    }
    const now = new Date().toISOString();
    if (id === undefined && method === 'POST') {
        const { values, warnings } = writtenBy(resource, bodyOf(sent));
        // Before the values are looked at: a refused user learns nothing of what is stored.
        await permit(asked, 'create', { ...values, id: '' }, writeOf(values, undefined));
        check(resource, rows, values, undefined);
        const about =
            resource.holdsFiles === true
                ? await storedFile(files, tickets, type, values['object_key'])
                : {};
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
        return success(201000, await answeredRow(asked, row), {
            self: `${path}/${row.id}`,
            warnings,
        });
    }

    const own = live.find((row) => row.id === id);
    if (own === undefined) throw notFound(type);
    if (method === 'GET') {
        await permit(asked, 'read', own, writeOf({}, own));
        return success(200000, await answeredRow(asked, own), { self: path });
    }
    if (method === 'PUT') {
        const { values, warnings } = writtenBy(resource, bodyOf(sent));
        await permit(asked, 'update', own, writeOf(values, own));
        check(resource, rows, values, own);
        const row: IMockRow = { ...own, ...changes(resource, values), updated_at: now };
        db.save(
            resource,
            rows.map((other) => (other.id === id ? row : other)),
        );
        return success(200000, await answeredRow(asked, row), { self: path, warnings });
    }
    if (method === 'DELETE') {
        await permit(asked, 'delete', own, writeOf({}, own));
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
        return success(200000, await answeredRow(asked, row), { self: path });
    }
    throw notFound(`${method} ${path}`);
}

/** POST /<type>/presign: where to PUT the bytes. */
async function ticketFor(asked: IAsked, basePath: string): Promise<IAnswer> {
    const { resource, sent, url, tickets } = asked;
    const body = bodyOf(sent);
    const { values } = writtenBy(resource, body);
    await permit(asked, 'create', { ...values, id: '' }, writeOf(values, undefined));
    const refusal = refusalOf(body['content_type'], body['size']);
    if (refusal !== null) throw refusal;
    const key = `${resource.type}/${uuidv7()}`;
    tickets.issue(key);
    const ticket = { upload_url: `${basePath}/${STORAGE_PATH}/${key}`, object_key: key };
    return success(
        201000,
        { type: 'uploads', id: uuidv7(), attributes: ticket },
        { self: url.pathname },
    );
}

/** GET /<type>/:id/download-url: a link that works without the client's headers. */
async function linkTo(asked: IAsked): Promise<IAnswer> {
    const { db, files, links, resource, id, url } = asked;
    const rows = await db.table(resource);
    const own = rows.find((row) => row.id === id && row['is_deleted'] !== true);
    if (own === undefined) throw notFound(resource.type);
    await permit(asked, 'download', own, writeOf({}, own));
    const key = own['object_key'];
    const file = typeof key === 'string' ? await files.get(key) : null;
    if (typeof key !== 'string' || file === null) throw notFound(resource.type);
    const link = links.to(key, file);
    return success(
        200000,
        { type: 'download-urls', id: uuidv7(), attributes: { url: link } },
        { self: url.pathname },
    );
}

/** The object storage's own answer to a PUT: no envelope. It takes what a signed URL would. */
async function store(
    files: IMockFiles,
    tickets: ITickets,
    key: string,
    sent: RequestInit['body'],
): Promise<Response> {
    if (!(sent instanceof Blob) || refusalOf(sent.type, sent.size) !== null) {
        return new Response(null, { status: 400 });
    }
    if (!tickets.take(key)) return new Response(null, { status: 403 });
    await files.put(key, sent);
    tickets.keep(key);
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
    version,
    basePath,
    session,
}: IMockOptions): Fetch {
    const db = createMockDb(storage, prefix, version);
    const links = createLinks();
    const tickets = createTickets();
    const rowsOf: MockRowsOf = async (type) => {
        const resource = resources.find((candidate) => candidate.type === type);
        const rows = resource === undefined ? [] : await db.table(resource);
        return rows.filter((row) => row['is_deleted'] !== true);
    };

    return async (address, { method = 'GET', body }) => {
        const url = new URL(address, 'http://mock.local');
        const [type, id, ...rest] = url.pathname.slice(basePath.length + 1).split('/');
        if (type === STORAGE_PATH && method === 'PUT') {
            return store(files, tickets, [id, ...rest].join('/'), body);
        }
        const resource = resources.find((candidate) => candidate.type === type);
        let result: IAnswer;
        try {
            if (resource === undefined) throw notFound(`${method} ${url.pathname}`);
            const asked = {
                db,
                files,
                links,
                tickets,
                resource,
                method,
                id,
                url,
                sent: body,
                session,
                rowsOf,
            };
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
