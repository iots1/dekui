/** The one way to the server. Hand it the mock's fetch, or the browser's for a real backend. */
import { t } from '../i18n/shell.text.ts';
import { REQUEST_PAGE_SIZE } from './constants/paging.constants.ts';
import { CODE_SPAN } from './constants/status-code.constants.ts';
import type { IApiClientOptions } from './interfaces/api-client-options.interface.ts';
import type { IErrorBody } from './interfaces/error-body.interface.ts';
import type { IErrorObject } from './interfaces/error-object.interface.ts';
import type { IPagination } from './interfaces/pagination.interface.ts';
import type { IResource } from './interfaces/resource.interface.ts';
import type { ISuccessBody } from './interfaces/success-body.interface.ts';
import type { Query } from './types/query.type.ts';

/** What the person at the screen is told. `detail` stays as the server wrote it. */
function messageFor(error: IErrorObject | undefined, fallback: string): string {
    if (error === undefined) return fallback;
    if (error.code === 'NOT_FOUND') return t('Record not found');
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

    constructor(status: number, body?: Partial<IErrorBody>) {
        const first = body?.errors?.[0];
        super(messageFor(first, body?.status?.message ?? `HTTP ${status}`));
        this.name = 'ApiError';
        this.status = status;
        this.code = body?.status?.code ?? status * CODE_SPAN;
        this.errors = body?.errors ?? [];
        this.field = first?.source?.pointer?.replace('/data/attributes/', '') ?? null;
    }
}

/** A resource object -> a plain record: the id beside the attributes. */
const recordOf = ({ id, attributes }: IResource): unknown => ({ id, ...attributes });

export class ApiClient {
    readonly #options: IApiClientOptions;

    constructor(options: IApiClientOptions) {
        this.#options = options;
    }

    async #request<Data>(
        method: string,
        path: string,
        { query = {}, body }: { query?: Query; body?: object } = {},
    ): Promise<ISuccessBody<Data>> {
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
        let response: Response;
        try {
            response = await this.#options.fetch(`${this.#options.baseUrl}${path}${search}`, {
                method,
                headers,
                ...(body === undefined ? {} : { body: JSON.stringify(body) }),
            });
        } catch {
            throw new ApiError(0, {
                status: { code: 0, message: t('Cannot reach the server') },
            });
        }
        const json: unknown = await response.json().catch(() => ({}));
        if (!response.ok) throw new ApiError(response.status, json as Partial<IErrorBody>);
        return json as ISuccessBody<Data>;
    }

    /** Every row of a list. The server sends ten unless asked, and may refuse `ignore_limit`. */
    async findAll<Item>(path: string, query: Query = {}): Promise<Item[]> {
        const first = await this.#request<IResource[]>('GET', path, {
            query: { ...query, ignore_limit: true },
        });
        let rows = first.data;
        const pagination: IPagination | undefined = first.meta.pagination;
        if (pagination !== undefined && rows.length < pagination.total) {
            rows = [];
            for (let page = 1; rows.length < pagination.total; page += 1) {
                const next = await this.#request<IResource[]>('GET', path, {
                    query: { ...query, page, limit: REQUEST_PAGE_SIZE },
                });
                if (next.data.length === 0) break;
                rows = [...rows, ...next.data];
            }
        }
        return rows.map((row) => recordOf(row) as Item);
    }

    async findOne<Item>(path: string): Promise<Item> {
        return recordOf((await this.#request<IResource>('GET', path)).data) as Item;
    }

    async create<Item>(path: string, dto: object): Promise<Item> {
        return recordOf((await this.#request<IResource>('POST', path, { body: dto })).data) as Item;
    }

    async update<Item>(path: string, dto: object): Promise<Item> {
        return recordOf((await this.#request<IResource>('PUT', path, { body: dto })).data) as Item;
    }

    /**
     * A presigned upload: ask where to put the file, send the bytes there, then create the record
     * that names it. `dto` is the rest of that record, such as what it belongs to.
     */
    async upload<Item>(path: string, file: File, dto: object = {}): Promise<Item> {
        const about = { file_name: file.name, content_type: file.type, size: file.size };
        const ticket = await this.create<{ upload_url: string; object_key: string }>(
            `${path}/presign`,
            { ...dto, ...about },
        );
        let response: Response;
        try {
            // The URL is signed by itself: the client's own headers do not go with it.
            response = await this.#options.fetch(ticket.upload_url, {
                method: 'PUT',
                headers: { 'Content-Type': file.type },
                body: file,
            });
        } catch {
            throw new ApiError(0, { status: { code: 0, message: t('Cannot reach the server') } });
        }
        if (!response.ok) throw new ApiError(response.status);
        return this.create<Item>(path, { ...dto, ...about, object_key: ticket.object_key });
    }

    /** A short-lived link to a record's file. Ask when it is opened, never keep it. */
    async downloadUrl(path: string): Promise<string> {
        return (await this.findOne<{ url: string }>(`${path}/download-url`)).url;
    }

    async remove(path: string): Promise<void> {
        await this.#request<IResource>('DELETE', path);
    }
}
