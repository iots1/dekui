import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ApiClient, ApiError, createMockFetch } from '@dekui/desktop-shell';

import { mockResources } from '../mock/index.ts';
import { ContractFileService } from '../src/modules/appointment-bc/contracts/api/contract-file.service.ts';
import { canHoldScan } from '../src/modules/appointment-bc/contracts/domain/contract-file.model.ts';

function service(): ContractFileService {
    const map = new Map<string, string>();
    const resources = mockResources.map((resource) => ({
        ...resource,
        seed: (): Promise<unknown> => Promise.resolve([]),
    }));
    const fetch = createMockFetch({
        resources,
        storage: {
            getItem: (key) => map.get(key) ?? null,
            setItem: (key, value): void => {
                map.set(key, value);
            },
        },
        prefix: '',
        basePath: '/api',
    });
    return new ContractFileService({ api: new ApiClient({ baseUrl: '/api', fetch }) });
}

const scan = (name: string): File => new File(['%PDF-1.7'], name, { type: 'application/pdf' });

test('contract files: only a paper that was signed has a scan', () => {
    assert.equal(canHoldScan({ status: 'DRAFT' }), false);
    assert.equal(canHoldScan({ status: 'SIGNED' }), true);
    assert.equal(canHoldScan({ status: 'ENDED' }), true);
});

test('contract files: a scan is kept with its contract, opened and removed', async () => {
    const files = service();
    const kept = await files.attach('c1', scan('signed.pdf'));
    await files.attach('c2', scan('other.pdf'));
    assert.deepEqual(
        (await files.findAll('c1')).map((file) => file.file_name),
        ['signed.pdf'],
    );
    assert.equal(await (await fetch(await files.linkTo(kept.id))).text(), '%PDF-1.7');
    await files.remove(kept.id);
    assert.deepEqual(await files.findAll('c1'), []);
    await assert.rejects(files.linkTo(kept.id), ApiError);
});
