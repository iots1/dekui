import assert from 'node:assert/strict';
import { test } from 'node:test';

import type { IEndingInput } from '../contracts/domain/interfaces/ending-input.interface.ts';
import type { IContract } from '../contracts/domain/models/contract.model.ts';
import {
    checkEnding,
    endContract,
    settlementOf,
} from '../contracts/domain/usecases/ending.usecase.ts';

const contract: IContract = {
    id: 'c1',
    contract_number: 'L-2027-0001',
    status: 'SIGNED',
    guest_id: 'g1',
    room_id: 'r1',
    start_date: '2027-01-01',
    months: 12,
    monthly_rent: 5000,
    deposit_amount: 10000,
    advance_rent: 5000,
    payment_due_day: 5,
    signed_date: '2026-12-30',
    reservation_id: 's1',
    lessor_name: 'a',
    lessor_address: 'b',
    lessor_phone: 'c',
    lessor_signatory: 'd',
    tenant_name: 'e',
    tenant_address: 'f',
    tenant_phone: 'g',
    ended_by: null,
    notice_date: null,
    move_out_date: null,
    damage_amount: null,
    unpaid_amount: null,
    prepaid_rent: null,
    deposit_refund: null,
    refund_due_date: null,
    tenant_owes: null,
};

const input: IEndingInput = {
    ended_by: 'TENANT',
    notice_date: '2027-08-01',
    move_out_date: '2027-09-15',
    damage_amount: 0,
    unpaid_amount: 0,
    prepaid_rent: 0,
};

test('ending: a clean room gets the whole deposit back within 7 days', () => {
    const settlement = settlementOf(contract, input);
    assert.equal(settlement.deposit_refund, 10000);
    assert.equal(settlement.refund_due_date, '2027-09-22');
    assert.equal(settlement.tenant_owes, 0);
    assert.deepEqual(settlement.breaches, []);
});

test('ending: damage takes from the deposit and allows 14 days', () => {
    const settlement = settlementOf(contract, { ...input, damage_amount: 1500 });
    assert.equal(settlement.deposit_refund, 8500);
    assert.equal(settlement.refund_due_date, '2027-09-29');
});

test('ending: what the deposit does not cover is still owed', () => {
    const settlement = settlementOf(contract, {
        ...input,
        damage_amount: 9000,
        unpaid_amount: 4000,
    });
    assert.equal(settlement.deposit_refund, 0);
    assert.equal(settlement.tenant_owes, 3000);
});

test('ending: leaving early keeps the deposit whole even without the right to leave', () => {
    const early = { ...input, notice_date: '2027-02-20', move_out_date: '2027-03-01' };
    const settlement = settlementOf(contract, { ...early, unpaid_amount: 100 });
    assert.deepEqual(
        settlement.breaches.map(({ code }) => code),
        ['UNDER_HALF_TERM', 'SHORT_NOTICE', 'MONEY_OWED'],
    );
    // Only what is owed comes out: nothing is forfeited.
    assert.equal(settlement.deposit_refund, 9900);
});

test('ending: the lessor ending it, or the term being over, needs no right of the tenant', () => {
    const early = { ...input, notice_date: '2027-02-20', move_out_date: '2027-03-01' };
    assert.deepEqual(settlementOf(contract, { ...early, ended_by: 'LESSOR' }).breaches, []);
    const over = { ...input, move_out_date: '2028-01-01', notice_date: '2027-12-30' };
    assert.deepEqual(settlementOf(contract, over).breaches, []);
});

test('ending: dates and amounts that cannot be are refused', () => {
    const today = '2027-08-01';
    const field = (over: Partial<IEndingInput>): string | undefined =>
        checkEnding(contract, { ...input, ...over }, today)[0]?.field;
    assert.equal(field({}), undefined);
    assert.equal(field({ notice_date: '2027-08-02' }), 'notice_date');
    assert.equal(field({ move_out_date: '2026-12-31' }), 'move_out_date');
    assert.equal(field({ move_out_date: '2028-01-02' }), 'move_out_date');
    assert.equal(field({ move_out_date: '2027-07-01' }), 'move_out_date');
    assert.equal(field({ damage_amount: -1 }), 'damage_amount');
    // "The term is over" must not be a way around the right to leave early.
    assert.equal(field({ ended_by: 'TERM' }), 'move_out_date');
});

test('ending: only a signed contract ends', () => {
    const today = '2027-08-01';
    assert.equal(endContract(contract, input, today).result?.ending.deposit_refund, 10000);
    const draft: IContract = { ...contract, status: 'DRAFT' };
    assert.equal(endContract(draft, input, today).error?.code, 'NOT_SIGNED');
});
