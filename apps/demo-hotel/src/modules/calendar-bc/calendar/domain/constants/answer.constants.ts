import type { Answer } from '../types/answer.type.ts';

/** Every answer an attendee may have given. */
export const ANSWER_CODES: Readonly<Record<Answer, true>> = {
    NEEDS_ACTION: true,
    ACCEPTED: true,
    TENTATIVE: true,
    DECLINED: true,
};
