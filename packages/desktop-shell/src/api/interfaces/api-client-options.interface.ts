import type { Fetch } from '../types/fetch.type.ts';

export interface IApiClientOptions {
    /** Before every path: '/api', or 'https://example.com/inventory'. */
    baseUrl: string;
    fetch: Fetch;
    /** Sent with every request, such as an Authorization header. */
    headers?: () => Record<string, string>;
}
