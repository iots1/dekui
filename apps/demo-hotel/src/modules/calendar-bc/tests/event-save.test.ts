/** What the form of an event writes, and what is said when only a part of it could be. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ApiClient, ApiError, createMockFetch, type IUser } from '@dekui/desktop-shell';

import { EventService } from '../calendar/api/event.service.ts';
import { CALENDAR_PERMISSIONS } from '../calendar/domain/constants/permissions.constants.ts';
import { formOf } from '../calendar/domain/event-form.usecase.ts';
import type { IChanges } from '../calendar/domain/interfaces/changes.interface.ts';
import type { IEventDraft } from '../calendar/domain/interfaces/event-draft.interface.ts';
import { occurrencesOf } from '../calendar/domain/recurrence.usecase.ts';
import type { Scope } from '../calendar/domain/types/scope.type.ts';
import { createEventEditSave } from '../calendar/presenter/event-save.util.ts';
import { mockResources } from '../mock/index.ts';

const draft: IEventDraft = {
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
    attendees: [],
    reminder_minutes: [],
};

/** The events table, asked by a user whose permissions the test changes. */
function office(): { service: EventService; hold: (...permissions: string[]) => void } {
    const saved = new Map<string, string>();
    let held: string[] = [];
    const fetch = createMockFetch({
        resources: mockResources.map((resource) => ({
            ...resource,
            seed: (): Promise<unknown> => Promise.resolve([]),
        })),
        storage: {
            getItem: (key) => saved.get(key) ?? null,
            setItem: (key, value): void => {
                saved.set(key, value);
            },
        },
        prefix: '',
        basePath: '/api',
        session: (): IUser => ({ id: 'u1', fullname: 'A. Clerk', permissions: held }),
    });
    return {
        service: new EventService({ api: new ApiClient({ baseUrl: '/api', fetch }) }),
        hold: (...permissions): void => {
            held = permissions;
        },
    };
}

test('event: a refusal before anything is written is thrown, so the form may be sent again', async () => {
    const { service, hold } = office();
    hold(CALENDAR_PERMISSIONS.main);
    await assert.rejects(service.apply({ create: [draft], update: [], remove: [] }), ApiError);
});

test('event: a refusal after a row was written is answered, not thrown', async () => {
    const { service, hold } = office();
    hold(CALENDAR_PERMISSIONS.main, CALENDAR_PERMISSIONS.create);
    const { id } = await service.create(draft);
    const outcome = await service.apply({ create: [draft], update: [], remove: [id] });
    assert.equal(outcome.error?.code, 'PARTLY_APPLIED');
    assert.ok(outcome.error.cause instanceof ApiError);
    assert.equal((await service.findAll()).length, 2);
});

test('event form: which events is asked over the form; going back to it writes nothing', async () => {
    const repeating = { ...draft, recurrence_rule: 'FREQ=DAILY' };
    const series = { ...repeating, id: 'e1', title: { th: draft.title_th, en: null } };
    const [occurrence] = occurrencesOf([series], '2027-01-05', '2027-01-06');
    assert.ok(occurrence !== undefined);
    const written: IChanges[] = [];
    let answer: Scope | null = null;
    const offered: boolean[] = [];
    const save = createEventEditSave({
        calendar: {
            findChangesOf: () => Promise.resolve([]),
            apply: (changes) => {
                written.push(changes);
                return Promise.resolve({ result: null });
            },
        },
        occurrence,
        before: repeating,
        askScope: (canBeAlone) => {
            offered.push(canBeAlone);
            return Promise.resolve(answer);
        },
    });
    const form = formOf(repeating);

    assert.equal(await save(form), null);
    assert.equal(written.length, 0);
    answer = 'this';
    await save(form);
    assert.equal(written[0]?.create.length, 1);
    // A new rule is of the series, so one day of it is not offered.
    await save({ ...form, repeat: 'WEEKLY', is_on_1: true });
    assert.deepEqual(offered, [true, true, false]);
});
