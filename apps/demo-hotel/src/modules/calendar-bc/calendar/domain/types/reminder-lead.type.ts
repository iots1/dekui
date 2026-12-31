/** How long before the start a reminder comes, as it is told: an hour and a day by their name. */
export type ReminderLead =
    { code: 'AT_START' | 'ONE_HOUR' | 'ONE_DAY' } | { code: 'MINUTES'; count: number };
