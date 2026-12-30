export interface ILinks {
    /** The link to a stored file, the same one every time it is asked for. */
    to: (key: string, file: Blob) => string;
    drop: (key: string) => void;
}
