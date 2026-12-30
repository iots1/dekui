/**
 * What the server sends: a JSON:API style envelope. `status.code` is the HTTP status × 1000 plus a
 * serial, and there is `data` or `errors`, never both.
 */
export interface Status {
    code: number;
    message: string;
}

export interface ErrorObject {
    /** What is wrong, for a program: VALIDATION_ERROR, NOT_FOUND, 23505. */
    code: string;
    title: string;
    detail: string;
    source?: { pointer?: string; parameter?: string };
}

export interface Pagination {
    page: number;
    page_size: number;
    total: number;
    total_records: number;
    total_pages: number;
    /** True when the limit was cut short: ask for the next pages. */
    is_large_dataset?: boolean;
}

export interface Resource {
    type: string;
    id: string;
    /** snake_case; a bilingual column pair arrives as one { th, en }. */
    attributes: Record<string, unknown>;
}

export interface Meta {
    timestamp: string;
    pagination?: Pagination;
    warnings?: { code: string; detail: string }[];
}

export interface Links {
    self: string;
    first?: string;
    last?: string;
    prev?: string;
    next?: string;
}

export interface SuccessBody<Data = Resource | Resource[]> {
    status: Status;
    data: Data;
    meta: Meta;
    links: Links;
}

export interface ErrorBody {
    status: Status;
    errors: ErrorObject[];
    meta: Meta;
}

export type Fetch = (url: string, init: RequestInit) => Promise<Response>;
