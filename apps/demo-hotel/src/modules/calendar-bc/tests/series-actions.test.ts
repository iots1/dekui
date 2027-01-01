/** A change of a series is one request: the server works out its rows, and writes all or none. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ApiClient, ApiError } from '@dekui/desktop-shell';
import {
    createMockFetch,
    type IMockAction,
    type IMockRefusal,
    type IMockResource,
    type MockSession,
} from '@dekui/desktop-shell/mock';

import { CALENDAR_PERMISSIONS } from '../calendar/domain/constants/permissions.constants.ts';
import type { IOccurrence } from '../calendar/domain/interfaces/occurrence.interface.ts';
import type { ICalendarEvent } from '../calendar/domain/models/calendar-event.model.ts';
import { draftOf } from '../calendar/domain/usecases/event-draft.usecase.ts';
import { occurrencesOf } from '../calendar/domain/usecases/recurrence.usecase.ts';
import { seriesIdOf, shownOf } from '../calendar/domain/usecases/series.usecase.ts';
import { EventRepository } from '../calendar/infrastructure/repositories/event.repository.ts';
import { eventFailureTextOf } from '../calendar/presenter/series-refusal.util.ts';
import { mockResources } from '../mock/index.ts';

const row = (id: string, extra: object = {}): object => ({
    id,
    calendar_id: 'k1',
    title_th: 'ประชุม',
    title_en: null,
    description: null,
    location: null,
    room_id: null,
    is_all_day: false,
    starts_at: '2027-01-04T09:00',
    ends_at: '2027-01-04T10:00',
    recurrence_rule: null,
    recurring_event_id: null,
    original_starts_at: null,
    status: 'CONFIRMED',
    attendees: [{ name: 'Hana', response: 'NEEDS_ACTION' }],
    reminder_minutes: [],
    ...extra,
});

/** A daily series with its fourth day moved to the evening, and one event beside it. */
const ROWS = [
    row('series', { recurrence_rule: 'FREQ=DAILY' }),
    row('moved', {
        recurring_event_id: 'series',
        original_starts_at: '2027-01-07T09:00',
        starts_at: '2027-01-07T18:00',
        ends_at: '2027-01-07T19:00',
    }),
    row('single'),
];

/** The same action, whose second write fails: a server that stops between the two. */
const stoppingAfterOneWrite = (action: IMockAction): IMockAction => ({
    ...action,
    run: (request, tables): Promise<IMockRefusal | null> => {
        let writes = 0;
        const count = (): void => {
            writes += 1;
            if (writes > 1) throw new Error('The server stopped halfway');
        };
        return action.run(request, {
            ...tables,
            create: (type, values): Promise<string> => {
                count();
                return tables.create(type, values);
            },
            update: (type, id, values): Promise<void> => {
                count();
                return tables.update(type, id, values);
            },
            remove: (type, id): Promise<void> => {
                count();
                return tables.remove(type, id);
            },
        });
    },
});

const stopping = (resource: IMockResource): IMockResource => ({
    ...resource,
    actions: Object.fromEntries(
        Object.entries(resource.actions ?? {}).map(([name, action]) => [
            name,
            stoppingAfterOneWrite(action),
        ]),
    ),
});

interface Office {
    events: EventRepository;
    /** The rows as they are stored. */
    stored: () => Promise<ICalendarEvent[]>;
    /** What the page shows of one row on one day. */
    shown: (id: string, day: string) => Promise<IOccurrence>;
}

function office({
    session,
    isStopping = false,
}: { session?: MockSession; isStopping?: boolean } = {}): Office {
    const saved = new Map<string, string>();
    const resources = (isStopping ? mockResources.map(stopping) : mockResources).map(
        (resource) => ({
            ...resource,
            seed: (): Promise<unknown> => Promise.resolve(resource.type === 'events' ? ROWS : []),
        }),
    );
    const options = {
        resources,
        storage: {
            getItem: (key: string): string | null => saved.get(key) ?? null,
            setItem: (key: string, value: string): void => {
                saved.set(key, value);
            },
        },
        prefix: '',
        basePath: '/api',
    };
    const serviceOf = (fetch: ReturnType<typeof createMockFetch>): EventRepository =>
        new EventRepository({ api: new ApiClient({ baseUrl: '/api', fetch }) });
    const events = serviceOf(
        createMockFetch({
            ...options,
            ...(session === undefined ? {} : { session: (): MockSession => session }),
        }),
    );
    const unasked = serviceOf(createMockFetch(options));
    return {
        events,
        stored: () => unasked.findAll(),
        shown: async (id, day): Promise<IOccurrence> => {
            const next = `${day.slice(0, 8)}${String(Number(day.slice(8)) + 1).padStart(2, '0')}`;
            const found = occurrencesOf(await unasked.findAll(), day, next).find(
                (occurrence) => occurrence.event.id === id,
            );
            assert.ok(found !== undefined, `${id} on ${day}`);
            return found;
        },
    };
}

/** The title changed, the times as the page showed them. */
const retitled = (
    { event, starts_at, ends_at, series }: IOccurrence,
    th: string,
): ReturnType<typeof draftOf> => ({
    ...draftOf(event),
    title: { th, en: null },
    starts_at,
    ends_at,
    recurrence_rule: series?.recurrence_rule ?? null,
});

const failureOf = (request: Promise<unknown>): Promise<unknown> =>
    request.then(
        () => null,
        (error: unknown) => error,
    );

test('this and following: the series ends, a new one starts, and its single changes go', async () => {
    const { events, shown, stored } = office();
    const third = await shown('series', '2027-01-06');
    const draft = retitled(third, 'ใหม่');
    await events.changeOccurrence('series', { scope: 'following', shown: shownOf(third), draft });
    const rows = await stored();
    assert.deepEqual(
        rows.map(({ title, recurrence_rule }) => [title.th, recurrence_rule]),
        [
            ['ประชุม', 'FREQ=DAILY;UNTIL=20270105'],
            ['ประชุม', null],
            ['ใหม่', 'FREQ=DAILY'],
        ],
    );
});

test('a change of one day stands beside its series, and a second desk is refused', async () => {
    const { events, shown, stored } = office();
    const second = await shown('series', '2027-01-05');
    await events.removeOccurrence(seriesIdOf(second), { scope: 'this', shown: shownOf(second) });
    const before = await stored();
    assert.equal(before.length, 4);

    // The second desk still shows that day.
    const change = { scope: 'this' as const, shown: shownOf(second), draft: retitled(second, 'x') };
    const error = await failureOf(events.changeOccurrence('series', change));
    assert.ok(error instanceof ApiError);
    assert.deepEqual([error.status, error.errors[0]?.code], [409, 'EVENT_CHANGED']);
    assert.equal(eventFailureTextOf(error), 'This event was changed meanwhile. Open it again');
    assert.deepEqual(await stored(), before);
});

test('a series moved since the page read it is not moved again from where it was', async () => {
    const { events, shown, stored } = office();
    const third = await shown('series', '2027-01-06');
    const first = await shown('series', '2027-01-04');
    const later = {
        ...retitled(first, 'ประชุม'),
        starts_at: '2027-01-04T11:00',
        ends_at: '2027-01-04T12:00',
    };
    await events.changeOccurrence('series', { scope: 'all', shown: shownOf(first), draft: later });
    const before = await stored();
    const removal = { scope: 'all' as const, shown: shownOf(third) };
    await assert.rejects(events.removeOccurrence('series', removal), { status: 409 });
    assert.deepEqual(await stored(), before);
});

test('a series that is gone is not found, and an event that happens once is deleted once', async () => {
    const { events, shown, stored } = office();
    const single = await shown('single', '2027-01-04');
    const removal = { scope: 'this' as const, shown: shownOf(single) };
    await events.removeOccurrence('single', removal);
    assert.ok(!(await stored()).some(({ id }) => id === 'single'));
    await assert.rejects(events.removeOccurrence('single', removal), { status: 404 });
});

test('each write of a change needs what that write would need by itself', async () => {
    const { MAIN, UPDATE, ANSWER } = {
        MAIN: CALENDAR_PERMISSIONS.main,
        UPDATE: CALENDAR_PERMISSIONS.update,
        ANSWER: CALENDAR_PERMISSIONS.answer,
    };
    // Who may only read may ask for neither action.
    const reader = office({ session: { permissions: [MAIN] } });
    const single = await reader.shown('single', '2027-01-04');
    const removal = { scope: 'this' as const, shown: shownOf(single) };
    const renamed = { ...removal, draft: retitled(single, 'x') };
    await assert.rejects(reader.events.removeOccurrence('single', removal), { status: 403 });
    await assert.rejects(reader.events.changeOccurrence('single', renamed), { status: 403 });

    // Who may only answer changes an answer, and nothing else.
    const guest = office({ session: { permissions: [MAIN, ANSWER] } });
    await assert.rejects(guest.events.changeOccurrence('single', renamed), { status: 403 });
    const attendees = [{ name: 'Hana', response: 'ACCEPTED' as const }];
    const answered = { ...removal, draft: { ...retitled(single, 'ประชุม'), attendees } };
    await guest.events.changeOccurrence('single', answered);

    // Who may change but not add cannot start the new series of "this and following".
    const editor = office({ session: { permissions: [MAIN, UPDATE] } });
    const third = await editor.shown('series', '2027-01-06');
    const following = {
        scope: 'following' as const,
        shown: shownOf(third),
        draft: retitled(third, 'x'),
    };
    const before = await editor.stored();
    await assert.rejects(editor.events.changeOccurrence('series', following), { status: 403 });
    assert.deepEqual(await editor.stored(), before);
});

test('a change that stops halfway leaves every row of the series as it was', async (context) => {
    context.mock.method(console, 'error', () => undefined);
    const { events, shown, stored } = office({ isStopping: true });
    const third = await shown('series', '2027-01-06');
    const draft = retitled(third, 'ใหม่');
    const change = { scope: 'following' as const, shown: shownOf(third), draft };
    const before = await stored();
    await assert.rejects(events.changeOccurrence('series', change), { status: 500 });
    await assert.rejects(
        events.removeOccurrence('series', { scope: 'all', shown: shownOf(third) }),
        { status: 500 },
    );
    assert.deepEqual(await stored(), before);
});
