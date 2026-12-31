/**
 * One read ahead of a dialog at a time. Pressed again while the server has not answered, a key
 * would open the dialog twice, and what it confirms would be written twice.
 */
import type { SingleRead } from './types/single-read.type.ts';

export function createSingleRead(): SingleRead {
    let isReading = false;
    return async <Answer>(read: () => Promise<Answer>): Promise<Answer | undefined> => {
        if (isReading) return undefined;
        isReading = true;
        try {
            return await read();
        } finally {
            isReading = false;
        }
    };
}
