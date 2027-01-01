import assert from 'node:assert/strict';
import { test } from 'node:test';

import type { IRoomToday } from '../rooms/domain/interfaces/room-today.interface.ts';
import type { RoomStatus } from '../rooms/domain/types/room-status.type.ts';
import { createPlanReader } from '../rooms/presenter/plan-reader.util.ts';

const planWith = (status: RoomStatus): IRoomToday[] => [
    {
        room: {
            id: 'r5',
            number: '105',
            floor: 1,
            type_code: 'DOUBLE',
            type: { th: 'เตียงคู่', en: 'Double' },
            rate: 1500,
            status,
        },
        state: status === 'READY' ? 'ready' : 'cleaning',
        stay: null,
        guest: undefined,
    },
];

interface IQuestion {
    answer: (plan: IRoomToday[]) => void;
    fail: (error: Error) => void;
}

/** A reader whose answers come when the test says so, and what the page was given. */
function setUp(): {
    load: () => Promise<void>;
    questions: IQuestion[];
    shown: (RoomStatus | undefined)[];
    errors: unknown[];
} {
    const questions: IQuestion[] = [];
    const shown: (RoomStatus | undefined)[] = [];
    const errors: unknown[] = [];
    const load = createPlanReader({
        read: () =>
            new Promise((answer, fail) => {
                questions.push({ answer, fail });
            }),
        show: (plan) => shown.push(plan[0]?.room.status),
        onError: (error) => errors.push(error),
    });
    return { load, questions, shown, errors };
}

test('a plan asked for before a room was marked ready does not put it back', async () => {
    const { load, questions, shown } = setUp();
    const before = load();
    const after = load();
    questions[1]?.answer(planWith('READY'));
    await after;
    questions[0]?.answer(planWith('CLEANING'));
    await before;
    assert.deepEqual(shown, ['READY']);
});

test('a read that a newer one has overtaken fails without a word', async () => {
    const { load, questions, shown, errors } = setUp();
    const before = load();
    const after = load();
    questions[0]?.fail(new Error('too late'));
    await before;
    questions[1]?.answer(planWith('READY'));
    await after;
    assert.deepEqual(errors, []);
    assert.deepEqual(shown, ['READY']);
});

test('the latest read says that it failed', async () => {
    const { load, questions, shown, errors } = setUp();
    const failure = new Error('no answer');
    const asked = load();
    questions[0]?.fail(failure);
    await asked;
    assert.deepEqual(errors, [failure]);
    assert.deepEqual(shown, []);
});
