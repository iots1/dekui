/**
 * Writes what a form holds. It resolves with what was saved, or with null when nothing was written
 * and the form is to be left as it is, such as when a question it asked was answered "not yet".
 * A refusal is thrown: an `ApiError`, or an `Error` whose message is what the person is told.
 */
export type FormSave<Values, Saved> = (values: Partial<Values>) => Promise<Saved | null>;
