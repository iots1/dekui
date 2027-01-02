import type { IHeldAnswer } from '../../widgets/interfaces/held-answer.interface.ts';

/** -> the answer, or undefined: the user gave up, or an earlier read is still on its way. */
export type HeldRead = <Answer>(
    read: () => Promise<Answer>,
) => Promise<IHeldAnswer<Answer> | undefined>;
