/** What is said before a guest is deleted, the failure to find out included. */
import assert from 'node:assert/strict';
import { test } from 'node:test';

import type { IGuest } from '../guests/domain/interfaces/guest.interface.ts';
import { mayDelete } from '../guests/presenter/guest-delete.util.ts';

const hana: IGuest = {
    id: 'g1',
    name: { th: 'ฮานะ', en: 'Hana' },
    phone: '1',
    email: null,
    address: null,
};

async function asked(
    hasStays: () => Promise<boolean | undefined>,
): Promise<{ answer: boolean; told: string[] }> {
    const told: string[] = [];
    const answer = await mayDelete(hana, {
        hasStays,
        toast: (text, tone) => told.push(`${tone ?? ''}: ${text}`),
    });
    return { answer, told };
}

test('a guest without stays may be deleted, and nothing is said', async () => {
    assert.deepEqual(await asked(() => Promise.resolve(false)), { answer: true, told: [] });
});

test('a guest with stays may not', async () => {
    const { answer, told } = await asked(() => Promise.resolve(true));
    assert.equal(answer, false);
    assert.equal(told.length, 1);
});

test('with no answer to act on, nothing is deleted nor said', async () => {
    assert.deepEqual(await asked(() => Promise.resolve(undefined)), { answer: false, told: [] });
});

test('a question the server does not answer is told, and the guest stays', async () => {
    const failed = await asked(() => Promise.reject(new Error('The server is away')));
    assert.deepEqual(failed, { answer: false, told: ['error: The server is away'] });
});
