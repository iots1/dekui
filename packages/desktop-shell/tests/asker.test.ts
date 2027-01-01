/** A box that asks as the user types: only the newest question is still wanted. */
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { createAsker } from '../src/utils/asker.util.ts';

interface IAsked {
    keyword: string;
    signal: AbortSignal;
    answer: (found: string[]) => void;
    fail: (error: unknown) => void;
}

/** A search that answers when the test says so, and writes down what it was asked. */
function slowSearch(): {
    asked: IAsked[];
    search: (keyword: string, signal: AbortSignal) => Promise<string[]>;
} {
    const asked: IAsked[] = [];
    return {
        asked,
        search: (keyword, signal) =>
            new Promise<string[]>((answer, fail) => {
                asked.push({ keyword, signal, answer, fail });
            }),
    };
}

test('the answer to the only question is handed on', async () => {
    const { asked, search } = slowSearch();
    const asker = createAsker(search);
    const found = asker.ask('ha');
    const [first] = asked;
    assert.equal(first?.keyword, 'ha');
    assert.equal(first.signal.aborted, false);
    first.answer(['hana']);
    assert.deepEqual(await found, ['hana']);
    assert.equal(first.signal.aborted, false);
});

test('a newer question gives up the one before it, whose answer is not handed on', async () => {
    const { asked, search } = slowSearch();
    const asker = createAsker(search);
    const early = asker.ask('h');
    const late = asker.ask('ha');
    const [first, second] = asked;
    assert.equal(first?.signal.aborted, true);
    assert.equal(second?.signal.aborted, false);
    // The early answer comes last: it is still not the one that counts.
    second.answer(['hana']);
    first.answer(['hana', 'hugo']);
    assert.deepEqual(await late, ['hana']);
    assert.equal(await early, undefined);
});

test('a question that is dropped is given up, and has no answer', async () => {
    const { asked, search } = slowSearch();
    const asker = createAsker(search);
    const found = asker.ask('ha');
    asker.drop();
    const [first] = asked;
    assert.equal(first?.signal.aborted, true);
    first.answer(['hana']);
    assert.equal(await found, undefined);
});

test('a question that fails because it was given up has no answer, and fails nobody', async () => {
    const { asked, search } = slowSearch();
    const asker = createAsker(search);
    const found = asker.ask('ha');
    asker.drop();
    asked[0]?.fail(new Error('given up'));
    assert.equal(await found, undefined);
});

test('a question that fails while it is still wanted fails the one who asked', async () => {
    const { asked, search } = slowSearch();
    const asker = createAsker(search);
    const failure = new Error('no server');
    const found = asker.ask('ha');
    asked[0]?.fail(failure);
    await assert.rejects(found, (error) => error === failure);
});

test('after a drop the next question is asked and answered as any other', async () => {
    const { asked, search } = slowSearch();
    const asker = createAsker(search);
    void asker.ask('h');
    asker.drop();
    asker.drop();
    const found = asker.ask('ha');
    const [, second] = asked;
    assert.equal(second?.signal.aborted, false);
    second.answer(['hana']);
    assert.deepEqual(await found, ['hana']);
});
