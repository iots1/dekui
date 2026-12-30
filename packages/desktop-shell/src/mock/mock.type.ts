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
    /**
     * Rows that name an uploaded file: adds POST /<type>/presign and GET /<type>/:id/download-url.
     * The columns must include `object_key`, `content_type` and `size`.
     */
    holdsFiles?: boolean;
    /** The rows to start with. Asked for only while nothing is stored. */
    seed?: () => Promise<unknown>;
}
