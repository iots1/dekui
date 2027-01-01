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
    /**
     * Gets the session going again when the server answers that nobody is signed in (401), or
     * rejects. The request is then sent once more; requests refused together share one call. It
     * asks the server by itself: through this client it would wait for its own answer.
     */
    renewSession?: () => Promise<void>;
}
