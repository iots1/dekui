/** What a page loads by itself: the value of each `href` and `src`. */
export const PAGE_LINK: RegExp = /\s(?:href|src)="([^"]+)"/g;

export const IMPORT_MAP: RegExp = /<script type="importmap">([\s\S]*?)<\/script>/;

/** An address that is not a file of the site: `https:`, `data:`, `//host`, `#top`. */
export const ELSEWHERE: RegExp = /^([a-z][a-z\d+.-]*:|\/\/|#)/i;
