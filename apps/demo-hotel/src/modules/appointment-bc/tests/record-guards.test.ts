import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Guard } from '@dekui/desktop-shell';

import { isContractFile } from '../contracts/domain/models/contract-file.model.ts';
import { isContract } from '../contracts/domain/models/contract.model.ts';
import {
    isContractEndRefusal,
    isEndingInput,
} from '../contracts/domain/usecases/ending.usecase.ts';
import { isContractPaper, isSigningRefusal } from '../contracts/domain/usecases/signing.usecase.ts';
import { isReservation } from '../reservations/domain/models/reservation.model.ts';
import {
    isCheckInRefusal,
    isCheckOutRefusal,
} from '../reservations/domain/stay-refusal-guard.util.ts';

/** Accepts the record, and refuses it when any one field is gone. */
function assertEveryField<Value>(isRecord: Guard<Value>, record: object): void {
    assert.equal(isRecord(record), true);
    for (const field of Object.keys(record)) {
        const without = Object.fromEntries(Object.entries(record).filter(([key]) => key !== field));
        assert.equal(isRecord(without), false, field);
    }
}

const stay = {
    id: 's1',
    guest_id: 'g1',
    room_id: 'r1',
    arrival_date: '2027-03-10',
    departure_date: '2027-03-11',
    status: 'BOOKED',
};

/** A draft: what signing and ending write is null. */
const draft = {
    id: 'c1',
    contract_number: 'L-2027-0001',
    status: 'DRAFT',
    guest_id: 'g1',
    room_id: 'r1',
    start_date: '2027-04-01',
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
};

test('a reservation has every field and a known status', () => {
    assertEveryField(isReservation, stay);
    assert.equal(isReservation({ ...stay, status: 'WAITING' }), false);
});

test('a contract has every field, a known status and numbers for amounts', () => {
    assertEveryField(isContract, draft);
    assert.equal(isContract({ ...draft, status: 'BOOKED' }), false);
    assert.equal(isContract({ ...draft, monthly_rent: '5000' }), false);
    assert.equal(isContract({ ...draft, damage_amount: '0' }), false);
});

test('a kept file has every field', () => {
    const file = {
        id: 'a1',
        contract_id: 'c1',
        file_name: 'scan.pdf',
        content_type: 'application/pdf',
        size: 12,
    };
    assertEveryField(isContractFile, file);
});

test('a refused check-in is known by its code, and names the room where its words do', () => {
    assert.equal(isCheckInRefusal({ code: 'NOT_DUE' }), true);
    assert.equal(isCheckInRefusal({ code: 'ROOM_NOT_READY', room: '101' }), true);
    assert.equal(isCheckInRefusal({ code: 'ROOM_NOT_READY' }), false);
    assert.equal(isCheckInRefusal({ code: 'NOT_CHECKED_IN' }), false);
});

test('a refused check-out is known by its code', () => {
    assert.equal(isCheckOutRefusal({ code: 'NOT_CHECKED_IN' }), true);
    assert.equal(isCheckOutRefusal({}), false);
    assert.equal(isCheckOutRefusal({ code: 'FORBIDDEN' }), false);
});

test('the paper that was confirmed has every term and party', () => {
    const paper = {
        guest_id: 'g1',
        room_id: 'r1',
        start_date: '2027-04-01',
        months: 12,
        monthly_rent: 5000,
        deposit_amount: 10000,
        advance_rent: 5000,
        payment_due_day: 5,
        lessor_name: 'a',
        lessor_address: 'b',
        lessor_phone: 'c',
        lessor_signatory: 'd',
        tenant_name: 'e',
        tenant_address: 'f',
        tenant_phone: 'g',
    };
    assertEveryField(isContractPaper, paper);
    assert.equal(isContractPaper({ ...paper, months: '12' }), false);
});

test('a refused signing is known by its code, and names the room where its words do', () => {
    assert.equal(isSigningRefusal({ code: 'ALREADY_SIGNED' }), true);
    assert.equal(isSigningRefusal({ code: 'ROOM_TAKEN', room: '101' }), true);
    assert.equal(isSigningRefusal({ code: 'ROOM_TAKEN' }), false);
    assert.equal(isSigningRefusal({ code: 'NOT_CHECKED_IN' }), false);
});

test('what ends a contract has every field and a known side that ended it', () => {
    const input = {
        ended_by: 'TENANT',
        notice_date: '2027-08-01',
        move_out_date: '2027-09-15',
        damage_amount: 0,
        unpaid_amount: 0,
        prepaid_rent: 0,
    };
    assertEveryField(isEndingInput, input);
    assert.equal(isEndingInput({ ...input, ended_by: 'BANK' }), false);
    assert.equal(isEndingInput({ ...input, damage_amount: '0' }), false);
});

test('a refused ending is known by its code, and names the room where its words do', () => {
    assert.equal(isContractEndRefusal({ code: 'NOT_SIGNED' }), true);
    assert.equal(isContractEndRefusal({ code: 'ROOM_CLOSED', room: '101' }), true);
    assert.equal(isContractEndRefusal({ code: 'ROOM_CLOSED' }), false);
    assert.equal(isContractEndRefusal({ code: 'ALREADY_SIGNED' }), false);
});
