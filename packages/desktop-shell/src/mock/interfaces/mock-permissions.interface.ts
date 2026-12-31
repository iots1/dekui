import type { MockRule } from '../types/mock-rule.type.ts';

/** What each request of a table needs. An action that is left out is closed. */
export interface IMockPermissions {
    /** The list and one row. */
    read?: MockRule;
    /** A new row, and the ticket to upload its file. */
    create?: MockRule;
    update?: MockRule;
    delete?: MockRule;
    /** The link to the file of a row. */
    download?: MockRule;
}
