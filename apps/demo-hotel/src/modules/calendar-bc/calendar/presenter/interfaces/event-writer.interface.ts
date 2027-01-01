import type { IEventDraft } from '../../domain/interfaces/event-draft.interface.ts';
import type { ISeriesChange } from '../../domain/interfaces/series-change.interface.ts';
import type { ICalendarEvent } from '../../domain/models/calendar-event.model.ts';

/** What saving the form of an event writes through. */
export interface IEventWriter {
    create: (draft: IEventDraft) => Promise<ICalendarEvent>;
    changeOccurrence: (seriesId: string, change: ISeriesChange) => Promise<ICalendarEvent>;
}
