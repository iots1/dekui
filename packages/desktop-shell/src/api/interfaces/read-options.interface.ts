/** How one read is asked. */
export interface IReadOptions {
    /**
     * Gives the read up, as a page does when it closes. The read then rejects with an `ApiError`
     * whose `isAborted` is true: there is nothing to tell the user.
     */
    signal?: AbortSignal;
}
