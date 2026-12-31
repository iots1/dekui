/** What of a plan tells how a file of the application is now. */
export interface IPlanReader {
    exists: (path: string) => boolean;
    read: (path: string) => Promise<string>;
}
