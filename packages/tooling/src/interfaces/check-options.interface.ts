export interface ICheckOptions {
    signal?: AbortSignal;
    /** The folder of the workspace. The one the command is started in, when left out. */
    root?: string;
    /** Another folder whose types are checked too: the application, for one of its contexts. */
    alsoTypesOf?: string;
}
