import { OPENABLE_PROTOCOLS, VISIBLE_CHARACTER } from './constants/url.constants.ts';

/**
 * Whether a link that came from outside may be opened. A relative link is read against `base`;
 * one that cannot be read, or says nothing, may not.
 */
export function isOpenableUrl(url: string, base: string): boolean {
    // The parser drops spaces and control characters, and would answer with `base` itself.
    if (!VISIBLE_CHARACTER.test(url)) return false;
    try {
        return OPENABLE_PROTOCOLS.includes(new URL(url, base).protocol);
    } catch {
        return false;
    }
}
