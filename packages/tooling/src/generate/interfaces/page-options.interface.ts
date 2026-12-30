export interface IPageOptions {
    app?: string | undefined;
    title?: string | undefined;
    record?: string | undefined;
    /** The title in Thai; the English one stands in until it is given. */
    titleTh?: string | undefined;
    /** Only a view and a presenter: the page shows data the application already has. */
    isBlank?: boolean | undefined;
    /** The bounded context of a module that is not there yet. */
    context?: string | undefined;
}
