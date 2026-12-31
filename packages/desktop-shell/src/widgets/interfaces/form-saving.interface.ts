export interface IFormSaving<Values> {
    /** While true the form takes no second confirm and is not closed. */
    readonly isSaving: boolean;
    /** Saves, unless a save is under way or one has been written. */
    confirm: (values: Partial<Values>) => Promise<void>;
}
