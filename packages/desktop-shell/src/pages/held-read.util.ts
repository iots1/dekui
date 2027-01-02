/**
 * A read ahead of a dialog, a form or a menu: the keyboard is held until the answer is there, so
 * nothing typed meanwhile reaches the page, and one read is on the way at a time.
 */
import { holdKeyboard } from '../widgets/busy.component.ts';
import { createSingleRead } from './single-read.util.ts';
import type { HeldRead } from './types/held-read.type.ts';
import type { KeyboardHold } from './types/keyboard-hold.type.ts';

export function createHeldRead(hold: KeyboardHold = holdKeyboard): HeldRead {
    const reading = createSingleRead();
    return async <Answer>(read: () => Promise<Answer>) =>
        (await reading(() => hold(read()))) ?? undefined;
}
