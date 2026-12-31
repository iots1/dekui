/**
 * What the modules answered, in their order. One that fails is reported and left out, so it does not
 * take the answers of the others with it.
 */
export async function answersOf<Answer>(
    asked: Promise<Answer>[],
    onError: (error: unknown) => void,
): Promise<Answer[]> {
    const settled = await Promise.allSettled(asked);
    return settled.flatMap((outcome) => {
        if (outcome.status === 'fulfilled') return [outcome.value];
        onError(outcome.reason);
        return [];
    });
}
