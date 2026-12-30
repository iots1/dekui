import type { CalendarColor } from '../../../../../packages/desktop-shell/src/widgets/types/calendar-color.type.ts';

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
