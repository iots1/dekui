/**
 * What the server sends: a JSON:API style envelope. `status.code` is the HTTP status × 1000 plus a
 * serial, and there is `data` or `errors`, never both.
 */
export interface IStatus {
    code: number;
    message: string;
}
