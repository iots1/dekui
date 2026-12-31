/** The `save` of the form of an event, a new one or one that is there. */
import type { FormSave } from '@dekui/desktop-shell';

import type { Outcome } from '../../../../shared/domain/types/outcome.type.ts';
import { draftFromForm, ruleAfterEdit } from '../domain/event-form.usecase.ts';
import type { IEventForm } from '../domain/interfaces/event-form.interface.ts';
import { changeOccurrence } from '../domain/series.usecase.ts';
import type { PartlyApplied } from '../domain/types/partly-applied.type.ts';
import type { IEventEditSaveDeps } from './interfaces/event-edit-save-deps.interface.ts';
import type { IEventWriter } from './interfaces/event-writer.interface.ts';

export function createNewEventSave(
    calendar: IEventWriter,
): FormSave<IEventForm, Outcome<null, PartlyApplied>> {
    return (values) => calendar.apply({ create: [draftFromForm(values)], update: [], remove: [] });
}

export function createEventEditSave({
    calendar,
    occurrence,
    before,
    askScope,
}: IEventEditSaveDeps): FormSave<IEventForm, Outcome<null, PartlyApplied>> {
    return async (values) => {
        const draft = {
            ...draftFromForm(values, before.attendees),
            recurrence_rule: ruleAfterEdit(before, values),
        };
        // A new rule is of the series, not of one day of it.
        const scope = await askScope(draft.recurrence_rule === before.recurrence_rule);
        if (scope === null) return null;
        // All its stand-ins, as they are now: the page holds only some.
        const { series } = occurrence;
        const standIns = series === null ? [] : await calendar.findChangesOf(series.id);
        return calendar.apply(changeOccurrence(standIns, occurrence, draft, scope));
    };
}
