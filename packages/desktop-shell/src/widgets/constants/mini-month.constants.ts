import { WEEK_DAYS } from '../../utils/constants/time.constants.ts';

export const ARROW_DAY_STEPS: Readonly<Record<string, number>> = {
    ArrowLeft: -1,
    ArrowRight: 1,
    ArrowUp: -WEEK_DAYS,
    ArrowDown: WEEK_DAYS,
};
export const PAGE_MONTH_STEPS: Readonly<Record<string, number>> = { PageUp: -1, PageDown: 1 };
