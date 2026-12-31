/** What the forms of this context write when they are confirmed, and what they refuse to write. */
import assert from 'node:assert/strict';
import { test } from 'node:test';

import type { IRoom } from '../../property-bc/rooms/domain/interfaces/room.interface.ts';
import type { ContractDraft } from '../contracts/domain/types/contract-draft.type.ts';
import type { Contract } from '../contracts/domain/types/contract.type.ts';
import { createEndingSave } from '../contracts/presenter/ending-save.util.ts';
import type { IEndingSaveDeps } from '../contracts/presenter/interfaces/ending-save-deps.interface.ts';
import { createTermsSave } from '../contracts/presenter/terms-save.util.ts';
import type { IReservationDraft } from '../reservations/domain/interfaces/reservation-draft.interface.ts';
import type { IReservation } from '../reservations/domain/interfaces/reservation.interface.ts';
import { createBookingSave } from '../reservations/presenter/booking-save.util.ts';

const TODAY = '2027-03-10';

const stay: IReservation = {
    id: 's1',
    guest_id: 'g1',
    room_id: 'r1',
    arrival_date: '2027-01-01',
    departure_date: '2028-01-01',
    status: 'CHECKED_IN',
};
const room: IRoom = {
    id: 'r1',
    number: '101',
    floor: 1,
    type_code: 'SINGLE',
    type: { th: 'เตียงเดี่ยว', en: 'Single' },
    rate: 1200,
    status: 'READY',
};
const terms = {
    guest_id: 'g1',
    room_id: 'r1',
    start_date: '2027-04-01',
    months: 12,
    monthly_rent: 5000,
    deposit_amount: 10000,
    advance_rent: 5000,
    payment_due_day: 5,
};
const signed: Contract = {
    ...terms,
    id: 'c1',
    contract_number: 'L-2027-0001',
    status: 'SIGNED',
    start_date: '2027-01-01',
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

test('booking form: a free room is booked; a taken one is refused in words, unwritten', async () => {
    const written: IReservationDraft[] = [];
    const save = createBookingSave({
        reservations: {
            create: (draft): Promise<IReservation> => {
                written.push(draft);
                return Promise.resolve({ ...draft, id: 's2' });
            },
        },
        stays: [stay],
        today: TODAY,
    });
    const request = { guest_id: 'g2', arrival_date: TODAY, nights: 2 };
    await assert.rejects(save({ ...request, room_id: 'r1' }), Error);
    assert.equal(written.length, 0);
    assert.equal((await save({ ...request, room_id: 'r2' }))?.id, 's2');
    assert.equal(written[0]?.departure_date, '2027-03-12');
    // Half a form is not saved.
    assert.equal(await save(request), null);
    assert.equal(written.length, 1);
});

/** The contracts table as the save of the terms form sees it: what it was asked to write. */
function numbering(contract?: Contract): {
    written: [ContractDraft, string | undefined][];
    save: ReturnType<typeof createTermsSave>;
} {
    const written: [ContractDraft, string | undefined][] = [];
    const save = createTermsSave({
        contracts: {
            findNumberedIn: () => Promise.resolve([signed]),
            save: (draft, id): Promise<Contract> => {
                written.push([draft, id]);
                return Promise.resolve(signed);
            },
        },
        today: TODAY,
        contract,
    });
    return { written, save };
}

test('contract form: a new one takes the next number, a draft keeps its own', async () => {
    const numbersOf = ({ written }: ReturnType<typeof numbering>): [string, string | undefined][] =>
        written.map(([draft, id]) => [draft.contract_number, id]);
    const added = numbering();
    await added.save(terms);
    assert.deepEqual(numbersOf(added), [['L-2027-0002', undefined]]);

    const edited = numbering({ ...signed, id: 'c7', contract_number: 'L-2026-0009' });
    await edited.save(terms);
    assert.deepEqual(numbersOf(edited), [['L-2026-0009', 'c7']]);

    // Half a form is not saved.
    assert.equal(await edited.save({ room_id: terms.room_id }), null);
    assert.equal(edited.written.length, 1);
});

/** The office while a contract is ended: every write in order, and one that can be refused. */
function ending({ isAgreed = true, refused = '' }: { isAgreed?: boolean; refused?: string } = {}): {
    writes: string[];
    refuse: (write: string) => void;
    save: ReturnType<typeof createEndingSave>;
} {
    const writes: string[] = [];
    let failing = refused;
    let held = stay;
    const write = <Value>(name: string, value: Value): Promise<Value> => {
        if (name === failing) return Promise.reject(new Error(`${name} refused`));
        writes.push(name);
        return Promise.resolve(value);
    };
    const reservations: IEndingSaveDeps['reservations'] = {
        findById: () => Promise.resolve(held),
        findHoldingRoom: () => Promise.resolve([held]),
        setStatus: () => write('stay status', held),
        reschedule: async (_id, next) => {
            await write('stay days', next);
            held = next;
            return next;
        },
    };
    const save = createEndingSave({
        contract: signed,
        room,
        today: TODAY,
        reservations,
        contracts: { end: () => write('contract', signed) },
        confirm: () => Promise.resolve(isAgreed),
    });
    return {
        writes,
        refuse: (name): void => {
            failing = name;
        },
        save,
    };
}

const leaving = {
    ended_by: 'TENANT' as const,
    notice_date: TODAY,
    move_out_date: '2027-09-15',
};

test('ending form: the stay is cut short, then the contract is ended', async () => {
    const { writes, save } = ending();
    assert.equal((await save(leaving))?.id, 'c1');
    assert.deepEqual(writes, ['stay days', 'contract']);
});

test('ending form: a rule refuses, or the answer is not yet, and nothing is written', async () => {
    const early = ending();
    await assert.rejects(early.save({ ...leaving, move_out_date: '2026-12-01' }), Error);
    const waiting = ending({ isAgreed: false });
    assert.equal(await waiting.save(leaving), null);
    assert.deepEqual([...early.writes, ...waiting.writes], []);
});

test('ending form: confirmed again after the contract was refused, the stay is left alone', async () => {
    const { writes, refuse, save } = ending({ refused: 'contract' });
    await assert.rejects(save(leaving), Error);
    refuse('');
    await save(leaving);
    assert.deepEqual(writes, ['stay days', 'contract']);
});
