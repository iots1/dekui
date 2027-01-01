/** The one way to the server. Hand it the mock's fetch, or the browser's for a real backend. */
import { t } from '../i18n/shell.text.ts';
import { listOf } from '../utils/guard.util.ts';
import type { Guard } from '../utils/types/guard.type.ts';
import { answeredUnless } from './answered.util.ts';
import { REQUEST_PAGE_SIZE } from './constants/paging.constants.ts';
import { CODE_SPAN, HTTP_UNAUTHORIZED } from './constants/status-code.constants.ts';
import { REQUEST_TIMEOUT_MS } from './constants/timeout.constants.ts';
import {
    isDownloadLink,
    isErrorBody,
    isResource,
    isUploadTicket,
    successBodyOf,
} from './envelope.util.ts';
import type { IApiClientOptions } from './interfaces/api-client-options.interface.ts';
import type { IErrorBody } from './interfaces/error-body.interface.ts';
import type { IErrorObject } from './interfaces/error-object.interface.ts';
import type { IPagedRows } from './interfaces/paged-rows.interface.ts';
import type { IReadOptions } from './interfaces/read-options.interface.ts';
import type { IResource } from './interfaces/resource.interface.ts';
import type { IStatus } from './interfaces/status.interface.ts';
import type { ISuccessBody } from './interfaces/success-body.interface.ts';
import type { Query } from './types/query.type.ts';

/** What the person at the screen is told. `detail` stays as the server wrote it. */
function messageFor(error: IErrorObject | undefined, fallback: string): string {
    if (error === undefined) return fallback;
    if (error.code === 'NOT_FOUND') return t('Record not found');
    if (error.code === 'FORBIDDEN') return t('You have no permission to do this');
    if (error.code === 'UNAUTHORIZED') return t('Your session has ended. Sign in again');
    if (error.code === '23505') return t('This value is already used');
    if (error.code === 'VALIDATION_ERROR') return `${t('Check what you typed')}: ${error.detail}`;
    return error.detail;
}

export class ApiError extends Error {
    /** The HTTP status; 0 when there was no answer. */
    readonly status: number;
    /** The six-digit `status.code`. */
    readonly code: number;
    readonly errors: IErrorObject[];
    /** The attribute a validation error points at. */
    readonly field: string | null;
    /** The caller gave the request up: nobody waits for it, and there is nothing to tell the user. */
    readonly isAborted: boolean;

    constructor(status: number, body?: Partial<IErrorBody>, isAborted = false) {
        const first = body?.errors?.[0];
        super(messageFor(first, body?.status?.message ?? `HTTP ${status}`));
        this.name = 'ApiError';
        this.status = status;
        this.code = body?.status?.code ?? status * CODE_SPAN;
        this.errors = body?.errors ?? [];
        this.field = first?.source?.pointer?.replace('/data/attributes/', '') ?? null;
        this.isAborted = isAborted;
    }
}

/** Asked each time: a signal that was not aborted before a request may be after it. */
const isGivenUp = (signal: AbortSignal | undefined): boolean => signal?.aborted === true;

/** A request that got no answer, and why. */
const unanswered = (message: string, isAborted = false): ApiError =>
    new ApiError(0, { status: { code: 0, message } }, isAborted);

/** An answer that is not what was promised: nothing of it may be used. */
function unreadable(status: number): ApiError {
    const message = t('The answer of the server could not be read (HTTP {status})', { status });
    return new ApiError(status, { status: { code: status * CODE_SPAN, message } });
}

/** A resource object -> a plain record, the id beside the attributes, checked to be an `Item`. */
function itemOf<Item>(resource: IResource, isItem: Guard<Item>, { code }: IStatus): Item {
    const record: unknown = { ...resource.attributes, id: resource.id };
    if (!isItem(record)) throw unreadable(Math.floor(code / CODE_SPAN));
    return record;
}

/** The envelope an answer holds. An error status, or an answer of another shape, is an `ApiError`. */
async function envelopeOf<Data>(
    response: Response,
    isData: Guard<Data>,
): Promise<ISuccessBody<Data>> {
    const json: unknown = await response.json().catch(() => null);
    if (!response.ok) {
        throw isErrorBody(json) ? new ApiError(response.status, json) : unreadable(response.status);
    }
    if (!successBodyOf(isData)(json)) throw unreadable(response.status);
    return json;
}

export class ApiClient {
    readonly #options: IApiClientOptions;
    #renewing: Promise<boolean> | null = null;
    #hasEnded = false;
    #onSessionEnd: (() => void) | null = null;

    constructor(options: IApiClientOptions) {
        this.#options = options;
    }

    /**
     * `listener` is called when the server no longer knows who asks and the session could not be
     * renewed: once, until the server answers as to somebody again. The request that found out
     * still rejects, with an `ApiError` of status 401.
     */
    whenSessionEnds(listener: () => void): void {
        this.#onSessionEnd = listener;
    }

    #timeout(): AbortSignal {
        return AbortSignal.timeout(this.#options.timeoutMs ?? REQUEST_TIMEOUT_MS);
    }

    /**
     * Whether there is a session again. One renewal serves every request that waits for it, is
     * waited for no longer than an answer, and is not asked for again once the session has ended.
     */
    #isRenewed(): Promise<boolean> {
        const renew = this.#options.renewSession;
        if (renew === undefined || this.#hasEnded) return Promise.resolve(false);
        this.#renewing ??= answeredUnless(Promise.resolve().then(renew), this.#timeout())
            .then(
                () => true,
                () => false,
            )
            .finally(() => {
                this.#renewing = null;
            });
        return this.#renewing;
    }

    /** The server answered as to somebody: a session that had ended is there again. */
    #known(answer: Response): Response {
        if (answer.status !== HTTP_UNAUTHORIZED) this.#hasEnded = false;
        return answer;
    }

    #endSession(): void {
        if (this.#hasEnded) return;
        this.#hasEnded = true;
        this.#onSessionEnd?.();
    }

    /**
     * The answer as it came, whatever its status. A request that the server refuses because nobody
     * is signed in was not carried out, so it is sent again, once, when the session is renewed.
     */
    async #send(
        method: string,
        path: string,
        options: { query?: Query; body?: object; signal?: AbortSignal } = {},
    ): Promise<Response> {
        const answer = await this.#sendOnce(method, path, options);
        if (answer.status !== HTTP_UNAUTHORIZED) return this.#known(answer);
        if (!(await this.#isRenewed())) {
            this.#endSession();
            return answer;
        }
        const again = await this.#sendOnce(method, path, options);
        if (again.status === HTTP_UNAUTHORIZED) this.#endSession();
        return this.#known(again);
    }

    /** No answer at all is an `ApiError`. */
    async #sendOnce(
        method: string,
        path: string,
        { query = {}, body, signal }: { query?: Query; body?: object; signal?: AbortSignal } = {},
    ): Promise<Response> {
        if (isGivenUp(signal)) throw unanswered(t('The request was given up'), true);
        const params = new URLSearchParams();
        for (const [key, value] of Object.entries(query)) {
            for (const item of [value].flat()) {
                if (item !== undefined && item !== '') params.append(key, String(item));
            }
        }
        const search = params.size > 0 ? `?${params.toString()}` : '';
        const headers = {
            Accept: 'application/json',
            ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
            ...this.#options.headers?.(),
        };
        const timeout = this.#timeout();
        const either = signal === undefined ? timeout : AbortSignal.any([signal, timeout]);
        try {
            return await answeredUnless(
                this.#options.fetch(`${this.#options.baseUrl}${path}${search}`, {
                    method,
                    headers,
                    signal: either,
                    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
                }),
                either,
            );
        } catch {
            if (isGivenUp(signal)) throw unanswered(t('The request was given up'), true);
            if (timeout.aborted) throw unanswered(t('The server took too long to answer'));
            throw unanswered(t('Cannot reach the server'));
        }
    }

    async #request<Data>(
        method: string,
        path: string,
        isData: Guard<Data>,
        options: { query?: Query; body?: object; signal?: AbortSignal } = {},
    ): Promise<ISuccessBody<Data>> {
        return envelopeOf(await this.#send(method, path, options), isData);
    }

    /** The one record an answer holds. */
    async #record<Item>(
        method: string,
        path: string,
        isItem: Guard<Item>,
        options: { body?: object; signal?: AbortSignal } = {},
    ): Promise<Item> {
        const answer = await this.#request(method, path, isResource, options);
        return itemOf(answer.data, isItem, answer.status);
    }

    /** Every row of a list. The server sends ten unless asked, and may refuse `ignore_limit`. */
    async findAll<Item>(
        path: string,
        isItem: Guard<Item>,
        query: Query = {},
        { signal }: IReadOptions = {},
    ): Promise<Item[]> {
        const isList = listOf(isResource);
        const asked = signal === undefined ? {} : { signal };
        const first = await this.#request('GET', path, isList, {
            query: { ...query, ignore_limit: true },
            ...asked,
        });
        let rows = first.data;
        const { pagination } = first.meta;
        if (pagination !== undefined && rows.length < pagination.total) {
            rows = [];
            for (let page = 1; rows.length < pagination.total; page += 1) {
                const next = await this.#request('GET', path, isList, {
                    query: { ...query, page, limit: REQUEST_PAGE_SIZE },
                    ...asked,
                });
                if (next.data.length === 0) break;
                rows = [...rows, ...next.data];
            }
        }
        return rows.map((row) => itemOf(row, isItem, first.status));
    }

    /**
     * One page of a list, with the total of all that match. `query` takes `page` and `limit`; the
     * server sends ten rows unless `limit` says otherwise, and may send fewer than a large one asks.
     */
    async findPage<Item>(
        path: string,
        isItem: Guard<Item>,
        query: Query = {},
        { signal }: IReadOptions = {},
    ): Promise<IPagedRows<Item>> {
        const answer = await this.#request('GET', path, listOf(isResource), {
            query,
            ...(signal === undefined ? {} : { signal }),
        });
        const { pagination } = answer.meta;
        if (pagination === undefined) throw unreadable(Math.floor(answer.status.code / CODE_SPAN));
        return {
            rows: answer.data.map((row) => itemOf(row, isItem, answer.status)),
            pagination,
        };
    }

    findOne<Item>(path: string, isItem: Guard<Item>, { signal }: IReadOptions = {}): Promise<Item> {
        return this.#record('GET', path, isItem, signal === undefined ? {} : { signal });
    }

    create<Item>(path: string, isItem: Guard<Item>, dto: object): Promise<Item> {
        return this.#record('POST', path, isItem, { body: dto });
    }

    update<Item>(path: string, isItem: Guard<Item>, dto: object): Promise<Item> {
        return this.#record('PUT', path, isItem, { body: dto });
    }

    /**
     * A named action of one record, such as `/reservations/7/check-out`: what it writes, the server
     * writes as one or not at all. Resolves with the record as it is after. `refusalIn` reads why
     * the server refused.
     */
    act<Item>(path: string, isItem: Guard<Item>, body: object = {}): Promise<Item> {
        return this.#record('POST', path, isItem, { body });
    }

    /**
     * A presigned upload: ask where to put the file, send the bytes there, then create the record
     * that names it. `dto` is the rest of that record, such as what it belongs to.
     */
    async upload<Item>(
        path: string,
        isItem: Guard<Item>,
        file: File,
        dto: object = {},
    ): Promise<Item> {
        const about = { file_name: file.name, content_type: file.type, size: file.size };
        const ticket = await this.create(`${path}/presign`, isUploadTicket, { ...dto, ...about });
        let response: Response;
        try {
            // The URL is signed by itself: the client's own headers do not go with it. A large file
            // takes as long as it takes, so this one request is not timed.
            response = await this.#options.fetch(ticket.upload_url, {
                method: 'PUT',
                headers: { 'Content-Type': file.type },
                body: file,
            });
        } catch {
            throw unanswered(t('Cannot reach the server'));
        }
        if (!response.ok) throw new ApiError(response.status);
        const record = { ...dto, ...about, object_key: ticket.object_key };
        return this.create(path, isItem, record);
    }

    /** A short-lived link to a record's file. Ask when it is opened, never keep it. */
    async downloadUrl(path: string): Promise<string> {
        return (await this.findOne(`${path}/download-url`, isDownloadLink)).url;
    }

    async remove(path: string): Promise<void> {
        const response = await this.#send('DELETE', path);
        // A delete has nothing to tell: a server may well answer it with `204 No Content`.
        const text = await response
            .clone()
            .text()
            .catch(() => null);
        if (response.ok && text === '') return;
        await envelopeOf(response, isResource);
    }
}
