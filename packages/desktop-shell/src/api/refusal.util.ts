/** Why a server refused, for the application to put in its own words. */
import type { Guard } from '../utils/types/guard.type.ts';
import { ApiError } from './api-client.service.ts';

/**
 * The refusal of a rule that a failed request carries: its code, with what the words for it need,
 * checked by `isRefusal`. Null for any other failure.
 */
export function refusalIn<Refusal>(error: unknown, isRefusal: Guard<Refusal>): Refusal | null {
    if (!(error instanceof ApiError)) return null;
    const [first] = error.errors;
    if (first === undefined) return null;
    const refusal: unknown = { ...first.meta, code: first.code };
    return isRefusal(refusal) ? refusal : null;
}
