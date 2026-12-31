import { t } from '../../calendar.text.ts';
import { MAX_RULE_INTERVAL } from '../../domain/constants/recurrence.constants.ts';
import type { EventFormCode } from '../../domain/types/event-form-code.type.ts';

export const FORM_REFUSAL_TEXTS: Readonly<Record<EventFormCode, string>> = {
    END_NOT_AFTER_START: t('The end must come after the start'),
    BELOW_ONE: t('Type 1 or more'),
    ABOVE_LIMIT: t('Type {max} or less', { max: MAX_RULE_INTERVAL }),
    NO_WEEKDAY: t('Choose at least one day'),
    SERIES_ENDS_BEFORE_START: t('The series must end after it starts'),
};
