/** What only a server can send: serve.command.ts does. Whoever hosts the built site has to as well. */
export const SECURITY_HEADERS: Readonly<Record<string, string>> = {
    // Cannot be said in a <meta> tag.
    'Content-Security-Policy': "frame-ancestors 'none'",
    'X-Frame-Options': 'DENY',
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'no-referrer',
    'Cross-Origin-Opener-Policy': 'same-origin',
};

/** Where the policy of a page goes: before anything it could be meant to stop. */
export const CHARSET_TAG: RegExp = /<meta charset="UTF-8"\s*\/?>/;
