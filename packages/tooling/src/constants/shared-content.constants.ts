/** What asks the server. Its answer is the data of some context. */
export const SERVER_NAMES: readonly string[] = ['ApiClient', 'fetch'];

/** The key of a record, such as `guest_id`: code that belongs to no context has no record. */
export const RECORD_KEY: RegExp = /^[a-z][a-z0-9]*(_[a-z0-9]+)+$/;

/** A stored status or code, such as 'DUE' or 'CHECKED_IN'. The keys 'F1' and 'D' are none. */
export const STORED_VALUE: RegExp = /^([A-Z]{3,}|[A-Z][A-Z0-9]*(_[A-Z0-9]+)+)$/;

export const RESOURCE_PATH: RegExp = /^\/[a-z]/;
