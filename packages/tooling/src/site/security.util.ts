/**
 * What the pages are served with: a Content-Security-Policy written into index.html, so that it
 * travels with the built site to any web server, and the headers only a server can send.
 */
import { createHash } from 'node:crypto';

/** Sent by serve.command.ts. Whoever hosts the built site has to send them too. */
export const SECURITY_HEADERS: Record<string, string> = {
    // Cannot be said in a <meta> tag.
    'Content-Security-Policy': "frame-ancestors 'none'",
    'X-Frame-Options': 'DENY',
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'no-referrer',
    'Cross-Origin-Opener-Policy': 'same-origin',
};

const hashOf = (script: string): string =>
    `'sha256-${createHash('sha256').update(script).digest('base64')}'`;

/** Nothing but this site's own files runs, and requests go nowhere but to it. */
export function withPolicy(page: string): string {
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
        '<meta charset="UTF-8">',
        `<meta charset="UTF-8">\n    <meta http-equiv="Content-Security-Policy" content="${policy}">`,
    );
}
