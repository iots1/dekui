/** The script a page starts with, from the start of its line; the groups are its indent and its file. */
export const MODULE_SCRIPT: RegExp = /^([ \t]*)<script type="module" src="([^"]+)"/gm;

/** A path that stands in a link as it is: nothing in it ends the attribute or has to be escaped. */
export const PLAIN_PATH: RegExp = /^[\w./-]+$/;
