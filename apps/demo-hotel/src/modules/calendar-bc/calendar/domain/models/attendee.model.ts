import { guardOf, isText, keyOf, type Guard } from '@dekui/desktop-shell';

import { ANSWER_CODES } from '../constants/answer.constants.ts';
import type { Answer } from '../types/answer.type.ts';

export interface IAttendee {
    name: string;
    response: Answer;
}

export const isAttendee: Guard<IAttendee> = guardOf<IAttendee>({
    name: isText,
    response: keyOf(ANSWER_CODES),
});
