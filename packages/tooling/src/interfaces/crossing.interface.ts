/** An import from one context, or module, into another. */
export interface ICrossing {
    file: string;
    /** As it is written in the import. */
    from: string;
    owner: string;
    used: string;
}
