export interface IImported {
    from: string;
    /** Values taken at run time; empty for `import type`. */
    values: string[];
    names: string[];
}
