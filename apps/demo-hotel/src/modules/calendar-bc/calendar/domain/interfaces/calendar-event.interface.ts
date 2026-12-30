import type { ILocalizedText } from '@dekui/desktop-shell';

import type { IEventDraft } from './event-draft.interface.ts';

export interface ICalendarEvent extends Omit<IEventDraft, 'title_th' | 'title_en'> {
    id: string;
    title: ILocalizedText;
}
