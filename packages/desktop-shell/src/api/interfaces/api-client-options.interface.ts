import type { Fetch } from '../types/fetch.type.ts';

export interface IApiClientOptions {
    /** Before every path: '/api', or 'https://example.com/inventory'. */
    baseUrl: string;
    fetch: Fetch;
    /** Sent with every request, such as an Authorization header. */
    headers?: () => Record<string, string>;
    /**
     * How long an answer is waited for, 30 seconds unless said. A write that runs out of it may
     * still have been done: the page reads again. The bytes of an upload are not timed.
     */
    timeoutMs?: number;
}
