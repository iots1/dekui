/** What is done with one event: looked at, written, moved, answered and deleted. */
import {
    daysOf,
    formatDateLong,
    joinFacts,
    localized,
    messageOf,
    openMenu,
    timeOf,
    type FormSave,
    type IDialogAction,
    type IPageContext,
} from '@dekui/desktop-shell';

import type { Outcome } from '../../../../shared/domain/types/outcome.type.ts';
import { confirmDelete, readAgainOnRefusal } from '../../../../shared/presenter/page-data.util.ts';
import { KEYS } from '../../../../shared/view/constants/keys.constants.ts';
import { byFloor } from '../../../property-bc/rooms/domain/room.model.ts';
import { t } from '../calendar.text.ts';
import { CALENDAR_PERMISSIONS } from '../domain/constants/permissions.constants.ts';
import { checkForm, formOf } from '../domain/event-form.usecase.ts';
import { draftOf } from '../domain/event.model.ts';
import type { ICalendarEvent } from '../domain/interfaces/calendar-event.interface.ts';
import type { IChanges } from '../domain/interfaces/changes.interface.ts';
import type { IEventDraft } from '../domain/interfaces/event-draft.interface.ts';
import type { IEventForm } from '../domain/interfaces/event-form.interface.ts';
import type { IOccurrence } from '../domain/interfaces/occurrence.interface.ts';
import { changeOccurrence, removeOccurrence } from '../domain/series.usecase.ts';
import type { Answer } from '../domain/types/answer.type.ts';
import type { PartlyApplied } from '../domain/types/partly-applied.type.ts';
import type { Scope } from '../domain/types/scope.type.ts';
import { detailBody } from '../view/components/event-detail.component.ts';
import { askEvent } from '../view/components/event-dialog.component.ts';
import type { IEventDialogOptions } from '../view/interfaces/event-dialog-options.interface.ts';
import { ANSWERS } from './constants/answers.constants.ts';
import { FORM_REFUSAL_TEXTS } from './constants/form-refusals.constants.ts';
import { STAYS_CODE } from './constants/stays.constants.ts';
import { describeReminder, describeRule } from './describe.util.ts';
import { createEventEditSave, createNewEventSave } from './event-save.util.ts';
import type { IEventActionsDeps } from './interfaces/event-actions-deps.interface.ts';
import type { IEventActions } from './interfaces/event-actions.interface.ts';
import type { IMenuChoice } from './interfaces/menu-choice.interface.ts';

/** The occurrence as its row would be written, with its own times and the rule of its series. */
const currentOf = ({ event, series, starts_at, ends_at }: IOccurrence): IEventDraft => ({
    ...draftOf(event),
    starts_at,
    ends_at,
    recurrence_rule: series?.recurrence_rule ?? null,
});

function whenOf({ event, starts_at, ends_at }: IOccurrence): string {
    const { first, last } = daysOf({ start: starts_at, end: ends_at, isAllDay: event.is_all_day });
    const days =
        first === last
            ? formatDateLong(first)
            : t('{from} to {to}', { from: formatDateLong(first), to: formatDateLong(last) });
    return event.is_all_day ? days : joinFacts([days, `${timeOf(starts_at)}–${timeOf(ends_at)}`]);
}

/** -> the value of the row picked, or null when the menu was closed. */
async function askChoice<Value>(
    title: string,
    choices: IMenuChoice<Value>[],
): Promise<Value | null> {
    let picked: Value | null = null;
    await openMenu({
        title,
        items: choices.map((choice) => ({
            title: choice.title,
            run: (): void => {
                picked = choice.value;
            },
        })),
    });
    return picked;
}

export function createEventActions(
    ctx: IPageContext,
    { data, redraw, reload }: IEventActionsDeps,
): IEventActions {
    function tell({ error }: Outcome<null, PartlyApplied>, done: string): void {
        if (error === undefined) ctx.toast(done, 'success');
        else {
            const reason = messageOf(error.cause);
            ctx.toast(t('Only a part was written: {reason}', { reason }), 'error');
        }
    }

    /** Writes, then reads again. */
    async function change(changes: IChanges, done: string): Promise<void> {
        try {
            tell(await ctx.services.calendar.apply(changes), done);
        } catch (error) {
            ctx.toast(messageOf(error), 'error');
        }
        // After a refusal too: the screen must show what is really there.
        await reload();
    }

    /** After a form has saved and closed. null: it was cancelled. */
    async function finish(saved: Outcome<null, PartlyApplied> | null): Promise<void> {
        if (saved === null) return;
        tell(saved, t('Saved'));
        await reload();
    }

    /** Changes a series, or one event, with all its stand-ins read: the page holds only some. */
    async function changeSeries(
        { series }: IOccurrence,
        changesFrom: (standIns: ICalendarEvent[]) => IChanges,
        done: string,
    ): Promise<void> {
        let standIns: ICalendarEvent[];
        try {
            standIns = series === null ? [] : await ctx.services.calendar.findChangesOf(series.id);
        } catch (error) {
            ctx.toast(messageOf(error), 'error');
            await reload();
            return;
        }
        await change(changesFrom(standIns), done);
    }

    /** Which of a series is meant. An event that happens once asks nothing. */
    function askScope(
        occurrence: IOccurrence,
        title: string,
        { canBeAlone = true }: { canBeAlone?: boolean } = {},
    ): Promise<Scope | null> {
        if (occurrence.series === null) return Promise.resolve('this');
        const alone: IDialogAction<Scope | null> = {
            label: t('This event'),
            value: 'this',
            key: 'T',
            isPrimary: true,
        };
        return ctx.dialog<Scope>({
            title,
            actions: [
                ...(canBeAlone ? [alone] : []),
                {
                    label: t('This and following'),
                    value: 'following',
                    key: 'F',
                    isPrimary: !canBeAlone,
                },
                { label: t('All events'), value: 'all', key: 'A' },
                { label: t('Cancel'), value: null, key: KEYS.back },
            ],
        });
    }

    /** The form over the page, which `save` writes before it closes. */
    function fill<Saved>(
        title: string,
        draft: IEventDraft,
        save: FormSave<IEventForm, Saved>,
    ): Promise<Saved | null> {
        const eventData = data();
        const options: IEventDialogOptions = {
            title,
            values: formOf(draft),
            calendars: (eventData?.calendars ?? [])
                .filter(({ code }) => code !== STAYS_CODE)
                .map((calendar, index) => ({
                    value: calendar.id,
                    code: String(index + 1),
                    label: localized(calendar.name),
                })),
            rooms: byFloor(eventData?.rooms ?? []).flatMap(({ rooms }) =>
                rooms.map((room) => ({
                    value: room.id,
                    code: room.number,
                    label: joinFacts([room.number, localized(room.type)]),
                })),
            ),
            check: (typed) =>
                checkForm(typed).map(({ field, code }) => ({
                    field,
                    message: FORM_REFUSAL_TEXTS[code],
                })),
        };
        return askEvent(options, readAgainOnRefusal(save, reload));
    }

    async function edit(occurrence: IOccurrence): Promise<void> {
        const before = currentOf(occurrence);
        const save = createEventEditSave({
            calendar: ctx.services.calendar,
            occurrence,
            before,
            // Asked over the form, which stays as typed when the answer is to go back.
            askScope: (canBeAlone) =>
                askScope(occurrence, t('Change which events?'), { canBeAlone }),
        });
        await finish(await fill(t('Edit event'), before, save));
    }

    async function remove(occurrence: IOccurrence): Promise<void> {
        let scope: Scope | null;
        if (occurrence.series === null) {
            const title = localized(occurrence.event.title);
            const isConfirmed = await confirmDelete(ctx, t('Delete this event?'), title);
            scope = isConfirmed ? 'this' : null;
        } else scope = await askScope(occurrence, t('Delete which events?'));
        if (scope === null) return;
        await changeSeries(
            occurrence,
            (standIns) => removeOccurrence(standIns, occurrence, scope),
            t('Deleted'),
        );
    }

    async function write(occurrence: IOccurrence, draft: IEventDraft): Promise<void> {
        const scope = await askScope(occurrence, t('Change which events?'));
        // What was dragged goes back to where it was.
        if (scope === null) {
            redraw();
            return;
        }
        await changeSeries(
            occurrence,
            (standIns) => changeOccurrence(standIns, occurrence, draft, scope),
            t('Saved'),
        );
    }

    async function answer(occurrence: IOccurrence): Promise<void> {
        const before = currentOf(occurrence);
        const attendees = before.attendees ?? [];
        const chosen = await askChoice(
            t('Who is answering?'),
            attendees.map(({ name, response }) => ({
                title: joinFacts([name, ANSWERS[response]]),
                value: name,
            })),
        );
        if (chosen === null) return;
        const given = await askChoice<Answer>(
            t('Answer of {name}', { name: chosen }),
            (['ACCEPTED', 'TENTATIVE', 'DECLINED', 'NEEDS_ACTION'] as const).map((value) => ({
                title: ANSWERS[value],
                value,
            })),
        );
        if (given === null) return;
        await write(occurrence, {
            ...before,
            attendees: attendees.map((attendee) =>
                attendee.name === chosen ? { ...attendee, response: given } : attendee,
            ),
        });
    }

    return {
        async add(range): Promise<void> {
            const eventData = data();
            const defaultCalendar = eventData?.calendars.find(
                (calendar) => calendar.code !== STAYS_CODE && calendar.is_visible,
            );
            const draft: IEventDraft = {
                calendar_id: defaultCalendar?.id ?? '',
                title_th: '',
                title_en: null,
                description: null,
                location: null,
                room_id: null,
                is_all_day: range.isAllDay,
                starts_at: range.start,
                ends_at: range.end,
                recurrence_rule: null,
                recurring_event_id: null,
                original_starts_at: null,
                status: 'CONFIRMED',
                attendees: [],
                reminder_minutes: range.isAllDay ? [] : [10],
            };
            const save = createNewEventSave(ctx.services.calendar);
            await finish(await fill(t('New event'), draft, save));
        },

        async open(occurrence): Promise<void> {
            const { event, series } = occurrence;
            const eventData = data();
            const eventCalendar = eventData?.calendars.find(({ id }) => id === event.calendar_id);
            const room = eventData?.rooms.find(({ id }) => id === event.room_id);
            const attendees = event.attendees ?? [];
            const chosen = await ctx.dialog<'edit' | 'delete' | 'answer'>({
                title: localized(event.title),
                body: detailBody([
                    { label: t('When'), value: whenOf(occurrence) },
                    { label: t('Repeats'), value: describeRule(series?.recurrence_rule ?? null) },
                    { label: t('Location'), value: event.location ?? '' },
                    { label: t('Room'), value: room?.number ?? '' },
                    { label: t('Calendars'), value: localized(eventCalendar?.name) },
                    {
                        label: t('People invited'),
                        value: attendees
                            .map(({ name, response }) => `${name} (${ANSWERS[response]})`)
                            .join(', '),
                    },
                    {
                        label: t('Reminders'),
                        value: (event.reminder_minutes ?? []).map(describeReminder).join(', '),
                    },
                    { label: t('Description'), value: event.description ?? '' },
                ]),
                actions: [
                    ...(ctx.isAllowed(CALENDAR_PERMISSIONS.update)
                        ? [
                              {
                                  label: t('Edit'),
                                  value: 'edit' as const,
                                  key: 'E',
                                  isPrimary: true,
                              },
                          ]
                        : []),
                    ...(attendees.length > 0 && ctx.isAllowed(CALENDAR_PERMISSIONS.answer)
                        ? [{ label: t('Answers'), value: 'answer' as const, key: 'R' }]
                        : []),
                    ...(ctx.isAllowed(CALENDAR_PERMISSIONS.delete)
                        ? [{ label: t('Delete'), value: 'delete' as const, key: 'D' }]
                        : []),
                    { label: t('Close'), value: null },
                ],
            });
            if (chosen === 'edit') await edit(occurrence);
            else if (chosen === 'delete') await remove(occurrence);
            else if (chosen === 'answer') await answer(occurrence);
        },

        move(occurrence, to): Promise<void> {
            return write(occurrence, {
                ...currentOf(occurrence),
                starts_at: to.start,
                ends_at: to.end,
                is_all_day: to.isAllDay,
            });
        },

        remove,
    };
}
