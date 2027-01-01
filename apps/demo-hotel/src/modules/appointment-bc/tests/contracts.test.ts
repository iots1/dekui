import assert from 'node:assert/strict';
import { test } from 'node:test';
import { addDays, addMonths, ApiClient, todayIso } from '@dekui/desktop-shell';
import { createMockFetch } from '@dekui/desktop-shell/mock';

import type { IGuest } from '../../guest-bc/guests/domain/models/guest.model.ts';
import type { IRoom } from '../../property-bc/rooms/domain/models/room.model.ts';
import { bahtText, formatAmount } from '../contracts/domain/baht.util.ts';
import type { IContract } from '../contracts/domain/models/contract.model.ts';
import { nextNumber } from '../contracts/domain/usecases/contract-number.usecase.ts';
import { paperOf, partiesOf, sign } from '../contracts/domain/usecases/signing.usecase.ts';
import {
    checkTerms,
    endDateOf,
    isContractTerms,
    termsOf,
} from '../contracts/domain/usecases/terms.usecase.ts';
import { ContractRepository } from '../contracts/infrastructure/repositories/contract.repository.ts';
import { buildLease } from '../contracts/lease.text.ts';
import { readContractPage } from '../contracts/presenter/contract-page.util.ts';
import type { IContractPageServices } from '../contracts/presenter/interfaces/contract-page-services.interface.ts';
import { mockResources } from '../mock/index.ts';
import type { IReservation } from '../reservations/domain/models/reservation.model.ts';
import { office } from './office.util.ts';

const TODAY = '2027-03-10';

const contract: IContract = {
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
const guest: IGuest = {
    id: 'g1',
    name: { th: 'ผู้เช่า ตัวอย่าง', en: 'Sample Tenant' },
    phone: '081',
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

test('contracts: months are calendar months, to the day before', () => {
    assert.equal(addMonths('2027-01-31', 1), '2027-02-28');
    assert.equal(addMonths('2027-03-15', 12), '2028-03-15');
    assert.equal(endDateOf(contract), '2028-03-31');
});

test('contracts: at most three months of rent are taken up front', () => {
    assert.deepEqual(checkTerms(contract), []);
    assert.equal(checkTerms({ ...contract, deposit_amount: 10001 })[0]?.field, 'deposit_amount');
    assert.equal(checkTerms({ ...contract, months: 37 })[0]?.field, 'months');
    assert.equal(checkTerms({ ...contract, payment_due_day: 3 })[0]?.field, 'payment_due_day');
    assert.equal(checkTerms({ ...contract, monthly_rent: 0 })[0]?.field, 'monthly_rent');
});

test('contracts: the terms are whole only when every one of them is there', () => {
    const terms = termsOf(contract);
    assert.equal(isContractTerms(terms), true);
    for (const field of Object.keys(terms)) {
        assert.equal(isContractTerms({ ...terms, [field]: undefined }), false, field);
        assert.equal(isContractTerms({ ...terms, [field]: null }), false, field);
    }
});

test('contracts: signing freezes the parties and books the room for the months', () => {
    const outcome = sign(contract, { guest, room, stays: [], today: TODAY });
    assert.equal(outcome.result?.contract.status, 'SIGNED');
    assert.equal(outcome.result.contract.signed_date, TODAY);
    assert.equal(outcome.result.contract.tenant_address, '1 ถนนตัวอย่าง');
    assert.deepEqual(outcome.result.stay, {
        guest_id: 'g1',
        room_id: 'r1',
        arrival_date: '2027-04-01',
        departure_date: '2028-04-01',
        status: 'BOOKED',
    });
});

test('contracts: a signed paper does not follow later edits of the tenant', () => {
    const signed: IContract = { ...contract, status: 'SIGNED', tenant_address: 'เดิม' };
    assert.equal(partiesOf(signed, { ...guest, address: 'ใหม่' }).tenant_address, 'เดิม');
    assert.equal(partiesOf(contract, { ...guest, address: 'ใหม่' }).tenant_address, 'ใหม่');
});

test('contracts: no signing without an address, a free room or a start to come', () => {
    const can: Parameters<typeof sign>[1] = { guest, room, stays: [], today: TODAY };
    const refused = (over: Partial<typeof can>, terms = contract): string | undefined =>
        sign(terms, { ...can, ...over }).error?.code;
    assert.equal(refused({ guest: { ...guest, address: null } }), 'NO_TENANT_ADDRESS');
    const taken: IReservation = {
        id: 's1',
        guest_id: 'g2',
        room_id: 'r1',
        arrival_date: '2027-12-01',
        departure_date: '2027-12-03',
        status: 'BOOKED',
    };
    assert.equal(refused({ stays: [taken] }), 'ROOM_TAKEN');
    assert.equal(refused({ room: { ...room, status: 'MAINTENANCE' } }), 'ROOM_CLOSED');
    assert.equal(refused({}, { ...contract, start_date: '2027-03-09' }), 'START_PASSED');
    assert.equal(refused({}, { ...contract, status: 'SIGNED' }), 'ALREADY_SIGNED');
});

test('contracts: numbers count on within a year', () => {
    assert.equal(nextNumber([], '2027'), 'L-2027-0001');
    const before = [{ contract_number: 'L-2027-0009' }, { contract_number: 'L-2026-0040' }];
    assert.equal(nextNumber(before, '2027'), 'L-2027-0010');
    // A number written by hand elsewhere, such as a revision, is not counted.
    const typed = [...before, { contract_number: 'L-2027-0009-R1' }];
    assert.equal(nextNumber(typed, '2027'), 'L-2027-0010');
});

test('contracts: amounts are written out in Thai', () => {
    const expected: [number, string][] = [
        [0, 'ศูนย์บาทถ้วน'],
        [1, 'หนึ่งบาทถ้วน'],
        [11, 'สิบเอ็ดบาทถ้วน'],
        [21, 'ยี่สิบเอ็ดบาทถ้วน'],
        [101, 'หนึ่งร้อยเอ็ดบาทถ้วน'],
        [5500, 'ห้าพันห้าร้อยบาทถ้วน'],
        [1_000_001, 'หนึ่งล้านเอ็ดบาทถ้วน'],
        [12.5, 'สิบสองบาทห้าสิบสตางค์'],
    ];
    for (const [amount, words] of expected) assert.equal(bahtText(amount), words);
});

test('contracts: the paper has the fourteen clauses and four places to sign', () => {
    const lease = buildLease({
        number: 'L-2027-0001',
        signedDate: '................',
        lessor: { name: 'ก', address: 'ข', phone: 'ค', signatory: 'ง' },
        tenant: { name: 'จ', address: 'ฉ', phone: 'ช' },
        room: { number: '101', floor: 1, type: 'เตียงเดี่ยว' },
        months: 12,
        startDate: 'x',
        endDate: 'y',
        rent: '5,000 บาท',
        deposit: '10,000 บาท',
        advance: '5,000 บาท',
        dueDay: 5,
    });
    assert.equal(lease.clauses.length, 14);
    assert.equal(lease.signers.length, 4);
});

test('contracts: a draft is saved, signed and read back', async () => {
    const { api } = office({
        guests: [
            {
                id: guest.id,
                name_th: guest.name.th,
                name_en: guest.name.en,
                phone: guest.phone,
                address: guest.address,
            },
        ],
        rooms: [
            {
                id: room.id,
                number: room.number,
                floor: room.floor,
                type_code: room.type_code,
                type_th: room.type.th,
                type_en: room.type.en,
                rate: room.rate,
                status: room.status,
            },
        ],
        contracts: [],
        reservations: [],
    });
    const service = new ContractRepository({ api });

    const start_date = addDays(todayIso(), 20);
    const added = await service.save({
        ...termsOf({ ...contract, start_date }),
        contract_number: contract.contract_number,
        status: 'DRAFT',
    });
    await service.sign(added.id, paperOf(added, guest));
    const read = await service.findOne(added.id);
    assert.equal(read.status, 'SIGNED');
    assert.ok(read.reservation_id !== null);
    assert.equal(read.tenant_name, 'ผู้เช่า ตัวอย่าง');
    assert.equal(read.months, 12);
});

test('an amount is written with its thousands apart', () => {
    assert.equal(formatAmount(12000), '12,000');
    assert.equal(formatAmount(0), '0');
});

test('the contracts of a year are those the next number is counted on from', async () => {
    const numbers = ['L-2026-0007', 'L-2027-0002', 'L-2027-0010', 'XL-2027-0099'];
    const resources = mockResources.map((resource) => ({
        ...resource,
        seed: (): Promise<unknown> =>
            Promise.resolve(
                resource.type === 'contracts'
                    ? numbers.map((contract_number, i) => ({
                          ...contract,
                          id: `n${i}`,
                          contract_number,
                      }))
                    : [],
            ),
    }));
    const saved = new Map<string, string>();
    const storage = {
        getItem: (key: string): string | null => saved.get(key) ?? null,
        setItem: (key: string, value: string): void => {
            saved.set(key, value);
        },
    };
    const fetch = createMockFetch({ resources, storage, prefix: '', basePath: '/api' });
    const contracts = new ContractRepository({ api: new ApiClient({ baseUrl: '/api', fetch }) });
    const all = await contracts.findAll();
    for (const year of ['2026', '2027', '2028']) {
        const narrowed = await contracts.findNumberedIn(year);
        assert.ok(narrowed.every((one) => one.contract_number.startsWith(`L-${year}-`)));
        assert.equal(nextNumber(narrowed, year), nextNumber(all, year));
    }
});

/** The page reader on the tables of this context, with the guests and rooms handed to it. */
function listServices(): IContractPageServices {
    const rows = [
        { ...contract, id: 'first', contract_number: 'L-2027-0001', monthly_rent: 7000 },
        { ...contract, id: 'second', contract_number: 'L-2027-0002', guest_id: 'g2' },
        { ...contract, id: 'third', contract_number: 'L-2027-0003', room_id: 'r2' },
    ];
    const resources = mockResources.map((resource) => ({
        ...resource,
        seed: (): Promise<unknown> => Promise.resolve(resource.type === 'contracts' ? rows : []),
    }));
    const saved = new Map<string, string>();
    const storage = {
        getItem: (key: string): string | null => saved.get(key) ?? null,
        setItem: (key: string, value: string): void => {
            saved.set(key, value);
        },
    };
    const fetch = createMockFetch({ resources, storage, prefix: '', basePath: '/api' });
    const guests = [guest, { ...guest, id: 'g2', name: { th: 'คนอื่น', en: 'Somebody Else' } }];
    return {
        contracts: new ContractRepository({ api: new ApiClient({ baseUrl: '/api', fetch }) }),
        guests: {
            findByName: (keyword): ReturnType<IContractPageServices['guests']['findByName']> => {
                const named = guests.filter(
                    ({ name }) => name.en?.toLowerCase().includes(keyword) === true,
                );
                const total = named.length;
                const pagination = { page: 1, page_size: 100, total, total_records: total };
                return Promise.resolve({
                    rows: named,
                    pagination: { ...pagination, total_pages: 1 },
                });
            },
            findNamesByIds: (ids) => Promise.resolve(guests.filter(({ id }) => ids.includes(id))),
        },
        rooms: {
            findAll: (): Promise<IRoom[]> =>
                Promise.resolve([
                    { ...room, id: 'r1', number: '101' },
                    { ...room, id: 'r2', number: '205' },
                ]),
        },
    };
}

test('contracts: the list is searched by number, tenant or room, the latest number first', async () => {
    const services = listServices();
    const numbers = async (search: string): Promise<string[]> => {
        const query = { page: 1, limit: 20, sort: undefined, search };
        const { rows } = await readContractPage(query, services);
        return rows.map(({ contract_number }) => contract_number.slice(-1));
    };
    assert.deepEqual(await numbers(''), ['3', '2', '1']);
    assert.deepEqual(await numbers(' 205 '), ['3']);
    assert.deepEqual(await numbers('sample'), ['3', '1']);
    assert.deepEqual(await numbers('l-2027-0002'), ['2']);
    assert.deepEqual(await numbers('nothing'), []);
});

test('contracts: a page of the list is ordered and cut by the server, its names filled in', async () => {
    const query = { page: 1, limit: 2, sort: 'monthly_rent:desc', search: '' };
    const { rows, pagination, contracts } = await readContractPage(query, listServices());
    assert.equal(pagination.total, 3);
    assert.deepEqual(
        rows.map((row) => [row.id, row.tenant, row.room]),
        [
            ['first', 'Sample Tenant', '101'],
            ['third', 'Sample Tenant', '205'],
        ],
    );
    assert.deepEqual(
        contracts.map(({ id }) => id),
        ['first', 'third'],
    );
});
