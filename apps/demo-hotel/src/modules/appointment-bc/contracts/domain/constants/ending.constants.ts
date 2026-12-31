import { t } from '../../contracts.text.ts';
import type { EndedBy } from '../types/ended-by.type.ts';

export const ENDED_BY_LABELS: Readonly<Record<EndedBy, string>> = {
    TENANT: t('The tenant leaves'),
    LESSOR: t('The lessor ends it'),
    TERM: t('The term is over'),
};

/** Days the deposit may take to come back, without and with damage taken from it. */
export const DEPOSIT_RETURN_DAYS = { clean: 7, damaged: 14 } as const;
export const PREPAID_REFUND_DAYS = 7;
/** The notice the standard contract asks of a tenant. */
export const NOTICE_DAYS = 30;
