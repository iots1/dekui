/**
 * What the pretend server refuses each demo session, on the application's own tables with a few rows
 * of ours in them. It needs every context.
 */
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import {
    addDays,
    ApiClient,
    guardOf,
    isText,
    listOf,
    todayIso,
    type Fetch,
} from '@dekui/desktop-shell';
import { createMemoryFiles, createMockFetch, type MockSession } from '@dekui/desktop-shell/mock';

import { hotelTables } from '../mock/index.ts';
import { LESSOR } from '../src/modules/appointment-bc/contracts/domain/constants/lessor.constants.ts';
import { CONTRACTS_PERMISSIONS as CONTRACTS } from '../src/modules/appointment-bc/contracts/domain/constants/permissions.constants.ts';
import { RESERVATIONS_PERMISSIONS as STAYS } from '../src/modules/appointment-bc/reservations/domain/constants/permissions.constants.ts';
import { ReservationRepository } from '../src/modules/appointment-bc/reservations/infrastructure/repositories/reservation.repository.ts';
import { readStayWindow } from '../src/modules/appointment-bc/reservations/presenter/stay-window.util.ts';
import { SessionRepository } from '../src/modules/auth-bc/session/infrastructure/repositories/session.repository.ts';
import { CALENDAR_PERMISSIONS as CALENDAR } from '../src/modules/calendar-bc/calendar/domain/constants/permissions.constants.ts';
import type { IEventDraft } from '../src/modules/calendar-bc/calendar/domain/interfaces/event-draft.interface.ts';
import { draftOf } from '../src/modules/calendar-bc/calendar/domain/usecases/event-draft.usecase.ts';
import { EventRepository } from '../src/modules/calendar-bc/calendar/infrastructure/repositories/event.repository.ts';
import { readCalendarData } from '../src/modules/calendar-bc/calendar/presenter/calendar-read.util.ts';
import { GUESTS_PERMISSIONS as GUESTS } from '../src/modules/guest-bc/guests/domain/constants/permissions.constants.ts';
import { GuestRepository } from '../src/modules/guest-bc/guests/infrastructure/repositories/guest.repository.ts';
import { ROOMS_PERMISSIONS as ROOMS } from '../src/modules/property-bc/rooms/domain/constants/permissions.constants.ts';
import { RoomRepository } from '../src/modules/property-bc/rooms/infrastructure/repositories/room.repository.ts';
import { RoomDeskOperationsService } from '../src/operations/room-desk/infrastructure/room-desk-operations.service.ts';
import { writeThenReload } from '../src/shared/presenter/page-data.util.ts';

// The pretend server checks in, signs and ends by its own clock, so the rows stand around the real day.
const TODAY = todayIso();
const LATER = addDays(TODAY, 2);
const REFUSED = 'You have no permission to do this';

const stay = (id: string, status: string): object => ({
    id,
    guest_id: 'g1',
    room_id: 'r1',
    arrival_date: TODAY,
    departure_date: LATER,
    status,
});

/** What is agreed. A draft starts once the stays of the room here have left it. */
const TERMS = {
    guest_id: 'g1',
    room_id: 'r1',
    start_date: LATER,
    months: 1,
    monthly_rent: 5000,
    deposit_amount: 0,
    advance_rent: 0,
    payment_due_day: 5,
};

const contract = (id: string, status: string, reservation_id: string | null): object => ({
    ...TERMS,
    ...(status === 'DRAFT' ? {} : { start_date: TODAY }),
    id,
    contract_number: id,
    status,
    reservation_id,
});

const scan = (id: string, contract_id: string): object => ({
    id,
    contract_id,
    object_key: `contract-attachments/${id}`,
    file_name: `${id}.pdf`,
    content_type: 'application/pdf',
    size: 8,
});

const event = (id: string, extra: object = {}): object => ({
    id,
    calendar_id: 'k1',
    title_th: 'ประชุม',
    title_en: 'Meeting',
    description: null,
    location: null,
    room_id: null,
    is_all_day: false,
    starts_at: `${TODAY}T09:00`,
    ends_at: `${TODAY}T10:00`,
    recurrence_rule: null,
    recurring_event_id: null,
    original_starts_at: null,
    status: 'CONFIRMED',
    attendees: [{ name: 'Hana', response: 'NEEDS_ACTION' }],
    reminder_minutes: [],
    ...extra,
});

const ROWS: Record<string, object[]> = {
    guests: [
        {
            id: 'g1',
            name_th: 'ฮานะ',
            name_en: 'Hana',
            phone: '1',
            email: 'hana@example.com',
            address: '12 Example Road',
        },
    ],
    rooms: [
        { id: 'r1', number: '101', floor: 1, type_code: 'SINGLE', rate: 1200, status: 'READY' },
        { id: 'r2', number: '102', floor: 1, type_code: 'SINGLE', rate: 1200, status: 'CLEANING' },
    ],
    reservations: [
        stay('booked', 'BOOKED'),
        stay('in', 'CHECKED_IN'),
        stay('gone', 'CHECKED_OUT'),
        stay('off', 'CANCELLED'),
    ],
    contracts: [
        contract('draft', 'DRAFT', null),
        contract('to-come', 'SIGNED', 'booked'),
        contract('lived-in', 'SIGNED', 'in'),
        contract('left', 'SIGNED', 'gone'),
        contract('called-off', 'SIGNED', 'off'),
    ],
    'contract-attachments': ['to-come', 'lived-in', 'left', 'called-off'].map((id) => scan(id, id)),
    calendars: [{ id: 'k1', code: 'MEETINGS', name_th: 'ประชุม', color: 'green' }],
    events: [
        event('single'),
        event('series', { recurrence_rule: 'FREQ=DAILY' }),
        event('one-of-series', { recurring_event_id: 'series', original_starts_at: TODAY }),
    ],
};

const sessionRows: unknown = JSON.parse(
    await readFile(new URL('../data/sessions.json', import.meta.url), 'utf8'),
);

/** The rows of `data/sessions.json`, as much of them as a request is judged by. */
const isDemoSession = guardOf<Required<MockSession> & { roles: string[] }>({
    roles: listOf(isText),
    permissions: listOf(isText),
    conditional_permissions: listOf(isText),
});

function sessionOf(role: string): Required<MockSession> {
    assert.ok(listOf(isDemoSession)(sessionRows));
    const found = sessionRows.find(({ roles }) => roles.includes(role));
    assert.ok(found !== undefined, role);
    return found;
}

const ROLES = ['FRONT_DESK', 'HOUSEKEEPER', 'MANAGER', 'ADMIN'];

interface Server {
    /** Asks as the session does. */
    fetch: Fetch;
    api: ApiClient;
    /** The rows as they are stored, whoever is asking. */
    rowsOf: (type: string) => Promise<unknown>;
}

async function server(user: MockSession | undefined): Promise<Server> {
    const stored = new Map<string, string>();
    const files = createMemoryFiles();
    for (const id of ['to-come', 'lived-in', 'left', 'called-off']) {
        const bytes = new Blob(['%PDF-1.7'], { type: 'application/pdf' });
        await files.put(`contract-attachments/${id}`, bytes);
    }
    const options = {
        resources: hotelTables.map((resource) => ({
            ...resource,
            seed: (): Promise<unknown> =>
                Promise.resolve(
                    resource.type === 'sessions' ? sessionRows : (ROWS[resource.type] ?? []),
                ),
        })),
        storage: {
            getItem: (key: string): string | null => stored.get(key) ?? null,
            setItem: (key: string, value: string): void => {
                stored.set(key, value);
            },
        },
        files,
        prefix: '',
        basePath: '/api',
    };
    const fetch = createMockFetch({ ...options, session: () => user });
    const unasked = createMockFetch(options);
    return {
        fetch,
        api: new ApiClient({ baseUrl: '/api', fetch }),
        rowsOf: async (type): Promise<unknown> => {
            const answer = await unasked(`/api/${type}?ignore_limit=true`, {});
            const rows: unknown = await answer.json();
            return rows;
        },
    };
}

const statusOf = async (
    { fetch }: Server,
    method: string,
    path: string,
    body?: object,
): Promise<number> => {
    const sent = body === undefined ? {} : { body: JSON.stringify(body) };
    return (await fetch(`/api${path}`, { method, ...sent })).status;
};

interface Write {
    name: string;
    method: 'POST' | 'PUT' | 'DELETE';
    path: string;
    body?: object;
    /** Holding one of them is enough. */
    needs: string[];
}

const booking = {
    guest_id: 'g1',
    room_id: 'r2',
    arrival_date: LATER,
    departure_date: addDays(LATER, 1),
    status: 'BOOKED',
};

/** The occurrence of the series two days on, as a page shows it. */
const SHOWN = {
    original_starts_at: `${LATER}T09:00`,
    starts_at: `${LATER}T09:00`,
    ends_at: `${LATER}T10:00`,
    recurrence_rule: 'FREQ=DAILY',
};

const WRITES: Write[] = [
    {
        name: 'add a guest',
        method: 'POST',
        path: '/guests',
        body: { name_th: 'ใหม่', phone: '2' },
        needs: [GUESTS.create],
    },
    {
        name: 'change a guest',
        method: 'PUT',
        path: '/guests/g1',
        body: { phone: '9' },
        needs: [GUESTS.update],
    },
    { name: 'delete a guest', method: 'DELETE', path: '/guests/g1', needs: [GUESTS.delete] },
    {
        name: 'mark a room ready',
        method: 'PUT',
        path: '/rooms/r2',
        body: { status: 'READY' },
        needs: [ROOMS.markReady],
    },
    {
        name: 'leave a room for cleaning',
        method: 'PUT',
        path: '/rooms/r1',
        body: { status: 'CLEANING' },
        needs: [ROOMS.markForCleaning],
    },
    {
        name: 'close a room',
        method: 'PUT',
        path: '/rooms/r1',
        body: { status: 'MAINTENANCE' },
        needs: [ROOMS.closeForMaintenance],
    },
    { name: 'book', method: 'POST', path: '/reservations', body: booking, needs: [STAYS.create] },
    {
        name: 'check in',
        method: 'POST',
        path: '/reservations/booked/check-in',
        body: {},
        needs: [STAYS.checkIn],
    },
    {
        name: 'check out',
        method: 'POST',
        path: '/reservations/in/check-out',
        body: {},
        needs: [STAYS.checkOut],
    },
    {
        name: 'cancel',
        method: 'PUT',
        path: '/reservations/booked',
        body: { status: 'CANCELLED' },
        needs: [STAYS.cancel],
    },
    {
        name: 'move a stay',
        method: 'PUT',
        path: '/reservations/booked',
        body: { room_id: 'r2', arrival_date: TODAY, departure_date: LATER },
        needs: [STAYS.reschedule],
    },
    {
        name: 'write a contract',
        method: 'POST',
        path: '/contracts',
        body: { ...contract('new', 'DRAFT', null), id: undefined },
        needs: [CONTRACTS.create],
    },
    {
        name: 'change a draft',
        method: 'PUT',
        path: '/contracts/draft',
        body: { months: 2, status: 'DRAFT' },
        needs: [CONTRACTS.update],
    },
    {
        name: 'sign a contract',
        method: 'POST',
        path: '/contracts/draft/sign',
        body: {
            ...TERMS,
            ...LESSOR,
            tenant_name: 'ฮานะ',
            tenant_address: '12 Example Road',
            tenant_phone: '1',
        },
        needs: [CONTRACTS.sign],
    },
    {
        name: 'end a contract',
        method: 'POST',
        path: '/contracts/to-come/end',
        body: {
            ended_by: 'LESSOR',
            notice_date: TODAY,
            move_out_date: TODAY,
            damage_amount: 0,
            unpaid_amount: 0,
            prepaid_rent: 0,
        },
        needs: [CONTRACTS.end],
    },
    {
        name: 'delete a draft',
        method: 'DELETE',
        path: '/contracts/draft',
        needs: [CONTRACTS.delete],
    },
    {
        name: 'attach a scan',
        method: 'POST',
        path: '/contract-attachments/presign',
        body: { contract_id: 'to-come', content_type: 'application/pdf', size: 8 },
        needs: [CONTRACTS.attachFile],
    },
    {
        name: 'remove a scan',
        method: 'DELETE',
        path: '/contract-attachments/to-come',
        needs: [CONTRACTS.removeFile],
    },
    {
        name: 'hide a calendar',
        method: 'PUT',
        path: '/calendars/k1',
        body: { is_visible: false },
        needs: [CALENDAR.main],
    },
    {
        name: 'add an event',
        method: 'POST',
        path: '/events',
        body: event('new'),
        needs: [CALENDAR.create],
    },
    {
        name: 'change an event',
        method: 'PUT',
        path: '/events/single',
        body: { location: 'Lobby' },
        needs: [CALENDAR.update],
    },
    {
        name: 'answer an invitation',
        method: 'PUT',
        path: '/events/single',
        body: { attendees: [{ name: 'Hana', response: 'ACCEPTED' }] },
        needs: [CALENDAR.answer],
    },
    {
        name: 'cancel one occurrence',
        method: 'POST',
        path: '/events',
        body: event('new', { recurring_event_id: 'series', status: 'CANCELLED' }),
        needs: [CALENDAR.delete],
    },
    {
        name: 'cancel a changed occurrence',
        method: 'PUT',
        path: '/events/one-of-series',
        body: { status: 'CANCELLED' },
        needs: [CALENDAR.delete],
    },
    {
        name: 'drop the single change of a series',
        method: 'DELETE',
        path: '/events/one-of-series',
        needs: [CALENDAR.update, CALENDAR.delete],
    },
    { name: 'delete an event', method: 'DELETE', path: '/events/single', needs: [CALENDAR.delete] },
    {
        name: 'change one occurrence of a series',
        method: 'POST',
        path: '/events/series/change',
        body: { scope: 'this', shown: SHOWN, draft: event('new', { starts_at: SHOWN.starts_at }) },
        needs: [CALENDAR.update],
    },
    {
        name: 'delete one occurrence of a series',
        method: 'POST',
        path: '/events/series/remove',
        body: { scope: 'this', shown: SHOWN },
        needs: [CALENDAR.delete],
    },
];

test('every write is refused to a session without its permission, and done for one with it', async () => {
    for (const role of ROLES) {
        const { permissions } = sessionOf(role);
        for (const { name, method, path, body, needs } of WRITES) {
            const hotel = await server(sessionOf(role));
            const before = await everyRow(hotel);
            const status = await statusOf(hotel, method, path, body);
            const label = `${role}: ${name}`;
            if (needs.some((need) => permissions.includes(need))) {
                assert.ok(status < 300, `${label} -> ${status}`);
                continue;
            }
            assert.equal(status, 403, label);
            assert.deepEqual(await everyRow(hotel), before, label);
        }
    }
});

/** Every table but the sessions, which a write never touches: an action may write more than one. */
const everyRow = ({ rowsOf }: Server): Promise<unknown[]> =>
    Promise.all(Object.keys(ROWS).map(async (type) => dataOf(await rowsOf(type))));

/** An answer without the time it was given at. */
function dataOf(answer: unknown): unknown {
    assert.ok(typeof answer === 'object' && answer !== null && 'data' in answer);
    return answer.data;
}

test('a scan is attached by who may attach one, and opened by who may read it', async () => {
    const isScan = guardOf<{ id: string }>({ id: isText });
    for (const role of ROLES) {
        const { permissions, conditional_permissions } = sessionOf(role);
        const { api } = await server(sessionOf(role));
        const file = new File(['%PDF-1.7'], 'a.pdf', { type: 'application/pdf' });
        const attach = (): Promise<{ id: string }> =>
            api.upload('/contract-attachments', isScan, file, { contract_id: 'lived-in' });
        if (!permissions.includes(CONTRACTS.attachFile)) {
            await assert.rejects(attach(), { status: 403 }, role);
            continue;
        }
        const { id } = await attach();
        // Held under a condition too: the guest of this contract is in the room.
        if (![...permissions, ...conditional_permissions].includes(CONTRACTS.readFile)) continue;
        assert.match(await api.downloadUrl(`/contract-attachments/${id}`), /^blob:/, role);
    }
});

test('every action that a session can hold is tried above', () => {
    const tried = new Set(WRITES.flatMap(({ needs }) => needs));
    const untried = sessionOf('ADMIN').permissions.filter(
        (permission) =>
            !permission.startsWith('page:') &&
            permission !== CONTRACTS.readFile &&
            !tried.has(permission),
    );
    assert.deepEqual(untried, []);
});

test('each role reads the tables its pages show, and nobody signed in only the sessions', async () => {
    const answeredOf = async (user: MockSession | undefined, status: number): Promise<string[]> => {
        const hotel = await server(user);
        const answered: string[] = [];
        for (const { type } of hotelTables) {
            if ((await statusOf(hotel, 'GET', `/${type}`)) === status) answered.push(type);
        }
        return answered.sort();
    };
    const refusedOf = (user: MockSession): Promise<string[]> => answeredOf(user, 403);
    assert.deepEqual(await refusedOf(sessionOf('FRONT_DESK')), []);
    assert.deepEqual(await refusedOf(sessionOf('MANAGER')), []);
    assert.deepEqual(await refusedOf(sessionOf('ADMIN')), []);
    // The calendar and the room plan read stays and guests, so a housekeeper's session does too.
    assert.deepEqual(await refusedOf(sessionOf('HOUSEKEEPER')), [
        'contract-attachments',
        'contracts',
    ]);
    // To nobody the server says that nobody is signed in, not what a user may not read.
    assert.deepEqual(
        await answeredOf(undefined, 401),
        hotelTables
            .map(({ type }) => type)
            .filter((type) => type !== 'sessions')
            .sort(),
    );
    assert.deepEqual(await answeredOf(undefined, 200), ['sessions']);
});

test('the front desk opens the scan of a contract only while its stay keeps the room', async () => {
    const opened = async (role: string): Promise<string[]> => {
        const hotel = await server(sessionOf(role));
        const found: string[] = [];
        for (const id of ['to-come', 'lived-in', 'left', 'called-off']) {
            const path = `/contract-attachments/${id}/download-url`;
            if ((await statusOf(hotel, 'GET', path)) === 200) found.push(id);
        }
        return found;
    };
    const every = ['to-come', 'lived-in', 'left', 'called-off'];
    assert.deepEqual(await opened('FRONT_DESK'), ['to-come', 'lived-in']);
    assert.deepEqual(await opened('MANAGER'), every);
    assert.deepEqual(await opened('ADMIN'), every);
    assert.deepEqual(await opened('HOUSEKEEPER'), []);
});

test('who may check out does so at the room, and may not leave a room for cleaning by hand', async () => {
    for (const role of ['FRONT_DESK', 'MANAGER']) {
        const { api } = await server(sessionOf(role));
        const rooms = new RoomRepository({ api });
        const desk = new RoomDeskOperationsService(
            rooms,
            new ReservationRepository({ api }),
            new GuestRepository({ api }),
        );
        await assert.rejects(rooms.setStatus('r1', 'CLEANING'), { status: 403 }, role);
        const outcome = await desk.checkOut('r1', TODAY);
        assert.equal(outcome?.result?.status, 'CLEANING', role);
        assert.equal((await rooms.findAll()).find(({ id }) => id === 'r1')?.status, 'CLEANING');
    }
});

test('a status that only an action writes is written by no other request', async () => {
    const hotel = await server(sessionOf('ADMIN'));
    const before = await everyRow(hotel);
    const writes: [string, object][] = [
        ['/reservations/booked', { status: 'CHECKED_IN' }],
        ['/reservations/in', { status: 'CHECKED_OUT' }],
        ['/contracts/draft', { status: 'SIGNED' }],
        ['/contracts/to-come', { status: 'ENDED' }],
    ];
    for (const [path, body] of writes) {
        assert.equal(await statusOf(hotel, 'PUT', path, body), 403, path);
    }
    assert.deepEqual(await everyRow(hotel), before);
});

test('the answer the calendar writes is taken as an answer, and another change is not', async () => {
    const { api } = await server({ permissions: [CALENDAR.main, CALENDAR.answer] });
    const events = new EventRepository({ api });
    const single = (await events.findAll()).find(({ id }) => id === 'single');
    assert.ok(single !== undefined);
    const draft = draftOf(single);
    const shown = {
        original_starts_at: null,
        starts_at: single.starts_at,
        ends_at: single.ends_at,
        recurrence_rule: null,
    };
    const change = (next: IEventDraft): Promise<unknown> =>
        events.changeOccurrence('single', { scope: 'this', shown, draft: next });
    const attendees = [{ name: 'Hana', response: 'ACCEPTED' as const }];
    await change({ ...draft, attendees });
    await assert.rejects(change({ ...draft, title: { th: 'ใหม่', en: draft.title.en } }), {
        status: 403,
        message: REFUSED,
    });
});

test('a refused write is told in words, and the page reads again', async () => {
    const { api } = await server(sessionOf('HOUSEKEEPER'));
    const guests = new GuestRepository({ api });
    const told: string[] = [];
    let reads = 0;
    await writeThenReload(
        { toast: (text, tone) => told.push(`${tone}: ${text}`) },
        () => guests.remove('g1'),
        'Deleted',
        () => {
            reads += 1;
            return Promise.resolve();
        },
    );
    assert.deepEqual(told, [`error: ${REFUSED}`]);
    assert.equal(reads, 1);
});

test('the sessions come from the data file every time, not from what was stored', async () => {
    const stored = new Map([['demo-hotel.mock.sessions', '[]']]);
    const resources = hotelTables
        .filter(({ type }) => type === 'sessions')
        .map((resource) => ({
            ...resource,
            seed: (): Promise<unknown> => Promise.resolve(sessionRows),
        }));
    const fetch = createMockFetch({
        resources,
        storage: {
            getItem: (key) => stored.get(key) ?? null,
            setItem: (key, value): void => {
                stored.set(key, value);
            },
        },
        prefix: 'demo-hotel.mock.',
        basePath: '/api',
    });
    const sessions = new SessionRepository({ api: new ApiClient({ baseUrl: '/api', fetch }) });
    assert.equal((await sessions.findAll()).length, ROLES.length);
    assert.equal(stored.get('demo-hotel.mock.sessions'), '[]');
});

const CONTACT = ['address', 'email', 'phone'];

const isAttributes = (value: unknown): value is Readonly<Record<string, unknown>> =>
    typeof value === 'object' && value !== null;

const isAnswered = guardOf<{ attributes: Readonly<Record<string, unknown>> }>({
    attributes: isAttributes,
});

/** The contact columns that each answer to a path holds, one list for each guest in it. */
async function contactIn({ fetch }: Server, path: string): Promise<string[][]> {
    const response = await fetch(`/api${path}`, {});
    assert.equal(response.status, 200, path);
    const rows = [dataOf(await response.json())].flat();
    return rows.map((row) => {
        assert.ok(isAnswered(row), path);
        assert.deepEqual(row.attributes['name'], { th: 'ฮานะ', en: 'Hana' }, path);
        return CONTACT.filter((column) => column in row.attributes);
    });
}

const GUEST_READS = [
    '/guests',
    '/guests?ignore_limit=true',
    '/guests/g1',
    '/guests?filter=id||$in||g1',
];

test('a guest is whole to who may open the Guests page, and a name to who only reads names', async () => {
    const whole: string[] = [];
    for (const role of ROLES) {
        const session = sessionOf(role);
        const isWhole = session.permissions.includes(GUESTS.list);
        if (isWhole) whole.push(role);
        const hotel = await server(session);
        for (const path of GUEST_READS) {
            const held = await contactIn(hotel, path);
            assert.deepEqual(held, [isWhole ? CONTACT : []], `${role}: ${path}`);
        }
        const guests = new GuestRepository({ api: hotel.api });
        assert.deepEqual(await guests.findNamesByIds(['g1']), [
            { id: 'g1', name: { th: 'ฮานะ', en: 'Hana' } },
        ]);
        const byId = guests.findByIds(['g1']);
        if (isWhole) assert.equal((await byId)[0]?.phone, '1', role);
        else await assert.rejects(byId, { name: 'ApiError' }, role);
    }
    assert.deepEqual(whole, ['FRONT_DESK', 'MANAGER', 'ADMIN']);
});

test('a housekeeper learns nothing of a phone, an e-mail or an address by asking about it', async () => {
    const hotel = await server(sessionOf('HOUSEKEEPER'));
    const answers = async (query: string): Promise<[number, unknown]> => {
        const response = await hotel.fetch(`/api/guests?${query}`, {});
        const body: unknown = await response.json();
        assert.ok(typeof body === 'object' && body !== null && 'errors' in body, query);
        return [response.status, body.errors];
    };
    const probes = [
        (value: string): string => `filter=phone||$digits||${value}`,
        (value: string): string => `or=name_th||$cont||x&or=email||$cont||${value}`,
        (value: string): string => `s={"address":{"$starts":"${value}"}}`,
    ];
    for (const probe of probes) {
        const right = await answers(probe('1'));
        assert.equal(right[0], 400, probe('1'));
        assert.deepEqual(await answers(probe('zzz')), right, probe('zzz'));
    }
    for (const column of CONTACT) assert.equal((await answers(`sort=${column}`))[0], 400, column);
});

test('the room plan and the calendar of a housekeeper name who is staying', async () => {
    const { api } = await server(sessionOf('HOUSEKEEPER'));
    const rooms = new RoomRepository({ api });
    const reservations = new ReservationRepository({ api });
    const guests = new GuestRepository({ api });
    const desk = new RoomDeskOperationsService(rooms, reservations, guests);
    const plan = await desk.findPlan(TODAY);
    assert.deepEqual(plan.find(({ room }) => room.id === 'r1')?.guest, { th: 'ฮานะ', en: 'Hana' });
    const data = await readCalendarData(
        { from: TODAY, to: LATER },
        {
            // The test's calendars are no more than the writes need.
            calendarLists: { findAll: () => Promise.resolve([]) },
            calendar: new EventRepository({ api }),
            reservations,
            guests,
            rooms,
        },
    );
    assert.deepEqual(
        data.guests.map(({ id }) => id),
        ['g1'],
    );
});

test('every other page that names a guest reads it with no more than its own permission', async () => {
    for (const page of [STAYS.list, STAYS.calendar, CONTRACTS.list, CONTRACTS.document]) {
        const { api } = await server({ permissions: [page] });
        const guests = new GuestRepository({ api });
        assert.equal((await guests.findNamesByIds(['g1'])).length, 1, page);
        assert.equal((await guests.findByName('hana')).rows.length, 1, page);
    }
    const { api } = await server({ permissions: [STAYS.calendar] });
    const reservations = new ReservationRepository({ api });
    const data = await readStayWindow(TODAY, LATER, {
        reservations: { findOverlapping: () => reservations.findHolding() },
        guests: new GuestRepository({ api }),
        rooms: { findAll: () => Promise.resolve([]) },
    });
    assert.equal(data.guests.get('g1')?.name.en, 'Hana');
});

test('who may open the paper of a contract, or pick a guest for one, is given the whole guest', () => {
    // The paper prints the address and the phone, and a form finds a guest by phone or e-mail.
    const needs = [CONTRACTS.document, CONTRACTS.create, CONTRACTS.update, STAYS.create];
    for (const role of ROLES) {
        const { permissions } = sessionOf(role);
        if (needs.some((need) => permissions.includes(need))) {
            assert.ok(permissions.includes(GUESTS.list), role);
        }
    }
});
