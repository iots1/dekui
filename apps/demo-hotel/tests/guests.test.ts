import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ApiClient, ApiError, createMockFetch } from '@dekui/desktop-shell';

import { mockResources } from '../mock/index.ts';
import { GuestService } from '../src/modules/guest-bc/guests/api/guest.service.ts';
import { searchGuests, toGuestDraft } from '../src/modules/guest-bc/guests/domain/guest.model.ts';
import type { IGuest } from '../src/modules/guest-bc/guests/domain/interfaces/guest.interface.ts';

const memory = (): Pick<Storage, 'getItem' | 'setItem'> => {
    const map = new Map<string, string>();
    return {
        getItem: (key) => map.get(key) ?? null,
        setItem: (key, value): void => {
            map.set(key, value);
        },
    };
};

/** The service on the application's own tables, started empty. */
function service(): GuestService {
    const resources = mockResources.map((resource) => ({
        ...resource,
        seed: (): Promise<unknown> => Promise.resolve([]),
    }));
    const fetch = createMockFetch({ resources, storage: memory(), prefix: '', basePath: '/api' });
    return new GuestService({ api: new ApiClient({ baseUrl: '/api', fetch }) });
}

const guest = (id: string, th: string, en: string, phone: string): IGuest => ({
    id,
    name: { th, en },
    phone,
    email: `${en.split(' ')[0]?.toLowerCase() ?? ''}@example.com`,
    address: null,
});

test('a guest is found by name in either language, e-mail or the digits of a phone number', () => {
    const hana = guest('1', 'ฮานะ ซาโตะ', 'Hana Sato', '088-901-2308');
    const wei = guest('2', 'เฉิน เหว่ย', 'Chen Wei', '083 456 7803');
    const rows = [hana, wei];
    assert.deepEqual(searchGuests(rows, ' hana '), [hana]);
    assert.deepEqual(searchGuests(rows, 'เหว่ย'), [wei]);
    assert.deepEqual(searchGuests(rows, 'CHEN@'), [wei]);
    assert.deepEqual(searchGuests(rows, '0834567'), [wei]);
    assert.deepEqual(searchGuests(rows), rows);
});

test('typed text is trimmed, and an optional field left empty is null', () => {
    assert.deepEqual(toGuestDraft({ name_th: ' ก ', name_en: '  ', phone: ' 1 ' }), {
        name_th: 'ก',
        name_en: null,
        phone: '1',
        email: null,
        address: null,
    });
});

test('a guest is added, changed and removed, the name coming back in both languages', async () => {
    const guests = service();
    const added = await guests.save(toGuestDraft({ name_th: 'ก', phone: '1' }));
    assert.deepEqual(added.name, { th: 'ก', en: null });
    await guests.save(toGuestDraft({ name_th: 'ก', name_en: 'A', phone: '1' }), added.id);
    assert.deepEqual(
        (await guests.findAll()).map((row) => row.name),
        [{ th: 'ก', en: 'A' }],
    );
    await guests.remove(added.id);
    assert.deepEqual(await guests.findAll(), []);
});

test('a guest without a phone number is refused', async () => {
    await assert.rejects(
        service().save(toGuestDraft({ name_th: 'ก' })),
        (error) => error instanceof ApiError && error.field === 'phone' && error.code === 400001,
    );
});
