/** A part of an application that is a workspace of its own: a context, shared/, operations/ or mock/. */
export interface IWorkspaceOptions {
    app: string;
    name: string;
    /** From the folder of the application. */
    folder: string;
    /** Other parts of the application it uses, by name. */
    uses: string[];
    /** The same, for its tests only. */
    testUses: string[];
}
