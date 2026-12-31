import { LOCAL_HOST } from './constants/serve.constants.ts';

/**
 * Whether a Host header names this computer. A web page that points its own domain at 127.0.0.1
 * (DNS rebinding) still sends that domain, and so is told apart from the developer's own pages.
 */
export function isLocalHost(host: string | undefined): boolean {
    return host !== undefined && LOCAL_HOST.test(host);
}
