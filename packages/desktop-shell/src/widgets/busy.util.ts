/** What happens between the keyboard being held and what was waited for arriving. No DOM. */
import type { IHeldAnswer } from './interfaces/held-answer.interface.ts';
import type { IHold } from './interfaces/hold.interface.ts';

/**
 * Whichever comes first: the answer, which ends the hold, or the user giving up, after which what
 * arrives is dropped, a failure too.
 */
export async function answerUnlessGivenUp<Value>(
    work: Promise<Value>,
    { ended, release }: IHold,
): Promise<IHeldAnswer<Value> | null> {
    try {
        return await Promise.race([work.then((value) => ({ value })), ended.then(() => null)]);
    } finally {
        release();
    }
}
