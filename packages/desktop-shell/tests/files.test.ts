import assert from 'node:assert/strict';
import { test } from 'node:test';

import { ApiClient, ApiError } from '../src/api/api-client.service.ts';
import type { IMockFiles } from '../src/mock/interfaces/mock-files.interface.ts';
import { createMemoryFiles } from '../src/mock/mock-files.store.ts';
import { createMockFetch } from '../src/mock/mock-server.service.ts';
import { MAX_FILE_BYTES } from '../src/utils/constants/file.constants.ts';
import { fileProblem, formatSize } from '../src/utils/file.util.ts';
import { guardOf, isNumber, isText } from '../src/utils/guard.util.ts';
import type { Guard } from '../src/utils/types/guard.type.ts';

interface Row {
    id: string;
    object_key: string;
    file_name: string;
    content_type: string;
    size: number;
    owner_id: string;
}

const isRow: Guard<Row> = guardOf<Row>({
    id: isText,
    object_key: isText,
    file_name: isText,
    content_type: isText,
    size: isNumber,
    owner_id: isText,
});

function server(): { api: ApiClient; files: IMockFiles } {
    const map = new Map<string, string>();
    const files = createMemoryFiles();
    const fetch = createMockFetch({
        resources: [
            {
                type: 'attachments',
                columns: ['owner_id', 'object_key', 'file_name', 'content_type', 'size'],
                required: ['owner_id', 'object_key', 'file_name'],
                holdsFiles: true,
            },
        ],
        storage: {
            getItem: (key) => map.get(key) ?? null,
            setItem: (key, value): void => {
                map.set(key, value);
            },
        },
        files,
        prefix: 't.',
        basePath: '/api',
    });
    return { api: new ApiClient({ baseUrl: '/api', fetch }), files };
}

const pdf = (text = '%PDF-1.7 scan'): File =>
    new File([text], 'สัญญา.pdf', { type: 'application/pdf' });

test('files: an upload is stored, listed and can be downloaded', async () => {
    const { api } = server();
    const row = await api.upload('/attachments', isRow, pdf(), { owner_id: 'c1' });
    assert.equal(row.file_name, 'สัญญา.pdf');
    assert.equal(row.content_type, 'application/pdf');
    assert.equal(row.size, pdf().size);
    assert.equal(row.owner_id, 'c1');
    assert.deepEqual(
        (await api.findAll('/attachments', isRow)).map((r) => r.id),
        [row.id],
    );
    const url = await api.downloadUrl(`/attachments/${row.id}`);
    assert.equal(await (await fetch(url)).text(), '%PDF-1.7 scan');
});

test('files: removing the record removes the file too', async () => {
    const { api, files } = server();
    const row = await api.upload('/attachments', isRow, pdf(), { owner_id: 'c1' });
    await api.remove(`/attachments/${row.id}`);
    assert.equal(await files.get(row.object_key), null);
    await assert.rejects(api.downloadUrl(`/attachments/${row.id}`), ApiError);
});

test('files: a file that is too big, empty or of another type is refused', async () => {
    const { api } = server();
    const refused = (file: File): Promise<void> =>
        assert.rejects(api.upload('/attachments', isRow, file, { owner_id: 'c1' }), ApiError);
    await refused(new File(['<script></script>'], 'a.html', { type: 'text/html' }));
    await refused(new File([], 'a.pdf', { type: 'application/pdf' }));
    await refused(
        new File([new Uint8Array(MAX_FILE_BYTES + 1)], 'big.pdf', { type: 'application/pdf' }),
    );
    assert.deepEqual(await api.findAll('/attachments', isRow), []);
});

test('files: a record cannot point at a file that was never uploaded', async () => {
    const { api } = server();
    const body = { owner_id: 'c1', object_key: 'attachments/none', file_name: 'a.pdf' };
    await assert.rejects(api.create('/attachments', isRow, body), ApiError);
});

test('files: the limits and the size on screen', () => {
    assert.equal(fileProblem({ type: 'image/png', size: 10 }), null);
    assert.equal(fileProblem({ type: 'image/svg+xml', size: 10 }), 'TYPE');
    assert.equal(fileProblem({ type: 'image/png', size: 0 }), 'EMPTY');
    assert.equal(fileProblem({ type: 'image/png', size: MAX_FILE_BYTES + 1 }), 'SIZE');
    assert.equal(formatSize(900), '900 B');
    assert.equal(formatSize(2048), '2 KB');
    assert.equal(formatSize(MAX_FILE_BYTES), '5.0 MB');
});
