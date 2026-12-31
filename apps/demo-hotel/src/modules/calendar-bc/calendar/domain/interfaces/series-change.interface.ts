import type { IEventDraft } from './event-draft.interface.ts';
import type { ISeriesRemoval } from './series-removal.interface.ts';

/** Which occurrences are changed, and the occurrence as it should be. */
export interface ISeriesChange extends ISeriesRemoval {
    draft: IEventDraft;
}
