import type { IPageContext } from '../core/interfaces/page-context.interface.ts';
import { messageOf } from '../utils/error.util.ts';

/**
 * What a lookup field is given for the words typed into it. A read that fails is told, and finds
 * nothing, so the field can be typed in again. One that fails after `signal` gave it up, as the
 * next letter does, is told to nobody: hand the same signal to the requests of `read`.
 */
export async function readLookup<Item>(
    ctx: Pick<IPageContext, 'toast'>,
    signal: AbortSignal,
    read: () => Promise<Item[]>,
): Promise<Item[]> {
    try {
        return await read();
    } catch (error) {
        if (!signal.aborted) ctx.toast(messageOf(error), 'error');
        return [];
    }
}
