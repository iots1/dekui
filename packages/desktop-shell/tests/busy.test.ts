import assert from 'node:assert/strict';
import { test } from 'node:test';

import { answerUnlessGivenUp } from '../src/widgets/busy.util.ts';
import type { IHold } from '../src/widgets/interfaces/hold.interface.ts';

/** A hold that says how often it was released, and can be given up. */
function held(): { hold: IHold; giveUp: () => void; released: () => number } {
    let released = 0;
    let giveUp: () => void = () => {};
    const ended = new Promise<void>((resolve) => {
        giveUp = resolve;
    });
    const release = (): void => {
        released += 1;
    };
    return { hold: { ended, release }, giveUp: () => giveUp(), released: () => released };
}

/** An answer that arrives when the test says so. */
function later(): { work: Promise<boolean>; arrive: () => void; fail: () => void } {
    let arrive: () => void = () => {};
    let fail: () => void = () => {};
    const work = new Promise<boolean>((resolve, reject) => {
        arrive = (): void => resolve(false);
        fail = (): void => reject(new Error('unreadable'));
    });
    return { work, arrive: () => arrive(), fail: () => fail() };
}

test('held: the keyboard is let go when the answer arrives, one that is false too', async () => {
    const { hold, released } = held();
    const { work, arrive } = later();
    const answer = answerUnlessGivenUp(work, hold);
    assert.equal(released(), 0);
    arrive();
    assert.deepEqual(await answer, { value: false });
    assert.equal(released(), 1);
});

test('held: a failure lets the keyboard go and is told', async () => {
    const { hold, released } = held();
    const { work, fail } = later();
    const answer = answerUnlessGivenUp(work, hold);
    fail();
    await assert.rejects(answer, /unreadable/);
    assert.equal(released(), 1);
});

test('held: once given up, what arrives is dropped, a failure too', async () => {
    for (const end of ['arrive', 'fail'] as const) {
        const { hold, giveUp } = held();
        const answered = later();
        const answer = answerUnlessGivenUp(answered.work, hold);
        giveUp();
        assert.equal(await answer, null);
        // A failure nobody waits for any more must not go unhandled, which would fail the run.
        answered[end]();
    }
});
