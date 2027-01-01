export interface IImported {
    from: string;
    /** Values taken at run time; empty for `import type`, `WHOLE_MODULE` among them for all. */
    values: string[];
    names: string[];
    /** An `import()`: its file is asked for when that line runs, not with the file that holds it. */
    isOnDemand: boolean;
}
