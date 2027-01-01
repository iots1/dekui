/** Signing and ending a contract are each one request: every row is written, or none. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { addDays, addMonths, ApiError, todayIso } from '@dekui/desktop-shell';
import type { MockSession } from '@dekui/desktop-shell/mock';

import type { IGuest } from '../../guest-bc/guests/domain/models/guest.model.ts';
import { CONTRACTS_PERMISSIONS } from '../contracts/domain/constants/permissions.constants.ts';
import type { IEndingInput } from '../contracts/domain/interfaces/ending-input.interface.ts';
import type { IContract } from '../contracts/domain/models/contract.model.ts';
import { paperOf } from '../contracts/domain/usecases/signing.usecase.ts';
import { ContractRepository } from '../contracts/infrastructure/repositories/contract.repository.ts';
import { signingFailureTextOf } from '../contracts/presenter/refusal-text.util.ts';
import { RESERVATIONS_PERMISSIONS } from '../reservations/domain/constants/permissions.constants.ts';
import type { IReservation } from '../reservations/domain/models/reservation.model.ts';
import { ReservationRepository } from '../reservations/infrastructure/repositories/reservation.repository.ts';
import { office } from './office.util.ts';

const START = addDays(todayIso(), 20);

const guest: IGuest = {
    id: 'g1',
    name: { th: 'ฮานะ', en: 'Hana' },
    phone: '1',
    email: null,
    address: '1 ถนนตัวอย่าง',
};
const terms = {
    contract_number: 'L-2027-0001',
    guest_id: 'g1',
    room_id: 'r1',
    start_date: START,
    months: 12,
    monthly_rent: 5000,
    deposit_amount: 10000,
    advance_rent: 5000,
    payment_due_day: 5,
};
const ROWS = {
    guests: [{ id: 'g1', name_th: 'ฮานะ', name_en: 'Hana', phone: '1', address: guest.address }],
    rooms: [
        { id: 'r1', number: '101', floor: 1, type_code: 'SINGLE', rate: 1200, status: 'READY' },
    ],
    reservations: [],
    contracts: [{ id: 'c1', status: 'DRAFT', ...terms }],
};

const LIVED_FROM = addDays(todayIso(), -60);
const LEAVING: IEndingInput = {
    ended_by: 'LESSOR',
    notice_date: todayIso(),
    move_out_date: addDays(todayIso(), 10),
    damage_amount: 1500,
    unpaid_amount: 0,
    prepaid_rent: 0,
};

/** A signed contract of that room, and the stay that signing it booked. */
const signedRows = (arrival_date: string, status: string): Record<string, object[]> => ({
    ...ROWS,
    reservations: [
        {
            id: 's1',
            guest_id: 'g1',
            room_id: 'r1',
            arrival_date,
            departure_date: addMonths(arrival_date, 12),
            status,
        },
    ],
    contracts: [
        {
            id: 'c1',
            status: 'SIGNED',
            ...terms,
            start_date: arrival_date,
            reservation_id: 's1',
        },
    ],
});

interface Office {
    contracts: ContractRepository;
    reservations: ReservationRepository;
    stored: () => Promise<string>;
    /** The contract and the stays of the room as they are now. */
    states: () => Promise<{ contract: IContract; stays: IReservation[] }>;
}

function hotel({
    rows = ROWS,
    ...options
}: {
    rows?: Record<string, object[]>;
    session?: MockSession;
    isStopping?: boolean;
} = {}): Office {
    const { api, stored } = office(rows, options);
    const contracts = new ContractRepository({ api });
    const reservations = new ReservationRepository({ api });
    return {
        contracts,
        reservations,
        stored,
        states: async (): Promise<{ contract: IContract; stays: IReservation[] }> => ({
            contract: await contracts.findOne('c1'),
            stays: await reservations.findAll(),
        }),
    };
}

/** What the page showed when the signing was confirmed. */
const shownPaper = async ({ contracts }: Office): Promise<ReturnType<typeof paperOf>> =>
    paperOf(await contracts.findOne('c1'), guest);

const failureOf = (request: Promise<unknown>): Promise<unknown> =>
    request.then(
        () => null,
        (error: unknown) => error,
    );

const refusalCodeOf = (error: unknown): [number, string | undefined] => {
    assert.ok(error instanceof ApiError);
    return [error.status, error.errors[0]?.code];
};

test('signing freezes the contract and books its room, which it then names', async () => {
    const services = hotel();
    await services.contracts.sign('c1', await shownPaper(services));
    const { contract, stays } = await services.states();
    assert.equal(contract.status, 'SIGNED');
    assert.equal(contract.signed_date, todayIso());
    assert.equal(contract.tenant_address, guest.address);
    assert.deepEqual(
        stays.map(({ id, status, arrival_date }) => [id, status, arrival_date]),
        [[contract.reservation_id, 'BOOKED', START]],
    );
});

test('the second front desk to sign a contract is refused, and books nothing', async () => {
    const services = hotel();
    const paper = await shownPaper(services);
    await services.contracts.sign('c1', paper);
    const before = await services.stored();
    const error = await failureOf(services.contracts.sign('c1', paper));
    assert.deepEqual(refusalCodeOf(error), [409, 'ALREADY_SIGNED']);
    assert.equal(signingFailureTextOf(error), 'This contract is already signed');
    assert.equal(await services.stored(), before);
});

test('a room booked since the page read it refuses the signing, naming the room', async () => {
    const services = hotel();
    const paper = await shownPaper(services);
    await services.reservations.create({
        guest_id: 'g1',
        room_id: 'r1',
        arrival_date: START,
        departure_date: addDays(START, 2),
        status: 'BOOKED',
    });
    const error = await failureOf(services.contracts.sign('c1', paper));
    assert.deepEqual(refusalCodeOf(error), [409, 'ROOM_TAKEN']);
    assert.equal(signingFailureTextOf(error), 'Room 101 is taken during the contract');
    const { contract, stays } = await services.states();
    assert.deepEqual([contract.status, stays.length], ['DRAFT', 1]);
});

test('a draft changed since its paper was shown is not signed as that paper', async () => {
    const services = hotel();
    const paper = await shownPaper(services);
    await services.contracts.save({ ...terms, monthly_rent: 6000, status: 'DRAFT' }, 'c1');
    const error = await failureOf(services.contracts.sign('c1', paper));
    assert.deepEqual(refusalCodeOf(error), [409, 'PAPER_CHANGED']);
    const { contract, stays } = await services.states();
    assert.deepEqual([contract.status, stays.length], ['DRAFT', 0]);
});

test('who may not sign is refused, though the contract may be read', async () => {
    const services = hotel({
        session: {
            permissions: [
                CONTRACTS_PERMISSIONS.document,
                CONTRACTS_PERMISSIONS.update,
                RESERVATIONS_PERMISSIONS.create,
            ],
        },
    });
    const error = await failureOf(services.contracts.sign('c1', await shownPaper(services)));
    assert.deepEqual(refusalCodeOf(error), [403, 'FORBIDDEN']);
    const { contract, stays } = await services.states();
    assert.deepEqual([contract.status, stays.length], ['DRAFT', 0]);
});

test('a signing that stops after the stay is booked leaves no stay and a draft', async (context) => {
    context.mock.method(console, 'error', () => undefined);
    const services = hotel({ isStopping: true });
    const paper = await shownPaper(services);
    const before = await services.stored();
    await assert.rejects(services.contracts.sign('c1', paper), { status: 500 });
    assert.equal(await services.stored(), before);
});

test('ending writes the facts and cuts the stay short, in one request', async () => {
    const services = hotel({ rows: signedRows(LIVED_FROM, 'CHECKED_IN') });
    await services.contracts.end('c1', LEAVING);
    const { contract, stays } = await services.states();
    assert.deepEqual([contract.status, contract.deposit_refund], ['ENDED', 8500]);
    assert.deepEqual(
        stays.map(({ status, departure_date }) => [status, departure_date]),
        [['CHECKED_IN', LEAVING.move_out_date]],
    );
});

test('ending before the tenant arrives cancels the stay', async () => {
    const services = hotel({ rows: signedRows(START, 'BOOKED') });
    await services.contracts.end('c1', { ...LEAVING, move_out_date: START });
    const { contract, stays } = await services.states();
    assert.deepEqual([contract.status, stays[0]?.status], ['ENDED', 'CANCELLED']);
});

test('the second front desk to end a contract is refused, and nothing changes', async () => {
    const services = hotel({ rows: signedRows(LIVED_FROM, 'CHECKED_IN') });
    await services.contracts.end('c1', LEAVING);
    const before = await services.stored();
    const later = { ...LEAVING, move_out_date: addDays(todayIso(), 2) };
    const error = await failureOf(services.contracts.end('c1', later));
    assert.deepEqual(refusalCodeOf(error), [409, 'NOT_SIGNED']);
    assert.equal(await services.stored(), before);
});

test('a tenant who has checked in meanwhile can no longer be cancelled by an ending', async () => {
    // The page read the stay as booked; it is checked in by now.
    const services = hotel({ rows: signedRows(todayIso(), 'CHECKED_IN') });
    const before = await services.stored();
    const error = await failureOf(
        services.contracts.end('c1', { ...LEAVING, move_out_date: todayIso() }),
    );
    assert.deepEqual(refusalCodeOf(error), [409, 'CANCEL_NOT_BOOKED']);
    assert.equal(await services.stored(), before);
});

test('who may not end a contract is refused, though they may change its stay', async () => {
    const services = hotel({
        rows: signedRows(LIVED_FROM, 'CHECKED_IN'),
        session: {
            permissions: [
                CONTRACTS_PERMISSIONS.document,
                RESERVATIONS_PERMISSIONS.cancel,
                RESERVATIONS_PERMISSIONS.reschedule,
            ],
        },
    });
    const before = await services.stored();
    const error = await failureOf(services.contracts.end('c1', LEAVING));
    assert.deepEqual(refusalCodeOf(error), [403, 'FORBIDDEN']);
    assert.equal(await services.stored(), before);
});

test('an ending that stops after the stay is written leaves the stay and the contract', async (context) => {
    context.mock.method(console, 'error', () => undefined);
    const services = hotel({ rows: signedRows(LIVED_FROM, 'CHECKED_IN'), isStopping: true });
    const before = await services.stored();
    await assert.rejects(services.contracts.end('c1', LEAVING), { status: 500 });
    assert.equal(await services.stored(), before);
});
