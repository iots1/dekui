import assert from 'node:assert/strict';
import { test } from 'node:test';
import { addDays, ApiClient, ApiError } from '@dekui/desktop-shell';
import { createMemoryFiles, createMockFetch } from '@dekui/desktop-shell/mock';

import { MAX_RULE_INTERVAL } from '../calendar/domain/constants/recurrence.constants.ts';
import type { IEventDraft } from '../calendar/domain/interfaces/event-draft.interface.ts';
import type { IEventForm } from '../calendar/domain/interfaces/event-form.interface.ts';
import type { IOccurrence } from '../calendar/domain/interfaces/occurrence.interface.ts';
import type { IRule } from '../calendar/domain/interfaces/rule.interface.ts';
import type { ICalendarEvent } from '../calendar/domain/models/calendar-event.model.ts';
import {
    isUnreadRule,
    reminderLeadOf,
    rulePartsOf,
} from '../calendar/domain/usecases/describe.usecase.ts';
import { draftOf } from '../calendar/domain/usecases/event-draft.usecase.ts';
import {
    checkForm,
    draftFromForm,
    formOf,
    ruleAfterEdit,
} from '../calendar/domain/usecases/event-form.usecase.ts';
import {
    formatRule,
    occurrencesOf,
    parseRule,
    startsOf,
} from '../calendar/domain/usecases/recurrence.usecase.ts';
import { dueReminders } from '../calendar/domain/usecases/reminder.usecase.ts';
import { findEvents } from '../calendar/domain/usecases/search.usecase.ts';
import {
    changeOccurrence,
    removeOccurrence,
    seriesIdOf,
    shownOf,
} from '../calendar/domain/usecases/series.usecase.ts';
import { EventRepository } from '../calendar/infrastructure/repositories/event.repository.ts';
import { describeRule } from '../calendar/presenter/describe.util.ts';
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
            ['broken@2027-01-04T09:00', 'good@2027-01-04T09:00', 'good@2027-01-05T09:00'],
            recurrence_rule,
        );
    }
});

const unreadRule = 'FREQ=HOURLY;COUNT=3';
const unread = event('u', { recurrence_rule: unreadRule });

const standIn = (
    id: string,
    original: string,
    more: Partial<ICalendarEvent> = {},
): ICalendarEvent =>
    event(id, {
        recurring_event_id: 'u',
        original_starts_at: original,
        starts_at: original,
        ends_at: `${original.slice(0, 10)}T10:00`,
        ...more,
    });

const shown = (events: ICalendarEvent[]): [string, string][] =>
    occurrencesOf(events, '2027-01-04', '2027-01-08').map(({ key, event: row }) => [key, row.id]);

test('calendar: a series whose rule cannot be read happens once, at its own start', () => {
    const [found, ...others] = occurrencesOf([unread], '2027-01-04', '2027-01-11');
    assert.deepEqual(others, []);
    assert.equal(found?.series, unread);
    assert.equal(found.originalStart, '2027-01-04T09:00');
    assert.equal(found.key, 'u@2027-01-04T09:00');
    assert.deepEqual(occurrencesOf([unread], '2027-01-05', '2027-01-11'), []);
    assert.deepEqual(occurrencesOf([unread], '2026-12-28', '2027-01-04'), []);
    assert.deepEqual(shown([{ ...unread, status: 'CANCELLED' }]), []);
});

test('calendar: a change to a series whose rule cannot be read stands in for it', () => {
    const changed = standIn('x', '2027-01-04T09:00', { starts_at: '2027-01-04T09:30' });
    assert.deepEqual(shown([unread, changed]), [['u@2027-01-04T09:00', 'x']]);
    const gone = standIn('g', '2027-01-04T09:00', { status: 'CANCELLED' });
    assert.deepEqual(shown([unread, gone]), []);
    assert.deepEqual(shown([unread, standIn('y', '2027-01-05T09:00')]), [
        ['u@2027-01-04T09:00', 'u'],
        ['u@2027-01-05T09:00', 'y'],
    ]);
});

test('calendar: deleting all of a series whose rule cannot be read takes its changes too', () => {
    const events = [unread, standIn('x', '2027-01-05T09:00')];
    const target = occurrence(events, '2027-01-04');
    assert.deepEqual(removeOccurrence(events, target, 'all').remove, ['x', 'u']);
});

test('calendar: a rule that cannot be read is kept by the series it cannot end', () => {
    const events = [unread, standIn('x', '2027-01-05T09:00'), standIn('y', '2027-01-06T09:00')];
    const target = occurrence(events, '2027-01-06');
    const removed = removeOccurrence(events, target, 'following');
    assert.equal(removed.update[0]?.draft.recurrence_rule, unreadRule);
    assert.deepEqual(removed.remove, ['y']);
    const changed = changeOccurrence(events, target, draftOf(target.event), 'following');
    assert.equal(changed.update[0]?.draft.recurrence_rule, unreadRule);
});

test('calendar: moving or answering keeps a rule that cannot be read', () => {
    const target = occurrence([unread], '2027-01-04');
    // What the page writes for an occurrence carries the rule of its series.
    const draft = {
        ...draftOf(target.event),
        recurrence_rule: target.series?.recurrence_rule ?? null,
        starts_at: '2027-01-05T09:00',
        ends_at: '2027-01-05T10:00',
    };
    assert.equal(draft.recurrence_rule, unreadRule);
    const all = changeOccurrence([unread], target, draft, 'all');
    assert.equal(all.update[0]?.draft.recurrence_rule, unreadRule);
    const one = changeOccurrence([unread], target, draft, 'this');
    assert.deepEqual([one.update, one.remove], [[], []]);
    assert.equal(one.create[0]?.original_starts_at, '2027-01-04T09:00');
});

/** The dialog gives back what it was shown, but for what was typed. */
const typed = (before: IEventDraft, more: Partial<IEventForm>): string | null =>
    ruleAfterEdit(before, { ...formOf(before), ...more });

test('calendar: a rule stays as written while the repeat fields are left alone', () => {
    for (const recurrence_rule of [
        unreadRule,
        'FREQ=WEEKLY',
        'FREQ=DAILY;INTERVAL=1',
        'FREQ=MONTHLY;BYDAY=MO;COUNT=3',
    ]) {
        const before = draftOf(event('e', { recurrence_rule }));
        assert.equal(typed(before, { title_th: 'ใหม่' }), recurrence_rule);
        // Fields the rule is not made of, or that are not on screen.
        assert.equal(typed(before, { start_time: '11:00', location: 'Pool' }), recurrence_rule);
        if (formOf(before).ends === 'NEVER') {
            assert.equal(typed(before, { until: '2027-12-31', count: 2 }), recurrence_rule);
        }
    }
    assert.equal(typed(draftOf(event('e')), { title_th: 'ใหม่' }), null);
});

test('calendar: a new repeat replaces the rule', () => {
    assert.equal(typed(draftOf(unread), { repeat: 'DAILY' }), 'FREQ=DAILY');
    const weekly = draftOf(event('w', { recurrence_rule: 'FREQ=WEEKLY' }));
    assert.equal(typed(weekly, { interval: 2 }), 'FREQ=WEEKLY;INTERVAL=2;BYDAY=MO');
    assert.equal(typed(weekly, { is_on_2: true }), 'FREQ=WEEKLY;BYDAY=MO,TU');
    assert.equal(typed(weekly, { repeat: 'NONE' }), null);
});

test('calendar: a weekly series moved to another weekday in the form falls on that day', () => {
    for (const [written, expected] of [
        ['FREQ=WEEKLY', 'FREQ=WEEKLY'],
        ['FREQ=WEEKLY;BYDAY=MO', 'FREQ=WEEKLY;BYDAY=TU'],
    ]) {
        const weekly = event('w', { recurrence_rule: written ?? null });
        const target = occurrence([weekly], '2027-01-11');
        const before = {
            ...draftOf(weekly),
            starts_at: target.starts_at,
            ends_at: target.ends_at,
        };
        const values = { ...formOf(before), start_date: '2027-01-12', end_date: '2027-01-12' };
        const draft = { ...draftFromForm(values), recurrence_rule: ruleAfterEdit(before, values) };
        const next = changeOccurrence([weekly], target, draft, 'all').update[0]?.draft;
        assert.ok(next !== undefined);
        assert.equal(next.recurrence_rule, expected);
        const moved = { ...weekly, starts_at: next.starts_at, ends_at: next.ends_at };
        assert.deepEqual(
            occurrencesOf(
                [{ ...moved, recurrence_rule: next.recurrence_rule }],
                '2027-01-04',
                '2027-01-20',
            ).map((found) => found.starts_at),
            ['2027-01-05T09:00', '2027-01-12T09:00', '2027-01-19T09:00'],
            written,
        );
    }
});

test('calendar: a rule that cannot be read is said, and no rule is not', () => {
    assert.equal(isUnreadRule(null), false);
    assert.equal(isUnreadRule('FREQ=DAILY'), false);
    for (const text of brokenRules) assert.equal(isUnreadRule(text), true, text);
    assert.equal(describeRule(null), '');
    assert.notEqual(describeRule(unreadRule), '');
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
    assert.deepEqual(found.map((shown) => shown.starts_at).sort(), [
        '2027-01-04T09:00',
        '2027-01-05T13:00',
        '2027-01-07T09:00',
    ]);
    assert.equal(found.find((shown) => shown.event.id === 'm')?.key, 's@2027-01-05T09:00');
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

/** The starts that January shows once the occurrence of `day` is moved to `to`, with those after. */
function startsAfterMove(events: ICalendarEvent[], day: string, to: string): string[] {
    const target = occurrence(events, day);
    const draft = {
        ...draftOf(target.event),
        recurrence_rule: target.series?.recurrence_rule ?? null,
        starts_at: `${to}T09:00`,
        ends_at: `${to}T10:00`,
    };
    const { create, update, remove } = changeOccurrence(events, target, draft, 'following');
    const kept = events
        .filter(({ id }) => !remove.includes(id))
        .map((row) => ({
            ...row,
            ...update.find(({ id }) => id === row.id)?.draft,
            title: row.title,
        }));
    const added = create.map((row, index) => event(`new${index}`, row));
    return occurrencesOf([...kept, ...added], '2027-01-01', '2027-02-01')
        .map(({ starts_at }) => starts_at.slice(0, 10))
        .sort();
}

test('calendar: this and following moved to another weekday fall on that day', () => {
    const weekly = (recurrence_rule: string): ICalendarEvent => event('w', { recurrence_rule });
    for (const [rule_text, day, to, expected] of [
        ['FREQ=WEEKLY;BYDAY=MO', '11', '12', ['04', '12', '19', '26']],
        ['FREQ=WEEKLY', '11', '12', ['04', '12', '19', '26']],
        // Back over the start of the week.
        ['FREQ=WEEKLY;BYDAY=MO', '11', '10', ['04', '10', '17', '24', '31']],
        ['FREQ=WEEKLY;BYDAY=MO,WE', '13', '14', ['04', '06', '11', '14', '19', '21', '26', '28']],
        ['FREQ=WEEKLY;BYDAY=MO;COUNT=3', '11', '12', ['04', '12', '19']],
        // The last one, moved past the end of its series.
        ['FREQ=WEEKLY;BYDAY=MO;UNTIL=20270118', '18', '19', ['04', '11', '19']],
        ['FREQ=DAILY;UNTIL=20270105', '05', '07', ['04', '07']],
    ] as const) {
        assert.deepEqual(
            startsAfterMove([weekly(rule_text)], `2027-01-${day}`, `2027-01-${to}`),
            expected.map((found) => `2027-01-${found}`),
            `${rule_text} from ${day} to ${to}`,
        );
    }
});

test('calendar: an occurrence that had moved already takes the following ones to its new day', () => {
    const weekly = event('w', { recurrence_rule: 'FREQ=WEEKLY;BYDAY=MO' });
    const moved = event('x', {
        recurring_event_id: 'w',
        original_starts_at: '2027-01-11T09:00',
        starts_at: '2027-01-12T09:00',
        ends_at: '2027-01-12T10:00',
    });
    const events = [weekly, moved];
    const expected = (days: string[]): string[] => days.map((day) => `2027-01-${day}`);
    assert.deepEqual(
        startsAfterMove(events, '2027-01-12', '2027-01-13'),
        expected(['04', '13', '20', '27']),
    );
    // Only its words changed: the day it stands on is the day of those after it.
    assert.deepEqual(
        startsAfterMove(events, '2027-01-12', '2027-01-12'),
        expected(['04', '12', '19', '26']),
    );
});

test('calendar: this and following keep the rule as written while nothing in it moves', () => {
    const weekly = event('w', { recurrence_rule: 'FREQ=WEEKLY;INTERVAL=1;BYDAY=MO' });
    const target = occurrence([weekly], '2027-01-11');
    const draft = {
        ...draftOf(weekly),
        starts_at: '2027-01-11T11:00',
        ends_at: '2027-01-11T12:00',
    };
    const { create } = changeOccurrence([weekly], target, draft, 'following');
    assert.equal(create[0]?.recurrence_rule, weekly.recurrence_rule);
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
    const draft = { ...draftOf(daily), title: { th: 'ใหม่', en: null } };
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
        findEvents(events, ' malee ', '2027-01-12').map((match) => match.starts_at),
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
    const service = new EventRepository({ api: new ApiClient({ baseUrl: '/api', fetch }) });

    await service.create(draftOf(daily));
    const events = await service.findAll();
    const target = occurrence(events, '2027-01-05');
    const removal = { scope: 'this' as const, shown: shownOf(target) };
    await service.removeOccurrence(seriesIdOf(target), removal);
    const left = occurrencesOf(await service.findAll(), '2027-01-04', '2027-01-09');
    assert.deepEqual(
        left.map((shown) => shown.starts_at.slice(8, 10)),
        ['04', '06', '07', '08'],
    );
});

/** The events of this test, in the columns of the table. */
function seeded(events: ICalendarEvent[]): EventRepository {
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
    return new EventRepository({ api: new ApiClient({ baseUrl: '/api', fetch }) });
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

test('what a search reads of the events is given up with the search', async () => {
    const service = seeded([]);
    await assert.rejects(
        service.findMatching('lobby', { signal: AbortSignal.abort() }),
        (error) => error instanceof ApiError && error.isAborted,
    );
});
