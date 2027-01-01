/** The paper of a contract and its scans show the answer to the latest question, and no other. */
import assert from 'node:assert/strict';
import { test } from 'node:test';

import type { IContractFile } from '../contracts/domain/models/contract-file.model.ts';
import type { ContractStatus } from '../contracts/domain/types/contract-status.type.ts';
import type { ILeaseRecords } from '../contracts/presenter/interfaces/lease-records.interface.ts';
import { createLeaseReader } from '../contracts/presenter/lease-reader.util.ts';
import { createScanListReader } from '../contracts/presenter/scan-list-reader.util.ts';

const leaseWith = (status: ContractStatus): ILeaseRecords => ({
    contract: {
        id: 'c1',
        contract_number: 'L-2027-0001',
        status,
        guest_id: 'g1',
        room_id: 'r1',
        start_date: '2027-03-01',
        months: 12,
        monthly_rent: 5000,
        deposit_amount: 10000,
        advance_rent: 5000,
        payment_due_day: 5,
        signed_date: null,
        reservation_id: null,
        lessor_name: null,
        lessor_address: null,
        lessor_phone: null,
        lessor_signatory: null,
        tenant_name: null,
        tenant_address: null,
        tenant_phone: null,
        ended_by: null,
        notice_date: null,
        move_out_date: null,
        damage_amount: null,
        unpaid_amount: null,
        prepaid_rent: null,
        deposit_refund: null,
        refund_due_date: null,
        tenant_owes: null,
    },
    guest: { id: 'g1', name: { th: 'ฮานะ', en: 'Hana' }, phone: '1', email: null, address: null },
    room: {
        id: 'r1',
        number: '101',
        floor: 1,
        type_code: 'SINGLE',
        type: { th: 'เตียงเดี่ยว', en: 'Single' },
        rate: 1200,
        status: 'READY',
    },
});

const scan = (name: string): IContractFile => ({
    id: name,
    contract_id: 'c1',
    file_name: name,
    content_type: 'application/pdf',
    size: 8,
});

interface IQuestion<Answer> {
    answer: (value: Answer) => void;
    fail: (error: Error) => void;
}

/** Reads whose answers come when the test says so. */
function held<Answer>(): { questions: IQuestion<Answer>[]; ask: () => Promise<Answer> } {
    const questions: IQuestion<Answer>[] = [];
    const ask = (): Promise<Answer> =>
        new Promise((answer, fail) => {
            questions.push({ answer, fail });
        });
    return { questions, ask };
}

/** Lets what waits for an answer go on to its next question. */
const settle = (): Promise<void> =>
    new Promise((resolve) => {
        setImmediate(resolve);
    });

function setUp(): {
    load: () => Promise<void>;
    leases: IQuestion<ILeaseRecords | null>[];
    scans: IQuestion<undefined>[];
    seen: string[];
    errors: unknown[];
} {
    const leases = held<ILeaseRecords | null>();
    const scans = held<undefined>();
    const seen: string[] = [];
    const errors: unknown[] = [];
    const load = createLeaseReader({
        read: leases.ask,
        show: ({ contract }) => seen.push(`show ${contract.status}`),
        onGone: () => seen.push('gone'),
        readScans: (contractId) => {
            seen.push(`scans of ${contractId}`);
            return scans.ask();
        },
        focus: () => seen.push('focus'),
        onError: (error) => errors.push(error),
    });
    return { load, leases: leases.questions, scans: scans.questions, seen, errors };
}

test('a draft that was asked for before the signing does not come back over it', async () => {
    const { load, leases, scans, seen } = setUp();
    const before = load();
    const after = load();
    leases[1]?.answer(leaseWith('SIGNED'));
    await settle();
    scans[0]?.answer(undefined);
    await after;
    leases[0]?.answer(leaseWith('DRAFT'));
    await before;
    assert.deepEqual(seen, ['show SIGNED', 'scans of c1', 'focus']);
});

test('a read of a contract that was overtaken fails without a word', async () => {
    const { load, leases, seen, errors } = setUp();
    const before = load();
    const after = load();
    leases[0]?.fail(new Error('too late'));
    await before;
    leases[1]?.answer(leaseWith('DRAFT'));
    await after;
    assert.deepEqual(errors, []);
    assert.deepEqual(seen, ['show DRAFT', 'focus']);
});

test('a read that was overtaken does not say that the tenant or the room is gone', async () => {
    const { load, leases, seen } = setUp();
    const before = load();
    const after = load();
    leases[1]?.answer(leaseWith('DRAFT'));
    await after;
    leases[0]?.answer(null);
    await before;
    assert.deepEqual(seen, ['show DRAFT', 'focus']);
});

test('a read that was overtaken does not go on to read the scans', async () => {
    const { load, leases, scans, seen } = setUp();
    const before = load();
    const after = load();
    leases[0]?.answer(leaseWith('SIGNED'));
    await settle();
    // Had it asked for the scans, it would now wait for them.
    scans[0]?.answer(undefined);
    await before;
    leases[1]?.answer(leaseWith('DRAFT'));
    await after;
    assert.deepEqual(seen, ['show DRAFT', 'focus']);
});

test('a read overtaken while its scans are on the way gives no focus and says nothing', async () => {
    const { load, leases, scans, seen, errors } = setUp();
    const before = load();
    leases[0]?.answer(leaseWith('SIGNED'));
    await settle();
    const after = load();
    scans[0]?.answer(undefined);
    await before;
    assert.deepEqual(seen, ['show SIGNED', 'scans of c1']);
    const last = load();
    leases[1]?.fail(new Error('too late'));
    await after;
    leases[2]?.answer(null);
    await last;
    assert.deepEqual(errors, []);
});

test('the scans of a read that was overtaken fail without a word', async () => {
    const { load, leases, scans, seen, errors } = setUp();
    const before = load();
    leases[0]?.answer(leaseWith('SIGNED'));
    await settle();
    const after = load();
    scans[0]?.fail(new Error('too late'));
    await before;
    leases[1]?.answer(leaseWith('DRAFT'));
    await after;
    assert.deepEqual(errors, []);
    assert.deepEqual(seen, ['show SIGNED', 'scans of c1', 'show DRAFT', 'focus']);
});

test('the latest read says that it failed, and that the tenant or the room is gone', async () => {
    const { load, leases, seen, errors } = setUp();
    const failure = new Error('no answer');
    const failing = load();
    leases[0]?.fail(failure);
    await failing;
    assert.deepEqual(errors, [failure]);
    const asked = load();
    leases[1]?.answer(null);
    await asked;
    assert.deepEqual(seen, ['gone']);
});

test('the latest read says that the scans could not be read, and gives no focus', async () => {
    const { load, leases, scans, seen, errors } = setUp();
    const failure = new Error('no answer');
    const asked = load();
    leases[0]?.answer(leaseWith('ENDED'));
    await settle();
    scans[0]?.fail(failure);
    await asked;
    assert.deepEqual(errors, [failure]);
    assert.deepEqual(seen, ['show ENDED', 'scans of c1']);
});

function setUpList(): {
    load: (contractId: string) => Promise<void>;
    questions: IQuestion<IContractFile[]>[];
    shown: string[][];
} {
    const lists = held<IContractFile[]>();
    const shown: string[][] = [];
    const load = createScanListReader({ findAll: lists.ask }, (files) => {
        shown.push(files.map(({ file_name }) => file_name));
    });
    return { load, questions: lists.questions, shown };
}

test('a list of scans asked for before a file was added does not cover the newer one', async () => {
    const { load, questions, shown } = setUpList();
    const before = load('c1');
    const after = load('c1');
    questions[1]?.answer([scan('signed.pdf')]);
    await after;
    questions[0]?.answer([]);
    await before;
    assert.deepEqual(shown, [['signed.pdf']]);
});

test('a list of scans that was overtaken fails without a word', async () => {
    const { load, questions, shown } = setUpList();
    const before = load('c1');
    const after = load('c1');
    questions[0]?.fail(new Error('too late'));
    await before;
    questions[1]?.answer([scan('signed.pdf')]);
    await after;
    assert.deepEqual(shown, [['signed.pdf']]);
});

test('the latest list of scans fails to who asked for it', async () => {
    const { load, questions, shown } = setUpList();
    const asked = load('c1');
    questions[0]?.fail(new Error('no answer'));
    await assert.rejects(asked, /no answer/);
    assert.deepEqual(shown, []);
});
