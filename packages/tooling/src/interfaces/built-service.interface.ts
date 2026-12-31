export interface IBuiltService {
    /** The class as the file that declares it names it. */
    name: string;
    /** What it is imported from, or null. */
    from: string | null;
}
