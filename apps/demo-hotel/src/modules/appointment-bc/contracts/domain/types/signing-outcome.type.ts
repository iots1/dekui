import type { ISigning } from '../interfaces/signing.interface.ts';

export type SigningOutcome =
    { result: ISigning; error?: undefined } | { result?: undefined; error: string };
