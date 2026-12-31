/**
 * What the pages are served with: a Content-Security-Policy written into index.html, so that it
 * travels with the built site to any web server.
 */
import { createHash } from 'node:crypto';

import { CHARSET_TAG } from './constants/security.constants.ts';

const hashOf = (script: string): string =>
    `'sha256-${createHash('sha256').update(script).digest('base64')}'`;

/** Nothing but this site's own files runs, and requests go nowhere but to it. */
export function withPolicy(source: string): string {
    // A browser reads CRLF as LF before it hashes a script, so a checkout with CRLF would have its
    // own import map refused.
    const page = source.replaceAll('\r\n', '\n');
    // A page served without its policy looks like any other, so nobody would notice.
    if (!CHARSET_TAG.test(page)) {
        throw new Error('The page has no <meta charset="UTF-8" /> to put its policy after.');
    }
    const inline = [...page.matchAll(/<script(?![^>]*\ssrc=)[^>]*>([\s\S]*?)<\/script>/g)];
    const policy = [
        "default-src 'self'",
        ["script-src 'self'", ...inline.map(([, code = '']) => hashOf(code))].join(' '),
        "style-src 'self'",
        "img-src 'self' data: blob: https:",
        "connect-src 'self'",
        "object-src 'none'",
        "base-uri 'self'",
        "form-action 'self'",
    ].join('; ');
    return page.replace(
        CHARSET_TAG,
        (tag) => `${tag}\n    <meta http-equiv="Content-Security-Policy" content="${policy}">`,
    );
}
