import type { IEnding } from '../interfaces/ending.interface.ts';
import type { ISettlement } from '../interfaces/settlement.interface.ts';

export type EndingOutcome =
    | { result: { ending: IEnding; settlement: ISettlement }; error?: undefined }
    | { result?: undefined; error: string };
