/** What is done with one event: looked at, written, moved, answered and deleted. */
import {
    daysOf,
    formatDateLong,
    localized,
    messageOf,
    openMenu,
    timeOf,
    type CalendarRange,
    type DialogAction,
    type PageContext,
} from '@dekui/desktop-shell';

import { byFloor, type Room } from '../../../property-bc/rooms/domain/room.model.ts';
import { t } from '../calendar.text.ts';
import { describeReminder, describeRule } from '../domain/describe.usecase.ts';
import { checkForm, draftFromForm, formOf } from '../domain/event-form.usecase.ts';
import {
    draftOf,
    STAYS_CODE,
    type Answer,
    type CalendarEvent,
    type CalendarInfo,
    type EventDraft,
} from '../domain/event.model.ts';
import type { Occurrence } from '../domain/recurrence.usecase.ts';
import {
    changeOccurrence,
    removeOccurrence,
    type Changes,
    type Scope,
} from '../domain/series.usecase.ts';
import { detailBody } from '../view/components/event-detail.component.ts';
import { askEvent } from '../view/components/event-dialog.component.ts';

export interface EventData {
    events: CalendarEvent[];
    calendars: CalendarInfo[];
    rooms: Room[];
}

export interface EventActions {
    add: (range: CalendarRange) => Promise<void>;
    open: (occurrence: Occurrence) => Promise<void>;
    move: (occurrence: Occurrence, to: CalendarRange) => Promise<void>;
    remove: (occurrence: Occurrence) => Promise<void>;
}

interface EventActionsDeps {
    /** What the page has read, or null while it has nothing. */
    data: () => EventData | null;
    /** Draws again from what the page has. */
    redraw: () => void;
    reload: () => Promise<void>;
}

const ANSWERS: Record<Answer, string> = {
    ACCEPTED: t('Accepted'),
    TENTATIVE: t('Maybe'),
    DECLINED: t('Declined'),
    NEEDS_ACTION: t('No answer yet'),
};

/** The occurrence as its row would be written, with its own times and the rule of its series. */
const currentOf = ({ event, series, starts_at, ends_at }: Occurrence): EventDraft => ({
    ...draftOf(event),
    starts_at,
    ends_at,
    recurrence_rule: series?.recurrence_rule ?? null,
});

function whenOf({ event, starts_at, ends_at }: Occurrence): string {
    const { first, last } = daysOf({ start: starts_at, end: ends_at, isAllDay: event.is_all_day });
    const days =
        first === last
            ? formatDateLong(first)
            : t('{from} to {to}', { from: formatDateLong(first), to: formatDateLong(last) });
    return event.is_all_day ? days : `${days} · ${timeOf(starts_at)}–${timeOf(ends_at)}`;
}

export function createEventActions(
    ctx: PageContext,
    { data, redraw, reload }: EventActionsDeps,
): EventActions {
    const { calendar } = ctx.services;

    /** Writes, then reads again. */
    async function change(changes: Changes, done: string): Promise<void> {
        try {
            await calendar.apply(changes);
            ctx.toast(done, 'success');
        } catch (error) {
            ctx.toast(messageOf(error), 'error');
        }
        // After a refusal too: the screen must show what is really there.
        await reload();
    }

    /** Which of a series is meant. An event that happens once asks nothing. */
    function askScope(
        occurrence: Occurrence,
        title: string,
        { canBeAlone = true }: { canBeAlone?: boolean } = {},
    ): Promise<Scope | null> {
        if (occurrence.series === null) return Promise.resolve('this');
        const alone: DialogAction<Scope | null> = {
            label: t('This event'),
            value: 'this',
            key: 'T',
            primary: true,
        };
        return ctx.dialog<Scope>({
            title,
            actions: [
                ...(canBeAlone ? [alone] : []),
                {
                    label: t('This and following'),
                    value: 'following',
                    key: 'F',
                    primary: !canBeAlone,
                },
                { label: t('All events'), value: 'all', key: 'A' },
                { label: t('Cancel'), value: null, key: 'B' },
            ],
        });
    }

    function fill(title: string, draft: EventDraft): ReturnType<typeof askEvent> {
        const known = data();
        return askEvent({
            title,
            values: formOf(draft),
            calendars: (known?.calendars ?? [])
                .filter((c) => c.code !== STAYS_CODE)
                .map((c, index) => ({
                    value: c.id,
                    code: String(index + 1),
                    label: localized(c.name),
                })),
            rooms: byFloor(known?.rooms ?? []).flatMap(({ rooms }) =>
                rooms.map((room) => ({
                    value: room.id,
                    code: room.number,
                    label: `${room.number} · ${localized(room.type)}`,
                })),
            ),
            check: checkForm,
        });
    }

    async function edit(occurrence: Occurrence): Promise<void> {
        const before = currentOf(occurrence);
        const values = await fill(t('Edit event'), before);
        const known = data();
        if (values === null || known === null) return;
        const draft = draftFromForm(values, before.attendees);
        // A new rule is of the series, not of one day of it.
        const scope = await askScope(occurrence, t('Change which events?'), {
            canBeAlone: draft.recurrence_rule === before.recurrence_rule,
        });
        if (scope === null) return;
        await change(changeOccurrence(known.events, occurrence, draft, scope), t('Saved'));
    }

    async function remove(occurrence: Occurrence): Promise<void> {
        const known = data();
        if (known === null) return;
        let scope: Scope | null;
        if (occurrence.series === null) {
            const ok = await ctx.dialog({
                title: t('Delete this event?'),
                body: localized(occurrence.event.title),
                actions: [
                    { label: t('Delete'), value: true, key: 'Y' },
                    { label: t('Cancel'), value: null, key: 'B', primary: true },
                ],
            });
            scope = ok === true ? 'this' : null;
        } else scope = await askScope(occurrence, t('Delete which events?'));
        if (scope === null) return;
        await change(removeOccurrence(known.events, occurrence, scope), t('Deleted'));
    }

    async function write(occurrence: Occurrence, draft: EventDraft): Promise<void> {
        const known = data();
        const scope = await askScope(occurrence, t('Change which events?'));
        // What was dragged goes back to where it was.
        if (scope === null || known === null) {
            redraw();
            return;
        }
        await change(changeOccurrence(known.events, occurrence, draft, scope), t('Saved'));
    }

    async function answer(occurrence: Occurrence): Promise<void> {
        const before = currentOf(occurrence);
        const attendees = before.attendees ?? [];
        let name: string | null = null;
        await openMenu({
            title: t('Who is answering?'),
            items: attendees.map((a) => ({
                title: `${a.name} · ${ANSWERS[a.response]}`,
                run: (): void => {
                    name = a.name;
                },
            })),
        });
        const chosen = name as string | null;
        if (chosen === null) return;
        let response: Answer | null = null;
        await openMenu({
            title: t('Answer of {name}', { name: chosen }),
            items: (['ACCEPTED', 'TENTATIVE', 'DECLINED', 'NEEDS_ACTION'] as const).map(
                (value) => ({
                    title: ANSWERS[value],
                    run: (): void => {
                        response = value;
                    },
                }),
            ),
        });
        const given = response as Answer | null;
        if (given === null) return;
        await write(occurrence, {
            ...before,
            attendees: attendees.map((a) => (a.name === chosen ? { ...a, response: given } : a)),
        });
    }

    return {
        async add(range): Promise<void> {
            const known = data();
            const home = known?.calendars.find((c) => c.code !== STAYS_CODE && c.is_visible);
            const values = await fill(t('New event'), {
                calendar_id: home?.id ?? '',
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
            });
            if (values === null) return;
            await change({ create: [draftFromForm(values)], update: [], remove: [] }, t('Saved'));
        },

        async open(occurrence): Promise<void> {
            const { event, series } = occurrence;
            const known = data();
            const info = known?.calendars.find((c) => c.id === event.calendar_id);
            const room = known?.rooms.find((r) => r.id === event.room_id);
            const attendees = event.attendees ?? [];
            const chosen = await ctx.dialog<'edit' | 'delete' | 'answer'>({
                title: localized(event.title),
                body: detailBody([
                    { label: t('When'), value: whenOf(occurrence) },
                    { label: t('Repeats'), value: describeRule(series?.recurrence_rule ?? null) },
                    { label: t('Location'), value: event.location ?? '' },
                    { label: t('Room'), value: room?.number ?? '' },
                    { label: t('Calendars'), value: localized(info?.name) },
                    {
                        label: t('People invited'),
                        value: attendees
                            .map((a) => `${a.name} (${ANSWERS[a.response]})`)
                            .join(', '),
                    },
                    {
                        label: t('Reminders'),
                        value: (event.reminder_minutes ?? []).map(describeReminder).join(', '),
                    },
                    { label: t('Description'), value: event.description ?? '' },
                ]),
                actions: [
                    { label: t('Edit'), value: 'edit', key: 'E', primary: true },
                    ...(attendees.length > 0
                        ? [{ label: t('Answers'), value: 'answer' as const, key: 'R' }]
                        : []),
                    { label: t('Delete'), value: 'delete', key: 'D' },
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
