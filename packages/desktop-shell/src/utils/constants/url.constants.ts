/** The only links that are opened: `javascript:` and `data:` would run what a server wrote. */
export const OPENABLE_PROTOCOLS: readonly string[] = ['https:', 'http:', 'blob:'];

/** Anything but a space or a control character: what a link needs at least one of. */
export const VISIBLE_CHARACTER: RegExp = /[^\s\p{Cc}]/u;
