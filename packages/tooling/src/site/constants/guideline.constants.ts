export const GUIDELINE_PAGE = 'docs/developer-guideline.html';

/** What the page is published with in place of nothing: the files it refers to, by their path. */
export const FILES_SLOT = '<script type="application/json" id="files">{}</script>';

/** A sample shows the lines that matter: its file is not shown as well. */
export const SAMPLES: RegExp = /<figure.*?<\/figure>/gs;

/** Each way in which a text of the page refers to a file of the repository; the group is its path. */
export const FILE_REFERENCES: readonly RegExp[] = [
    /github\.com\/iots1\/dekui\/blob\/main\/([\w./-]+)"/g,
    /<code[^>]*>((?:apps|packages|docs|\.claude|\.github)\/[\w./-]*\.\w+)<\/code>/g,
];

/** Each file that the styles of the page load, however its address is written. */
export const STYLE_FILES: RegExp = /url\(\s*['"]?(?!#)/g;

/** A font of the kit, as the page names it: by its path from `docs/`, where the page stands. */
export const KIT_FONTS: RegExp =
    /url\((\.\.\/packages\/ui-framework\/assets\/fonts\/[\w-]+\.woff2)\)/g;
