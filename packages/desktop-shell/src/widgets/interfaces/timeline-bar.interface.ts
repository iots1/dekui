import type { ITimelineSpan } from './timeline-span.interface.ts';

export interface ITimelineBar extends ITimelineSpan {
    id: string;
    label: string;
    tone: 'accent' | 'primary' | 'muted' | 'warning';
    canMove?: boolean;
    canResize?: boolean;
}
