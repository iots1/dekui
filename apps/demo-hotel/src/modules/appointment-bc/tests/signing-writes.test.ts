/** Signing writes a stay and then its contract. What happens when only the stay is taken. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ApiClient, createMockFetch, type Fetch } from '@dekui/desktop-shell';

import type { IGuest } from '../../guest-bc/guests/domain/interfaces/guest.interface.ts';
import type { IRoom } from '../../property-bc/rooms/domain/interfaces/room.interface.ts';
import { ContractService } from '../contracts/api/contract.service.ts';
import { sign, writeSigning } from '../contracts/domain/signing.usecase.ts';
import { mockResources } from '../mock/index.ts';
import { ReservationService } from '../reservations/api/reservation.service.ts';
import { cancel } from '../reservations/domain/stay.usecase.ts';

const TODAY = '2027-03-10';

const guest: IGuest = {
    id: 'g1',
    name: { th: 'ฮานะ', en: 'Hana' },
    phone: '1',
    email: null,
    address: '1 ถนนตัวอย่าง',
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
};

/** The tables of this context, and one write of the contract that does not reach the server. */
function office(): { contracts: ContractService; reservations: ReservationService } {
    const saved = new Map<string, string>();
    const server = createMockFetch({
        resources: mockResources.map((resource) => ({
            ...resource,
            seed: (): Promise<unknown> =>
                Promise.resolve(resource.type === 'contracts' ? [draft] : []),
        })),
        storage: {
            getItem: (key) => saved.get(key) ?? null,
            setItem: (key, value): void => {
                saved.set(key, value);
            },
        },
        prefix: '',
        basePath: '/api',
    });
    let isAway = true;
    const fetch: Fetch = (url, init) => {
        if (!isAway || init.method !== 'PUT' || !url.includes('/contracts/')) {
            return server(url, init);
        }
        isAway = false;
        return Promise.reject(new Error('The server is away'));
    };
    const deps = { api: new ApiClient({ baseUrl: '/api', fetch }) };
    return { contracts: new ContractService(deps), reservations: new ReservationService(deps) };
}

test('a signing half done is told, and cancelling its stay lets it be signed again', async () => {
    const services = office();
    const { contracts, reservations } = services;
    const attempt = async (): Promise<ReturnType<typeof sign>> =>
        sign(await contracts.findOne('c1'), {
            guest,
            room,
            stays: await reservations.findHoldingRoom(room.id),
            today: TODAY,
        });

    const first = await attempt();
    assert.ok(first.result !== undefined);
    const half = await writeSigning('c1', first.result, services);
    assert.equal(half.error?.code, 'BOOKED_NOT_SIGNED');
    assert.match(String(half.error.cause), /Cannot reach the server/);
    assert.equal((await contracts.findOne('c1')).status, 'DRAFT');
    assert.equal((await attempt()).error?.code, 'ROOM_TAKEN');

    const [orphan] = await reservations.findHoldingRoom(room.id);
    assert.ok(orphan !== undefined);
    const cancelled = cancel(orphan);
    assert.ok(cancelled.result !== undefined);
    await reservations.setStatus(orphan.id, cancelled.result.status);

    const second = await attempt();
    assert.ok(second.result !== undefined);
    assert.equal((await writeSigning('c1', second.result, services)).error, undefined);
    assert.equal((await contracts.findOne('c1')).status, 'SIGNED');
});

test('a stay that is not booked leaves the contract unwritten', async () => {
    const written: string[] = [];
    const services = {
        reservations: {
            create: (): Promise<never> => Promise.reject(new Error('The server is away')),
        },
        contracts: {
            saveSigned: (id: string): Promise<void> => {
                written.push(id);
                return Promise.resolve();
            },
        },
    };
    const contract = await office().contracts.findOne('c1');
    const outcome = sign(contract, { guest, room, stays: [], today: TODAY });
    assert.ok(outcome.result !== undefined);
    await assert.rejects(writeSigning('c1', outcome.result, services), /away/);
    assert.deepEqual(written, []);
});
