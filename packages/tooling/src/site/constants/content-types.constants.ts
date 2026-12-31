export const SCRIPT_CONTENT_TYPE = 'text/javascript; charset=utf-8';

export const CONTENT_TYPES: Readonly<Record<string, string>> = {
    '.html': 'text/html; charset=utf-8',
    '.js': SCRIPT_CONTENT_TYPE,
    '.ts': SCRIPT_CONTENT_TYPE,
    '.css': 'text/css; charset=utf-8',
    '.json': 'application/json; charset=utf-8',
    '.svg': 'image/svg+xml',
    '.webmanifest': 'application/manifest+json',
};
