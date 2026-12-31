import { t } from '../../contracts.text.ts';
import type { ContractStatus } from '../types/contract-status.type.ts';

export const STATUS_LABELS: Readonly<Record<ContractStatus, string>> = {
    DRAFT: t('Draft'),
    SIGNED: t('Signed'),
    ENDED: t('Ended'),
};
