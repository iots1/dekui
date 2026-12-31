import { t } from '../../calendar.text.ts';
import type { Answer } from '../../domain/types/answer.type.ts';

export const ANSWERS: Readonly<Record<Answer, string>> = {
    ACCEPTED: t('Accepted'),
    TENTATIVE: t('Maybe'),
    DECLINED: t('Declined'),
    NEEDS_ACTION: t('No answer yet'),
};
