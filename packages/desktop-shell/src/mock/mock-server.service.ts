/**
 * A backend that runs in the page: a fetch() look-alike with the envelope, errors, query
 * parameters, soft delete and two-language columns of the real one. Each resource has
 * GET and POST /<type>, and GET, PUT and DELETE /<type>/:id, and POST /<type>/:id/<name> for each
 * action it declares. A resource that holds files also has the routes of a presigned upload. Told
 * who is asking, it refuses what the user may not do.
 */

import { CODE_SPAN, HTTP_FORBIDDEN } from '../api/constants/status-code.constants.ts';
import type { IResource } from '../api/interfaces/resource.interface.ts';
import type { Fetch } from '../api/types/fetch.type.ts';
import type { Guard } from '../utils/types/guard.type.ts';
import { SERVER_COLUMNS } from './constants/columns.constants.ts';
import { STORAGE_PATH } from './constants/upload.constants.ts';
import type { IAnswer } from './interfaces/answer.interface.ts';
import type { IAsked } from './interfaces/asked.interface.ts';
import type { IMockAction } from './interfaces/mock-action.interface.ts';
import type { IMockFiles } from './interfaces/mock-files.interface.ts';
import type { IMockOptions } from './interfaces/mock-options.interface.ts';
import type { IMockResource } from './interfaces/mock-resource.interface.ts';
import type { IMockRow } from './interfaces/mock-row.interface.ts';
import type { ITickets } from './interfaces/tickets.interface.ts';
import type { IWarning } from './interfaces/warning.interface.ts';
import { grantOf, grantOfAction, withheldOf, writeOf } from './mock-access.util.ts';
import { createMockDb } from './mock-db.store.ts';
import { createMemoryFiles } from './mock-files.store.ts';
import {
    bodyOf,
    changedRow,
    checkValues,
    insertedRow,
    isLive,
    permit,
    removedRow,
    resourceOf,
    writtenBy,
} from './mock-rows.util.ts';
import { createMockUnit } from './mock-unit.store.ts';
import { createLinks, createTickets, refusalOf, storedFile } from './mock-upload.service.ts';
import { badBody, forbidden, notFound, Problem, refused, unauthorized } from './problem.util.ts';
import { listed } from './query.util.ts';
import { createQueue } from './queue.util.ts';
import type { MockRowsOf } from './types/mock-rows-of.type.ts';
import { uuidv7 } from './uuid.util.ts';

const meta = (extra: object = {}): { timestamp: string } => ({
    ...extra,
    timestamp: new Date().toISOString(),
});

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

async function answer(asked: IAsked): Promise<IAnswer> {
    const { db, files, links, tickets, resource, method, id, url, sent } = asked;
    const rows = await db.table(resource);
    const live = rows.filter(isLive);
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
        checkValues(resource, rows, values, undefined);
        const about =
            resource.holdsFiles === true
                ? await storedFile(files, tickets, type, values['object_key'])
                : {};
        const row = insertedRow(resource, { ...values, ...about }, now);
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
        checkValues(resource, rows, values, own);
        const row = changedRow(resource, own, values, now);
        db.save(
            resource,
            rows.map((other) => (other.id === id ? row : other)),
        );
        return success(200000, await answeredRow(asked, row), { self: path, warnings });
    }
    if (method === 'DELETE') {
        await permit(asked, 'delete', own, writeOf({}, own));
        const row = removedRow(own, now);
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

/** POST /<type>/:id/<name>: what the handler writes is stored as one, or not at all. */
async function perform(asked: IAsked, action: IMockAction): Promise<IAnswer> {
    const { db, resources, resource, id = '', url, sent, session, rowsOf } = asked;
    const own = (await rowsOf(resource.type)).find((row) => row.id === id);
    if (own === undefined) throw notFound(resource.type);
    const body = bodyOf(sent);
    const grant = grantOfAction(resource, action, writeOf(body, own), session);
    if (grant === null || !(await grant(own, rowsOf))) throw forbidden(resource.type);
    const shouldPermitEachWrite = action.shouldPermitEachWrite === true;
    const unit = createMockUnit({ db, resources, session, shouldPermitEachWrite });
    const bodyAs = <Body>(isBody: Guard<Body>): Body => {
        const given: unknown = body;
        if (!isBody(given)) throw badBody('Body is not what this action takes');
        return given;
    };
    const refusal = await action.run({ id, bodyAs, session: session?.() }, unit.tables);
    if (refusal !== null) throw refused(refusal);
    unit.commit();
    const after = (await db.table(resource)).find((row) => row.id === id);
    if (after === undefined) throw notFound(resource.type);
    return success(200000, await answeredRow(asked, after), { self: url.pathname });
}

/** The action a resource declares by this name; a name it only inherits is none. */
const actionOf = ({ actions }: IMockResource, name: string): IMockAction | undefined =>
    actions !== undefined && Object.hasOwn(actions, name) ? actions[name] : undefined;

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
    const own = rows.find((row) => row.id === id && isLive(row));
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
    const [name = ''] = rest;
    if (method === 'POST' && id !== undefined && rest.length === 1) {
        const action = actionOf(resource, name);
        if (action !== undefined) return perform(asked, action);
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
    const inTurn = createQueue();
    const rowsOf: MockRowsOf = async (type) => {
        const resource = resources.find((candidate) => candidate.type === type);
        const rows = resource === undefined ? [] : await db.table(resource);
        return rows.filter(isLive);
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
                resources,
                resource,
                method,
                id,
                url,
                sent: body,
                session,
                rowsOf,
            };
            // A write waits for the one before it: none lands between what another reads and stores.
            const handle = (): Promise<IAnswer> => route(asked, rest, basePath);
            result = await (method === 'GET' ? handle() : inTurn(handle));
        } catch (error) {
            // Read again here: who is signed in may have changed while the request was answered.
            const isNobody = session !== undefined && session() === undefined;
            const isForbidden = error instanceof Problem && error.status === HTTP_FORBIDDEN;
            result = failure(isNobody && isForbidden ? unauthorized() : error);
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
