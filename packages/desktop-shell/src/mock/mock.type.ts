/** A table of the pretend backend. */
export interface MockRow {
    id: string;
    [column: string]: unknown;
}

export interface MockResource {
    /** Plural kebab-case: the path and the JSON:API `type`. */
    type: string;
    /** Columns a body may set. Others are dropped, as a whitelisting pipe does. */
    columns: string[];
    required?: string[];
    unique?: string[];
    /** The rows to start with. Asked for only while nothing is stored. */
    seed?: () => Promise<unknown>;
}
