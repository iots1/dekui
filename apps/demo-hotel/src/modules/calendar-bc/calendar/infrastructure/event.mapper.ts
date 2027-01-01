/** Between an event and what the server takes, either way: the mock stands on the other side. */
import {
    guardOf,
    isFlag,
    isNumber,
    isText,
    keyOf,
    listOf,
    nullOr,
    type Guard,
} from '@dekui/desktop-shell';

import { EVENT_STATUSES } from '../domain/constants/event-status.constants.ts';
import { SCOPES } from '../domain/constants/scope.constants.ts';
import type { IEventDraft } from '../domain/interfaces/event-draft.interface.ts';
import type { ISeriesChange } from '../domain/interfaces/series-change.interface.ts';
import { isAttendee } from '../domain/models/attendee.model.ts';
import { isShownOccurrence } from '../domain/series-guard.util.ts';
import type { IEventWriteDTO } from './dto/event-write.dto.ts';
import type { ISeriesChangeDTO } from './dto/series-change.dto.ts';

export const isEventWriteDTO: Guard<IEventWriteDTO> = guardOf<IEventWriteDTO>({
    calendar_id: isText,
    title_th: isText,
    title_en: nullOr(isText),
    description: nullOr(isText),
    location: nullOr(isText),
    room_id: nullOr(isText),
    is_all_day: isFlag,
    starts_at: isText,
    ends_at: isText,
    recurrence_rule: nullOr(isText),
    recurring_event_id: nullOr(isText),
    original_starts_at: nullOr(isText),
    status: keyOf(EVENT_STATUSES),
    attendees: nullOr(listOf(isAttendee)),
    reminder_minutes: nullOr(listOf(isNumber)),
});

export const isSeriesChangeDTO: Guard<ISeriesChangeDTO> = guardOf<ISeriesChangeDTO>({
    scope: keyOf(SCOPES),
    shown: isShownOccurrence,
    draft: isEventWriteDTO,
});

export const toEventWriteDTO = ({ title, ...columns }: IEventDraft): IEventWriteDTO => ({
    ...columns,
    title_th: title.th ?? '',
    title_en: title.en,
});

export const toSeriesChangeDTO = ({ draft, ...shown }: ISeriesChange): ISeriesChangeDTO => ({
    ...shown,
    draft: toEventWriteDTO(draft),
});

/** What was sent, as the domain reads it. */
export const fromSeriesChangeDTO = ({ draft, ...shown }: ISeriesChangeDTO): ISeriesChange => {
    const { title_th, title_en, ...columns } = draft;
    return { ...shown, draft: { ...columns, title: { th: title_th, en: title_en } } };
};
