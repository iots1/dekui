export const SHELL_PACKAGE = '@dekui/desktop-shell';

export const PURE_SHELL_NAMES: readonly string[] = [
    'DAY_MINUTES',
    'HOUR_MINUTES',
    'LOCALE_TAGS',
    'WEEK_DAYS',
    'addDays',
    'addMinutes',
    'addMonths',
    'atOf',
    'createTranslator',
    'dayOf',
    'daysBetween',
    'daysOf',
    'formatDate',
    'formatDateLong',
    'formatWeekday',
    'guardOf',
    'isFlag',
    'isLocalizedText',
    'isNumber',
    'isText',
    'joinFacts',
    'keyOf',
    'listOf',
    'locale',
    'localized',
    'minutesBetween',
    'monthStart',
    'nullOr',
    'parseDate',
    'parseTime',
    'timeOf',
    'todayIso',
    'undefinedOr',
    'weekStart',
    'weekdayIndex',
];

/** What fetches or stands in for the server. The entry point hands a client to the modules. */
export const WIRING_SHELL_NAMES: readonly string[] = [
    'ApiClient',
    'buildServices',
    'createMockFetch',
    'seedFrom',
    'startDesktop',
];

export const CONTEXT_TYPES: readonly string[] = ['IApp', 'IPageContext', 'Services'];

/** The classes of an application: what is built once, in a manifest, and given to who uses it. */
export const SERVICE_CLASS: RegExp = /(?:Service|Repository)$/;

/**
 * The desktop builds the services, and needs to know who is signed in before it starts. So the entry
 * point builds the repository of the session's module for that one question, and no other.
 */
export const ENTRY_FILE = 'main.entry.ts';
export const SESSION_UNIT = 'auth-bc/session';
