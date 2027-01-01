/**
 * What the pretend server does to a series in one request: it finds the occurrence in the rows as
 * they stand, and works out what the change means for them.
 */
import type { IMockActionRequest, IMockRefusal, IMockTables } from '@dekui/desktop-shell/mock';

import type { IChanges } from '../calendar/domain/interfaces/changes.interface.ts';
import { isCalendarEvent } from '../calendar/domain/models/calendar-event.model.ts';
import { isSeriesRemoval } from '../calendar/domain/series-guard.util.ts';
import {
    changeOccurrence,
    occurrenceShown,
    removeOccurrence,
} from '../calendar/domain/usecases/series.usecase.ts';
import {
    fromSeriesChangeDTO,
    isSeriesChangeDTO,
    toEventWriteDTO,
} from '../calendar/infrastructure/event.mapper.ts';

/** What is new comes first, then what changes and what goes. */
async function writeChanges(
    tables: IMockTables,
    { create, update, remove }: IChanges,
): Promise<void> {
    for (const draft of create) await tables.create('events', toEventWriteDTO(draft));
    for (const { id, draft } of update) await tables.update('events', id, toEventWriteDTO(draft));
    for (const id of remove) await tables.remove('events', id);
}

export async function changeSeries(
    { id, bodyAs }: IMockActionRequest,
    tables: IMockTables,
): Promise<IMockRefusal | null> {
    const { scope, shown, draft } = fromSeriesChangeDTO(bodyAs(isSeriesChangeDTO));
    const events = await tables.findAll('events', isCalendarEvent);
    const { result, error } = occurrenceShown(events, id, shown);
    if (error !== undefined) return error;
    await writeChanges(tables, changeOccurrence(events, result, draft, scope));
    return null;
}

export async function removeFromSeries(
    { id, bodyAs }: IMockActionRequest,
    tables: IMockTables,
): Promise<IMockRefusal | null> {
    const { scope, shown } = bodyAs(isSeriesRemoval);
    const events = await tables.findAll('events', isCalendarEvent);
    const { result, error } = occurrenceShown(events, id, shown);
    if (error !== undefined) return error;
    await writeChanges(tables, removeOccurrence(events, result, scope));
    return null;
}
