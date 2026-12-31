/** What a calendar reads as the days on screen change. Only the latest answer is shown. */
import { createLatest } from '../../../../shared/presenter/latest.util.ts';
import type { IDays } from './interfaces/days.interface.ts';
import type { IRangeReaderOptions } from './interfaces/range-reader-options.interface.ts';
import type { IRangeReader } from './interfaces/range-reader.interface.ts';

/** The days that both have, or null. What was read for one is complete for these of the other. */
export function commonDays(some: IDays, others: IDays): IDays | null {
    const from = some.from > others.from ? some.from : others.from;
    const to = some.to < others.to ? some.to : others.to;
    return from < to ? { from, to } : null;
}

export function createRangeReader<Answer>({
    read,
    show,
    onError,
}: IRangeReaderOptions<Answer>): IRangeReader {
    const questions = createLatest();
    let asked: IDays | null = null;
    let pending: Promise<void> = Promise.resolve();

    async function answer(days: IDays): Promise<void> {
        const isLatest = questions.ask();
        let found: Answer;
        try {
            found = await read(days);
        } catch (error) {
            if (!isLatest()) return;
            // The next drawing asks again.
            asked = null;
            onError(error);
            return;
        }
        if (isLatest()) show(found, days);
    }

    return {
        ask(days): void {
            if (asked?.from === days.from && asked.to === days.to) return;
            asked = days;
            pending = answer(days);
        },
        forget(): void {
            asked = null;
        },
        settled: () => pending,
    };
}
