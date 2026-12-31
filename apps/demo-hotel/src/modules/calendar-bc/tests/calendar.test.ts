import assert from 'node:assert/strict';
import { test } from 'node:test';
import { addDays, ApiClient, createMemoryFiles, createMockFetch } from '@dekui/desktop-shell';

import { EventService } from '../calendar/api/event.service.ts';
import { MAX_RULE_INTERVAL } from '../calendar/domain/constants/recurrence.constants.ts';
import { reminderLeadOf, rulePartsOf } from '../calendar/domain/describe.usecase.ts';
import { checkForm, draftFromForm, formOf } from '../calendar/domain/event-form.usecase.ts';
import { draftOf } from '../calendar/domain/event.model.ts';
import type { ICalendarEvent } from '../calendar/domain/interfaces/calendar-event.interface.ts';
import type { IOccurrence } from '../calendar/domain/interfaces/occurrence.interface.ts';
import type { IRule } from '../calendar/domain/interfaces/rule.interface.ts';
import {
    formatRule,
    occurrencesOf,
    parseRule,
    startsOf,
} from '../calendar/domain/recurrence.usecase.ts';
import { dueReminders } from '../calendar/domain/reminder.usecase.ts';
import { findEvents } from '../calendar/domain/search.usecase.ts';
import { changeOccurrence, removeOccurrence } from '../calendar/domain/series.usecase.ts';
import { mockResources } from '../mock/index.ts';

const rule = (text: string): IRule => {
    const parsed = parseRule(text);
    assert.ok(parsed !== null, text);
    return parsed;
};

const event = (id: string, more: Partial<ICalendarEvent> = {}): ICalendarEvent => ({
    id,
    calendar_id: 'c',
    title: { th: 'ประชุม', en: 'Meeting' },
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
    ...more,
});

const daily = event('s', { recurrence_rule: 'FREQ=DAILY;COUNT=5' });

const occurrence = (events: ICalendarEvent[], day: string): IOccurrence => {
    const [first] = occurrencesOf(events, day, addDays(day, 1));
    assert.ok(first !== undefined, `nothing on ${day}`);
    return first;
};

test('calendar: a rule reads back as it was written', () => {
    for (const text of [
        'FREQ=DAILY',
        'FREQ=WEEKLY;INTERVAL=2;BYDAY=MO,WE;UNTIL=20270301',
        'FREQ=MONTHLY;COUNT=3',
    ]) {
        assert.equal(formatRule(rule(text)), text);
    }
    assert.equal(parseRule(null), null);
    assert.equal(parseRule('FREQ=HOURLY'), null);
});

const brokenRules = [
    'FREQ=DAILY;INTERVAL=abc',
    'FREQ=DAILY;INTERVAL=1.5',
    'FREQ=DAILY;INTERVAL=0',
    'FREQ=DAILY;INTERVAL=-1',
    'FREQ=DAILY;INTERVAL=',
    'FREQ=DAILY;COUNT=abc',
    'FREQ=DAILY;COUNT=1.5',
    'FREQ=DAILY;COUNT=0',
    'FREQ=DAILY;COUNT=-1',
    'FREQ=DAILY;COUNT=',
    'FREQ=DAILY;INTERVAL=1000',
    'FREQ=DAILY;INTERVAL=100000000',
    'FREQ=YEARLY;INTERVAL=9000',
    'FREQ=DAILY;INTERVAL=1e2',
    'FREQ=DAILY;INTERVAL=0x10',
    'FREQ=DAILY;INTERVAL=2.0',
    'FREQ=DAILY;INTERVAL= 3',
    'FREQ=DAILY;COUNT=1e2',
    'FREQ=DAILY;COUNT=0x10',
    'FREQ=DAILY;COUNT=2.0',
    'FREQ=DAILY;COUNT= 3',
    'FREQ=DAILY;UNTIL=abc',
    'FREQ=DAILY;UNTIL=',
    'FREQ=DAILY;UNTIL=2027-01-06',
    'FREQ=DAILY;UNTIL=202701061',
    'FREQ=DAILY;UNTIL=20270106T',
    'FREQ=DAILY;UNTIL=20270106T250000',
    'FREQ=DAILY;UNTIL=20270230',
    'FREQ=DAILY;UNTIL=20271399',
    'FREQ=DAILY;UNTIL=00000000',
];

test('calendar: a broken interval, count or end day makes no rule', () => {
    for (const text of brokenRules) assert.equal(parseRule(text), null, text);
});

test('calendar: a broken rule shows its event once, and leaves the others on the calendar', () => {
    const good = event('good', { recurrence_rule: 'FREQ=DAILY;COUNT=2' });
    for (const recurrence_rule of brokenRules) {
        const broken = event('broken', { recurrence_rule });
        assert.deepEqual(
            occurrencesOf([broken, good], '2027-01-04', '2027-01-08').map(({ key }) => key),
            ['broken', 'good@2027-01-04T09:00', 'good@2027-01-05T09:00'],
            recurrence_rule,
        );
    }
});

test('calendar: an end day is a real date, and may carry a time', () => {
    assert.equal(rule('FREQ=DAILY;UNTIL=20280229').until, '2028-02-29');
    assert.equal(rule('FREQ=DAILY;UNTIL=20270301T235959').until, '2027-03-01');
    assert.equal(rule('FREQ=DAILY;UNTIL=20270301T235959Z').until, '2027-03-01');
    assert.equal(rule('FREQ=DAILY;UNTIL=99991231').until, '9999-12-31');
});

test('calendar: the longest interval is a rule of every frequency, and can be shown', () => {
    for (const freq of ['DAILY', 'WEEKLY', 'MONTHLY', 'YEARLY']) {
        const recurrence_rule = `FREQ=${freq};INTERVAL=999`;
        assert.equal(rule(recurrence_rule).interval, 999, freq);
        assert.deepEqual(
            occurrencesOf([event('long', { recurrence_rule })], '2027-01-04', '2027-01-11').map(
                ({ key }) => key,
            ),
            ['long@2027-01-04T09:00'],
            freq,
        );
    }
});

test('calendar: a rule is told by its parts, weekdays only when it is weekly', () => {
    assert.equal(rulePartsOf(null), null);
    assert.equal(rulePartsOf('FREQ=HOURLY'), null);
    assert.deepEqual(rulePartsOf('FREQ=WEEKLY;INTERVAL=2;BYDAY=MO,WE;UNTIL=20270301'), {
        freq: 'WEEKLY',
        interval: 2,
        byDay: [1, 3],
        until: '2027-03-01',
        count: null,
    });
    assert.deepEqual(rulePartsOf('FREQ=MONTHLY;BYDAY=MO;COUNT=3'), {
        freq: 'MONTHLY',
        interval: 1,
        byDay: [],
        until: null,
        count: 3,
    });
});

test('calendar: a reminder an hour or a day before is told by that, others by their minutes', () => {
    assert.deepEqual(reminderLeadOf(0), { code: 'AT_START' });
    assert.deepEqual(reminderLeadOf(60), { code: 'ONE_HOUR' });
    assert.deepEqual(reminderLeadOf(1440), { code: 'ONE_DAY' });
    assert.deepEqual(reminderLeadOf(30), { code: 'MINUTES', count: 30 });
});

test('calendar: weekdays, intervals, a count and an end day shape a series', () => {
    // 2027-01-04 is a Monday.
    assert.deepEqual(
        startsOf(rule('FREQ=WEEKLY;INTERVAL=2;BYDAY=MO,WE'), '2027-01-04T09:00', '2027-02-01'),
        ['2027-01-04T09:00', '2027-01-06T09:00', '2027-01-18T09:00', '2027-01-20T09:00'],
    );
    assert.equal(startsOf(rule('FREQ=DAILY;COUNT=3'), '2027-01-04T09:00', '2027-02-01').length, 3);
    assert.equal(
        startsOf(rule('FREQ=DAILY;UNTIL=20270106'), '2027-01-04T09:00', '2027-02-01').length,
        3,
    );
});

test('calendar: a month without the date, and a year without 29 February, are passed over', () => {
    assert.deepEqual(startsOf(rule('FREQ=MONTHLY'), '2027-01-31T00:00', '2027-06-01'), [
        '2027-01-31T00:00',
        '2027-03-31T00:00',
        '2027-05-31T00:00',
    ]);
    assert.deepEqual(startsOf(rule('FREQ=YEARLY'), '2028-02-29T00:00', '2033-01-01'), [
        '2028-02-29T00:00',
        '2032-02-29T00:00',
    ]);
});

test('calendar: a changed occurrence stands in for its own, and a cancelled one is left out', () => {
    const moved = event('m', {
        recurring_event_id: 's',
        original_starts_at: '2027-01-05T09:00',
        starts_at: '2027-01-05T13:00',
        ends_at: '2027-01-05T14:00',
    });
    const gone = event('g', {
        recurring_event_id: 's',
        original_starts_at: '2027-01-06T09:00',
        status: 'CANCELLED',
        starts_at: '2027-01-06T09:00',
        ends_at: '2027-01-06T10:00',
    });
    const found = occurrencesOf([daily, moved, gone], '2027-01-04', '2027-01-08');
    assert.deepEqual(found.map((o) => o.starts_at).sort(), [
        '2027-01-04T09:00',
        '2027-01-05T13:00',
        '2027-01-07T09:00',
    ]);
    assert.equal(found.find((o) => o.event.id === 'm')?.key, 's@2027-01-05T09:00');
    // Without its series there is nothing to stand in for.
    assert.deepEqual(occurrencesOf([moved], '2027-01-04', '2027-01-08'), []);
});

test('calendar: changing one occurrence adds a row, and leaves the series as it is', () => {
    const target = occurrence([daily], '2027-01-05');
    const draft = { ...draftOf(daily), starts_at: '2027-01-05T11:00', ends_at: '2027-01-05T12:00' };
    const changes = changeOccurrence([daily], target, draft, 'this');
    assert.deepEqual([changes.update, changes.remove], [[], []]);
    assert.equal(changes.create[0]?.recurring_event_id, 's');
    assert.equal(changes.create[0].original_starts_at, '2027-01-05T09:00');
    assert.equal(changes.create[0].recurrence_rule, null);
});

test('calendar: this and following ends the old series and starts a new one', () => {
    const target = occurrence([daily], '2027-01-06');
    const draft = { ...draftOf(daily), starts_at: '2027-01-06T11:00', ends_at: '2027-01-06T12:00' };
    const changes = changeOccurrence([daily], target, draft, 'following');
    assert.equal(changes.update[0]?.draft.recurrence_rule, 'FREQ=DAILY;UNTIL=20270105');
    // Two of the five have been.
    assert.equal(changes.create[0]?.recurrence_rule, 'FREQ=DAILY;COUNT=3');
    assert.equal(changes.create[0].starts_at, '2027-01-06T11:00');
});

test('calendar: the whole series moves as far as the occurrence did, its weekdays too', () => {
    const weekly = event('w', { recurrence_rule: 'FREQ=WEEKLY;BYDAY=MO' });
    const single = event('x', {
        recurring_event_id: 'w',
        original_starts_at: '2027-01-18T09:00',
        starts_at: '2027-01-18T10:00',
        ends_at: '2027-01-18T11:00',
    });
    const target = occurrence([weekly, single], '2027-01-11');
    const draft = {
        ...draftOf(weekly),
        starts_at: '2027-01-12T09:00',
        ends_at: '2027-01-12T10:00',
    };
    const changes = changeOccurrence([weekly, single], target, draft, 'all');
    assert.equal(changes.update[0]?.draft.starts_at, '2027-01-05T09:00');
    assert.equal(changes.update[0].draft.recurrence_rule, 'FREQ=WEEKLY;BYDAY=TU');
    assert.deepEqual(changes.remove, ['x']);
});

test('calendar: new words for the whole series keep its single changes', () => {
    const single = event('x', {
        recurring_event_id: 's',
        original_starts_at: '2027-01-05T09:00',
    });
    const target = occurrence([daily, single], '2027-01-04');
    const draft = { ...draftOf(daily), title_th: 'ใหม่' };
    assert.deepEqual(changeOccurrence([daily, single], target, draft, 'all').remove, []);
});

test('calendar: deleting one cancels it, and deleting all takes the single changes too', () => {
    const single = event('x', {
        recurring_event_id: 's',
        original_starts_at: '2027-01-05T09:00',
    });
    const events = [daily, single];
    const target = occurrence(events, '2027-01-06');
    const one = removeOccurrence(events, target, 'this');
    assert.equal(one.create[0]?.status, 'CANCELLED');
    assert.equal(one.create[0].original_starts_at, '2027-01-06T09:00');
    assert.deepEqual(removeOccurrence(events, target, 'all').remove, ['x', 's']);
    const later = removeOccurrence(events, target, 'following');
    assert.equal(later.update[0]?.draft.recurrence_rule, 'FREQ=DAILY;UNTIL=20270105');
    assert.deepEqual(later.remove, []);
});

test('calendar: a reminder is due from its time until the event starts', () => {
    const events = [event('r', { reminder_minutes: [30] })];
    assert.equal(dueReminders(events, '2027-01-04T08:29').length, 0);
    assert.equal(dueReminders(events, '2027-01-04T08:30')[0]?.key, 'r#30');
    assert.equal(dueReminders(events, '2027-01-04T09:00').length, 1);
    assert.equal(dueReminders(events, '2027-01-04T09:01').length, 0);
});

test('calendar: a search looks at the words and the people, and finds the next time', () => {
    const events = [
        event('s', {
            recurrence_rule: 'FREQ=WEEKLY',
            attendees: [{ name: 'Malee', response: 'ACCEPTED' }],
        }),
        event('o', { location: 'Pool', starts_at: '2027-01-02T09:00' }),
    ];
    assert.deepEqual(
        findEvents(events, ' malee ', '2027-01-12').map((f) => f.starts_at),
        ['2027-01-18T09:00'],
    );
    assert.equal(findEvents(events, 'pool', '2027-01-12')[0]?.event.id, 'o');
});

test('calendar: the form shows the last day of a whole day, and writes the midnight after', () => {
    const whole = draftOf(
        event('a', {
            is_all_day: true,
            starts_at: '2027-01-04T00:00',
            ends_at: '2027-01-06T00:00',
        }),
    );
    const form = formOf(whole);
    assert.equal(form.start_date, '2027-01-04');
    assert.equal(form.end_date, '2027-01-05');
    assert.equal(draftFromForm(form).ends_at, '2027-01-06T00:00');
});

test('calendar: the form keeps the answers of those still invited', () => {
    const draft = draftFromForm({ attendees: 'Malee\nNiran, Malee\n\n' }, [
        { name: 'Malee', response: 'ACCEPTED' },
    ]);
    assert.deepEqual(draft.attendees, [
        { name: 'Malee', response: 'ACCEPTED' },
        { name: 'Niran', response: 'NEEDS_ACTION' },
    ]);
});

test('calendar: the end comes after the start, and a weekly series has a day', () => {
    const form = {
        start_date: '2027-01-04',
        start_time: '10:00',
        end_date: '2027-01-04',
        end_time: '09:00',
        repeat: 'WEEKLY' as const,
        interval: 1,
    };
    assert.deepEqual(
        checkForm(form).map((problem) => problem.field),
        ['end_time', 'is_on_1'],
    );
    assert.deepEqual(
        checkForm(form).map((problem) => problem.code),
        ['END_NOT_AFTER_START', 'NO_WEEKDAY'],
    );
});

test('calendar: the form refuses an interval above the longest one', () => {
    const problemsOf = (interval: number): { field: string; code: string }[] =>
        checkForm({ repeat: 'DAILY', interval });
    assert.deepEqual(problemsOf(999), []);
    assert.deepEqual(problemsOf(1000), [{ field: 'interval', code: 'ABOVE_LIMIT' }]);
});

test('calendar: a rule the form writes at the longest interval is read back', () => {
    for (const repeat of ['DAILY', 'WEEKLY', 'MONTHLY', 'YEARLY'] as const) {
        const form = { repeat, interval: MAX_RULE_INTERVAL, is_on_1: true };
        assert.deepEqual(checkForm(form), [], repeat);
        const { recurrence_rule } = draftFromForm(form);
        assert.equal(parseRule(recurrence_rule)?.interval, MAX_RULE_INTERVAL, repeat);
    }
});

const memory = (): Pick<Storage, 'getItem' | 'setItem'> => {
    const map = new Map<string, string>();
    return {
        getItem: (key) => map.get(key) ?? null,
        setItem: (key, value): void => {
            map.set(key, value);
        },
    };
};

test('calendar: a series and its changes are written and read back', async () => {
    const resources = mockResources.map((resource) => ({
        ...resource,
        seed: (): Promise<unknown> => Promise.resolve([]),
    }));
    const fetch = createMockFetch({
        resources,
        storage: memory(),
        files: createMemoryFiles(),
        prefix: '',
        basePath: '/api',
    });
    const service = new EventService({ api: new ApiClient({ baseUrl: '/api', fetch }) });

    await service.create(draftOf(daily));
    const events = await service.findAll();
    const target = occurrence(events, '2027-01-05');
    await service.apply(removeOccurrence(events, target, 'this'));
    const left = occurrencesOf(await service.findAll(), '2027-01-04', '2027-01-09');
    assert.deepEqual(
        left.map((o) => o.starts_at.slice(8, 10)),
        ['04', '06', '07', '08'],
    );
});

/** The events of this test, in the columns of the table. */
function seeded(events: ICalendarEvent[]): EventService {
    const rows = events.map(({ title, ...rest }) => ({
        ...rest,
        title_th: title.th,
        title_en: title.en,
    }));
    const resources = mockResources.map((resource) => ({
        ...resource,
        seed: (): Promise<unknown> => Promise.resolve(resource.type === 'events' ? rows : []),
    }));
    const fetch = createMockFetch({ resources, storage: memory(), prefix: '', basePath: '/api' });
    return new EventService({ api: new ApiClient({ baseUrl: '/api', fetch }) });
}

const at = (id: string, starts_at: string, more: Partial<ICalendarEvent> = {}): ICalendarEvent =>
    event(id, {
        starts_at,
        ends_at: `${starts_at.slice(0, 10)}T23:59`,
        reminder_minutes: [15],
        ...more,
    });

const change = (id: string, original: string, starts_at: string): ICalendarEvent =>
    at(id, starts_at, { recurring_event_id: 'series', original_starts_at: original });

test('calendar: what is still to start gives every reminder that all events give', async () => {
    const service = seeded([
        at('series', '2027-01-04T09:00', { recurrence_rule: 'FREQ=DAILY' }),
        at('yesterday', '2027-03-09T23:59'),
        at('midnight', '2027-03-10T00:00'),
        at('later', '2027-03-11T08:00'),
        { ...change('cancelled', '2027-03-10T09:00', '2027-03-10T09:00'), status: 'CANCELLED' },
        change('moved-on', '2027-03-09T09:00', '2027-03-11T10:00'),
        change('moved-back', '2027-03-12T09:00', '2027-03-01T09:00'),
        change('old', '2027-02-01T09:00', '2027-02-01T11:00'),
    ]);
    const all = await service.findAll();
    const upcoming = await service.findUpcoming('2027-03-10');
    assert.deepEqual(
        upcoming.map(({ id }) => id),
        ['series', 'midnight', 'later', 'cancelled', 'moved-on', 'moved-back'],
    );
    for (const now of [
        '2027-03-10T00:00',
        '2027-03-10T08:50',
        '2027-03-10T09:00',
        '2027-03-10T23:50',
    ]) {
        assert.deepEqual(dueReminders(upcoming, now), dueReminders(all, now), now);
    }
});

test('calendar: a search by the server finds what searching every event found', async () => {
    const service = seeded([
        event('title', { title: { th: 'ประชุมเช้า', en: 'Front desk briefing' } }),
        event('place', { location: 'Lobby', title: { th: 'ซ่อม', en: null } }),
        event('note', { description: 'Bring the keys' }),
        event('person', { attendees: [{ name: 'Hana Sato', response: 'ACCEPTED' }] }),
        { ...daily, title: { th: 'รายวัน', en: 'Daily briefing' } },
        event('single-change', {
            title: { th: 'ย้าย', en: 'Briefing moved' },
            recurring_event_id: 's',
            original_starts_at: '2027-01-05T09:00',
        }),
    ]);
    const all = await service.findAll();
    const keywords = [
        '',
        'briefing',
        ' BRIEFING ',
        'ประชุม',
        'lobby',
        'keys',
        'hana sato',
        // Matches across two fields, which the server is not asked for.
        'briefing lobby',
        'ซ่อม  lobby',
        'nothing',
    ];
    for (const keyword of keywords) {
        const matching = await service.findMatching(keyword);
        assert.deepEqual(
            findEvents(matching, keyword, '2027-01-04'),
            findEvents(all, keyword, '2027-01-04'),
            keyword,
        );
    }
    assert.deepEqual(
        (await service.findMatching('lobby')).map(({ id }) => id),
        ['place'],
    );
});
