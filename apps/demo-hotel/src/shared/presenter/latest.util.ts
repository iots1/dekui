/** Which answer is stale: all but the one to the latest question. */
import type { ILatest } from './interfaces/latest.interface.ts';

export function createLatest(): ILatest {
    let asked = 0;
    return {
        ask(): () => boolean {
            asked += 1;
            const question = asked;
            return () => question === asked;
        },
        drop(): void {
            asked += 1;
        },
    };
}
