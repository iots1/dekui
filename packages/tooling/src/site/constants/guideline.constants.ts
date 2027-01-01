export const GUIDELINE_PAGE = 'docs/developer-guideline.html';

/** What the page is published with in place of nothing: the files it refers to, by their path. */
export const FILES_SLOT = '<script type="application/json" id="files">{}</script>';

/** Each way in which the page refers to a file of the repository; the group is its path. */
export const FILE_REFERENCES: readonly RegExp[] = [
    / data-source="([^"]+)"/g,
    /github\.com\/iots1\/dekui\/blob\/main\/([\w./-]+)"/g,
    /<code[^>]*>((?:apps|packages|docs|\.claude|\.github)\/[\w./-]*\.\w+)<\/code>/g,
];
