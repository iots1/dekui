/** Questions whose answers come in any order, of which only the last one asked counts. */
export interface ILatest {
    /** Starts a question. What it returns says whether it is still the latest one. */
    ask: () => () => boolean;
    /** The answers that are on their way are not wanted any more. */
    drop: () => void;
}
