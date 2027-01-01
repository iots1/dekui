/**
 * What the modules answered, in their order. One that fails is reported and left out, so it does not
 * take the answers of the others with it. A failure after `signal` has given the question up is not
 * reported: nobody waits for that answer.
 */
export async function answersOf<Answer>(
    asked: Promise<Answer>[],
    onError: (error: unknown) => void,
    signal?: AbortSignal,
): Promise<Answer[]> {
    const settled = await Promise.allSettled(asked);
    return settled.flatMap((outcome) => {
        if (outcome.status === 'fulfilled') return [outcome.value];
        if (signal?.aborted !== true) onError(outcome.reason);
        return [];
    });
}
