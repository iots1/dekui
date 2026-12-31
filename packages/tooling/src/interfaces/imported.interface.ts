export interface IImported {
    from: string;
    /** Values taken at run time; empty for `import type`, `WHOLE_MODULE` among them for all. */
    values: string[];
    names: string[];
}
