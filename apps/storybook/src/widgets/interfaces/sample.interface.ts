import type { CalendarColor } from '@dekui/desktop-shell';

export interface ISample {
    title: string;
    color: CalendarColor;
    /** Days after this week's Sunday. */
    day: number;
    /** Minutes after that day's midnight. */
    from: number;
    to: number;
    detail?: string;
}
