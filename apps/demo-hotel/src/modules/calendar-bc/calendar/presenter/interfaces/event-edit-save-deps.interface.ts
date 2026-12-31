import type { ICalendarEvent } from '../../domain/interfaces/calendar-event.interface.ts';
import type { IEventDraft } from '../../domain/interfaces/event-draft.interface.ts';
import type { IOccurrence } from '../../domain/interfaces/occurrence.interface.ts';
import type { Scope } from '../../domain/types/scope.type.ts';
import type { IEventWriter } from './event-writer.interface.ts';

/** What saving the form of an event that is there asks. */
export interface IEventEditSaveDeps {
    calendar: IEventWriter & {
        findChangesOf: (seriesId: string) => Promise<ICalendarEvent[]>;
    };
    occurrence: IOccurrence;
    /** The occurrence as it was shown in the form. */
    before: IEventDraft;
    /** Which of a series is meant; null to go back to the form. */
    askScope: (canBeAlone: boolean) => Promise<Scope | null>;
}
