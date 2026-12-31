/** What a calendar reads as the days on screen change. Only the latest answer is shown. */
import { createLatest } from '../../../../shared/presenter/latest.util.ts';
import type { IDays } from './interfaces/days.interface.ts';
import type { IRangeReaderOptions } from './interfaces/range-reader-options.interface.ts';
import type { IRangeReader } from './interfaces/range-reader.interface.ts';

/**
 * Whether what was read for `read` is all there is on `days`. A part of it is not shown: the
 * list view puts its cursor on the first row it is given, which must be the first there is.
 */
export const covers = (read: IDays, days: IDays): boolean =>
    read.from <= days.from && days.to <= read.to;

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
