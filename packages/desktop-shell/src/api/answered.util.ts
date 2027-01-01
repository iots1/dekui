/**
 * The answer, unless `signal` gives up first. It does not wait for a `fetch` that takes no notice
 * of its signal, as a pretend server may.
 */
export async function answeredUnless<Answer>(
    asking: Promise<Answer>,
    signal: AbortSignal,
): Promise<Answer> {
    // Taken off again once there is an answer: a page gives one signal to every read it makes.
    const listening = new AbortController();
    const givenUp = new Promise<never>((_resolve, reject) => {
        const stop = (): void => {
            reject(new Error('The request was given up'));
        };
        if (signal.aborted) stop();
        else signal.addEventListener('abort', stop, { once: true, signal: listening.signal });
    });
    try {
        return await Promise.race([asking, givenUp]);
    } finally {
        listening.abort();
    }
}
