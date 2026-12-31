/** Runs each piece of work after the one before it has ended, however that ended. */
export type MockQueue = <Result>(work: () => Promise<Result>) => Promise<Result>;
