export interface IDifferingFile {
    path: string;
    /** What the new files take from it, as the generator would write it now. */
    needs: string[];
}
