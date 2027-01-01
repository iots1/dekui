/** The `save` of the form of an event, a new one or one that is there. */
import { refusalIn, type FormSave } from '@dekui/desktop-shell';

import type { IEventForm } from '../domain/interfaces/event-form.interface.ts';
import type { ICalendarEvent } from '../domain/models/calendar-event.model.ts';
import { isSeriesRefusal } from '../domain/series-guard.util.ts';
import { draftFromForm, ruleAfterEdit } from '../domain/usecases/event-form.usecase.ts';
import { seriesIdOf, shownOf } from '../domain/usecases/series.usecase.ts';
import { SERIES_REFUSAL_TEXTS } from './constants/series-refusals.constants.ts';
import type { IEventEditSaveDeps } from './interfaces/event-edit-save-deps.interface.ts';
import type { IEventWriter } from './interfaces/event-writer.interface.ts';

export function createNewEventSave(calendar: IEventWriter): FormSave<IEventForm, ICalendarEvent> {
    return (values) => calendar.create(draftFromForm(values));
}

export function createEventEditSave({
    calendar,
    occurrence,
    before,
    askScope,
}: IEventEditSaveDeps): FormSave<IEventForm, ICalendarEvent> {
    return async (values) => {
        const draft = {
            ...draftFromForm(values, before.attendees),
            recurrence_rule: ruleAfterEdit(before, values),
        };
        // A new rule is of the series, not of one day of it.
        const scope = await askScope(draft.recurrence_rule === before.recurrence_rule);
        if (scope === null) return null;
        const change = { scope, shown: shownOf(occurrence), draft };
        try {
            return await calendar.changeOccurrence(seriesIdOf(occurrence), change);
        } catch (error) {
            const refusal = refusalIn(error, isSeriesRefusal);
            if (refusal === null) throw error;
            throw new Error(SERIES_REFUSAL_TEXTS[refusal.code], { cause: error });
        }
    };
}
