import type { MockQueue } from './types/mock-queue.type.ts';

export function createQueue(): MockQueue {
    let last: Promise<unknown> = Promise.resolve();
    return <Result>(work: () => Promise<Result>): Promise<Result> => {
        const next = last.then(work);
        last = next.catch(() => undefined);
        return next;
    };
}
