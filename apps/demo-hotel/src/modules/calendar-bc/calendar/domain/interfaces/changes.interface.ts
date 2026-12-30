import type { IEventDraft } from './event-draft.interface.ts';

export interface IChanges {
    create: IEventDraft[];
    update: { id: string; draft: IEventDraft }[];
    remove: string[];
}
