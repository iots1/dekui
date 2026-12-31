/**
 * The shape of the rows the demo's mock keeps in the browser. Raise it when rows stored before would
 * no longer pass their guard: a field added that the guard requires, or one whose type changes. What
 * a visitor had entered is removed then, and the seed is read again.
 */
export const MOCK_DATA_VERSION = 1;
