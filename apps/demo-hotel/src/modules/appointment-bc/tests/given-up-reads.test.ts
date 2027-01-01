/** A list page that gives its read up gives up each request of it: the signal reaches them all. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ApiError } from '@dekui/desktop-shell';

import { GuestRepository } from '../../guest-bc/guests/infrastructure/repositories/guest.repository.ts';
import { RoomRepository } from '../../property-bc/rooms/infrastructure/repositories/room.repository.ts';
import { ContractRepository } from '../contracts/infrastructure/repositories/contract.repository.ts';
import { readContractPage } from '../contracts/presenter/contract-page.util.ts';
import { ReservationRepository } from '../reservations/infrastructure/repositories/reservation.repository.ts';
import { readStayPage } from '../reservations/presenter/stay-page.util.ts';
import { office } from './office.util.ts';

const TODAY = '2027-03-10';

const ROWS = {
    guests: [
        { id: 'g1', name_th: null, name_en: 'Hana Sato', phone: '0', email: null, address: null },
    ],
    rooms: [
        {
            id: 'r1',
            number: '101',
            floor: 1,
            type_code: 'SINGLE',
            type_th: null,
            type_en: 'Single',
            rate: 1200,
            status: 'READY',
        },
    ],
    reservations: [
        {
            id: 's1',
            guest_id: 'g1',
            room_id: 'r1',
            arrival_date: TODAY,
            departure_date: '2027-03-12',
            status: 'BOOKED',
        },
    ],
    contracts: [
        {
            id: 'c1',
            contract_number: 'L-2027-0001',
            status: 'DRAFT',
            guest_id: 'g1',
            room_id: 'r1',
            start_date: TODAY,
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
    ],
};

/** The repositories on one server, and whether each request sent so far was given up. */
function setUp(): {
    services: {
        reservations: ReservationRepository;
        contracts: ContractRepository;
        guests: GuestRepository;
        rooms: RoomRepository;
    };
    givenUp: () => boolean[];
} {
    const sent: (AbortSignal | null | undefined)[] = [];
    const { api } = office(ROWS, {
        through:
            (fetch) =>
            (url, init): Promise<Response> => {
                sent.push(init.signal);
                return fetch(url, init);
            },
    });
    return {
        services: {
            reservations: new ReservationRepository({ api }),
            contracts: new ContractRepository({ api }),
            guests: new GuestRepository({ api }),
            rooms: new RoomRepository({ api }),
        },
        givenUp: () => sent.map((signal) => signal?.aborted === true),
    };
}

const query = { page: 1, limit: 20, sort: undefined, search: 'hana' };

test('the list of stays hands what gives it up to each of its requests', async () => {
    const scopes = [{}, { guest: 'g1' }, { room: 'r1' }];
    for (const narrowed of scopes) {
        const { services, givenUp } = setUp();
        const page = new AbortController();
        const scope = { view: 'all', today: TODAY, ...narrowed } as const;
        const found = await readStayPage(query, scope, services, { signal: page.signal });
        assert.deepEqual(
            found.rows.map(({ id }) => id),
            ['s1'],
        );
        // The rooms, the guests named so, the stays, and the names of their guests.
        assert.deepEqual(givenUp(), [false, false, false, false]);
        page.abort();
        assert.deepEqual(givenUp(), [true, true, true, true], JSON.stringify(narrowed));
    }
});

test('the list of contracts hands what gives it up to each of its requests', async () => {
    const { services, givenUp } = setUp();
    const page = new AbortController();
    const found = await readContractPage(query, services, { signal: page.signal });
    assert.deepEqual(
        found.rows.map(({ id }) => id),
        ['c1'],
    );
    page.abort();
    assert.deepEqual(givenUp(), [true, true, true, true]);
});

test('a list that was given up before it was read asks the server nothing', async () => {
    const { services, givenUp } = setUp();
    const scope = { view: 'all', today: TODAY } as const;
    const gone = { signal: AbortSignal.abort() };
    const isGivenUp = (error: unknown): boolean => error instanceof ApiError && error.isAborted;
    await assert.rejects(readStayPage(query, scope, services, gone), isGivenUp);
    await assert.rejects(readContractPage(query, services, gone), isGivenUp);
    assert.deepEqual(givenUp(), []);
});
