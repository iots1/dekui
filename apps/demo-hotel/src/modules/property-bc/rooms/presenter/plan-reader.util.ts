/** Reads the room plan. An answer that a newer question has overtaken is dropped. */
import { createLatest } from '../../../../shared/presenter/latest.util.ts';
import type { IPlanReaderOptions } from './interfaces/plan-reader-options.interface.ts';

export function createPlanReader({ read, show, onError }: IPlanReaderOptions): () => Promise<void> {
    const questions = createLatest();
    return async () => {
        const isLatest = questions.ask();
        try {
            const plan = await read();
            if (isLatest()) show(plan);
        } catch (error) {
            if (isLatest()) onError(error);
        }
    };
}
