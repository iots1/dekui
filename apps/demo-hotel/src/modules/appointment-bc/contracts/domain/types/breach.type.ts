/** Why a tenant had no right to leave early. */
export type Breach =
    { code: 'UNDER_HALF_TERM' | 'MONEY_OWED' } | { code: 'SHORT_NOTICE'; days: number };
