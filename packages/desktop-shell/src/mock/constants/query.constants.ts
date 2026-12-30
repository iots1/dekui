export const DEFAULT_LIMIT = 10;
/** More than this is refused. */
export const MAX_LIMIT = 2000;
/** More than this is cut short, and flagged. */
export const CAP_LIMIT = 500;
export const MAX_PAGE = 10000;
export const IGNORE_LIMIT_CAP = 5000;
export const KNOWN_PARAMETERS: readonly string[] = [
    'page',
    'offset',
    'limit',
    'sort',
    's',
    'filter',
    'or',
    'fields',
    'exclude_ids',
    'timezone',
    'ignore_limit',
    'get_count_only',
];
