/** Where a file below src/ stands: in a module or in shared/, and in which folder of it. */
export interface IPlace {
    /** 'shared', or '<context>-bc/<module>'; empty elsewhere. */
    unit: string;
    /** The layer, or the file itself when it stands beside the layers. */
    folder: string | undefined;
}
