export interface ISessionChoiceStore {
    /** The id of the chosen session, or null when nobody chose. */
    load: () => string | null;
    save: (sessionId: string) => void;
}
