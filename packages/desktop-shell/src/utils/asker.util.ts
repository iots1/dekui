import type { IAsker } from './interfaces/asker.interface.ts';

/**
 * `read` is handed a signal that gives the question up: it hands the signal to every request that
 * it makes, so a letter typed meanwhile ends the requests of the letter before it.
 */
export function createAsker<Question, Answer>(
    read: (question: Question, signal: AbortSignal) => Promise<Answer>,
): IAsker<Question, Answer> {
    let asking: AbortController | undefined;
    return {
        async ask(question): Promise<Answer | undefined> {
            asking?.abort();
            const mine = new AbortController();
            asking = mine;
            try {
                const answer = await read(question, mine.signal);
                return mine.signal.aborted ? undefined : answer;
            } catch (error) {
                // A request that was given up fails, and that is no failure to tell of.
                if (mine.signal.aborted) return undefined;
                throw error;
            }
        },
        drop(): void {
            asking?.abort();
        },
    };
}
