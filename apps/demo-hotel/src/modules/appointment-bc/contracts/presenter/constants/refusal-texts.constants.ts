import { t } from '../../contracts.text.ts';
import type { EndingRefusal } from '../../domain/types/ending-refusal.type.ts';
import type { TermsCode } from '../../domain/types/terms-code.type.ts';

export const TERMS_TEXTS: Readonly<Record<TermsCode, string>> = {
    UNDER_ONE_MONTH: t('A contract is at least one month'),
    LEASE_NEEDS_REGISTRATION: t('A lease over 3 years must be registered'),
    NO_RENT: t('The rent is more than zero'),
    NEGATIVE_AMOUNT: t('An amount cannot be below zero'),
    TOO_MUCH_UP_FRONT: t('Deposit and advance rent are at most 3 months of rent'),
    DUE_DAY_OUT_OF_RANGE: t('The due day is from the 4th to the 28th'),
};

export const ENDING_TEXTS: Readonly<Record<EndingRefusal['code'], string>> = {
    NOT_SIGNED: t('Only a signed contract can be ended'),
    NOTICE_IN_FUTURE: t('Notice cannot be dated after today'),
    ENDS_BEFORE_START: t('The contract has not started by then'),
    ENDS_AFTER_TERM: t('Staying past the term is a renewal, not an ending'),
    ENDS_BEFORE_NOTICE: t('The room is handed back on or after the day of the notice'),
    TERM_NOT_OVER: t('The term is not over by then'),
    NEGATIVE_AMOUNT: t('An amount cannot be below zero'),
};
