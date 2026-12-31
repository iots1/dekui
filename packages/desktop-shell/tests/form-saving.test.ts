import assert from 'node:assert/strict';
import { test } from 'node:test';

import { ApiError } from '../src/api/api-client.service.ts';
import { createFormSaving, formRefusalOf } from '../src/widgets/form-saving.util.ts';
import type { IFormSaving } from '../src/widgets/interfaces/form-saving.interface.ts';

/** A form whose save is answered when the test says so, and what was done to it in order. */
function savingForm(): {
    saving: IFormSaving<{ code: string }>;
    steps: string[];
    answer: (saved: string | null) => void;
    refuse: (error: Error) => void;
} {
    const steps: string[] = [];
    // Every save that was started is answered, so that one too many fails the test at once.
    const answers: ((saved: string | null) => void)[] = [];
    const refusals: ((error: Error) => void)[] = [];
    const saving = createFormSaving<{ code: string }, string>({
        save: ({ code }) =>
            new Promise((resolve, reject) => {
                steps.push(`save ${code ?? ''}`);
                answers.push(resolve);
                refusals.push(reject);
            }),
        hold: () => steps.push('hold'),
        release: () => steps.push('release'),
        refuse: (error) => steps.push(`refused ${error instanceof Error ? error.message : ''}`),
        done: (saved) => steps.push(`done ${saved}`),
    });
    return {
        saving,
        steps,
        answer: (saved): void => {
            for (const resolve of answers.splice(0)) resolve(saved);
        },
        refuse: (error): void => {
            for (const reject of refusals.splice(0)) reject(error);
        },
    };
}

test('a confirm holds the form until the answer, which closes it with what was saved', async () => {
    const { saving, steps, answer } = savingForm();
    assert.equal(saving.isSaving, false);
    const confirmed = saving.confirm({ code: 'A1' });
    // Esc and Cancel ask this before they close the form.
    assert.equal(saving.isSaving, true);
    assert.deepEqual(steps, ['hold', 'save A1']);
    answer('row');
    await confirmed;
    assert.equal(saving.isSaving, false);
    assert.deepEqual(steps, ['hold', 'save A1', 'done row']);
});

test('a second confirm is ignored while saving, and after the save', async () => {
    const { saving, steps, answer } = savingForm();
    const confirms = [saving.confirm({ code: 'A1' }), saving.confirm({ code: 'A2' })];
    answer('row');
    await Promise.all(confirms);
    const late = saving.confirm({ code: 'A3' });
    answer('row');
    await late;
    assert.deepEqual(steps, ['hold', 'save A1', 'done row']);
});

test('a refusal gives the form back, then says why, and the next confirm saves again', async () => {
    const { saving, steps, refuse, answer } = savingForm();
    const first = saving.confirm({ code: 'A1' });
    refuse(new Error('taken'));
    await first;
    assert.equal(saving.isSaving, false);
    assert.deepEqual(steps, ['hold', 'save A1', 'release', 'refused taken']);
    const second = saving.confirm({ code: 'A2' });
    answer('row');
    await second;
    assert.deepEqual(steps.slice(4), ['hold', 'save A2', 'done row']);
});

test('a save that wrote nothing gives the form back and says nothing', async () => {
    const { saving, steps, answer } = savingForm();
    const confirmed = saving.confirm({ code: 'A1' });
    answer(null);
    await confirmed;
    assert.equal(saving.isSaving, false);
    assert.deepEqual(steps, ['hold', 'save A1', 'release']);
});

const refusal = (pointer: string): ApiError =>
    new ApiError(409, {
        errors: [{ code: '23505', title: 'Conflict', detail: 'taken', source: { pointer } }],
    });

test('a refusal is said of the field the server names, when the form shows it', () => {
    const isShown = (field: string): boolean => field === 'code';
    assert.deepEqual(formRefusalOf(refusal('/data/attributes/code'), isShown), {
        field: 'code',
        message: refusal('/data/attributes/code').message,
    });
    assert.equal(formRefusalOf(refusal('/data/attributes/contract_number'), isShown).field, null);
    assert.deepEqual(formRefusalOf(new Error('The room is taken'), isShown), {
        field: null,
        message: 'The room is taken',
    });
});
