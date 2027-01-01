/** Of the hash, what names the folder: 16 hex digits tell any two builds apart. */
export const FOLDER_NAME_LENGTH = 16;

/** The folder while it is filled: it has no name until all it holds is there. */
export const UNNAMED_FOLDER = 'unnamed';

/** Each `href` and `src` of a page, however it is written. `PAGE_LINK` reads those in double quotes. */
export const LINK_ATTRIBUTE: RegExp = /\s(?:href|src)\s*=/g;

/** In an import map, the file that a name stands for: what follows the colon. */
export const IMPORT_MAP_FILE: RegExp = /(:\s*")([^"]+)(")/g;
