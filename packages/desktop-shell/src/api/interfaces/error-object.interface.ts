export interface IErrorObject {
    /** What is wrong, for a program: VALIDATION_ERROR, NOT_FOUND, 23505. */
    code: string;
    title: string;
    detail: string;
    source?: { pointer?: string; parameter?: string };
    /** What the words for `code` need, such as the number of a room. */
    meta?: Record<string, unknown>;
}
