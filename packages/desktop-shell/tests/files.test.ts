import assert from 'node:assert/strict';
import { test } from 'node:test';

import { ApiClient, ApiError } from '../src/api/api-client.service.ts';
import { isUploadTicket } from '../src/api/envelope.util.ts';
import type { Fetch } from '../src/api/types/fetch.type.ts';
import { STORAGE_PATH, TICKET_LIFETIME_MS } from '../src/mock/constants/upload.constants.ts';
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

function server(): { api: ApiClient; files: IMockFiles; fetch: Fetch } {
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
    return { api: new ApiClient({ baseUrl: '/api', fetch }), files, fetch };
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

const ticketOf = (api: ApiClient): Promise<{ upload_url: string; object_key: string }> =>
    api.create('/attachments/presign', isUploadTicket, {
        content_type: 'application/pdf',
        size: pdf().size,
    });

const put = async (fetch: Fetch, url: string, body: File = pdf()): Promise<number> =>
    (await fetch(url, { method: 'PUT', body })).status;

test('files: bytes are not taken for a key that no ticket named', async () => {
    const { api, files, fetch } = server();
    const { object_key } = await ticketOf(api);
    for (const key of ['attachments/made-up', `${object_key}x`, 'other/made-up', '']) {
        assert.equal(await put(fetch, `/api/${STORAGE_PATH}/${key}`), 403, key);
        assert.equal(await files.get(key), null, key);
    }
});

test('files: a ticket takes bytes once', async () => {
    const { api, files, fetch } = server();
    const { upload_url, object_key } = await ticketOf(api);
    assert.equal(await put(fetch, upload_url, pdf('%PDF-1.7 first')), 200);
    assert.equal(await put(fetch, upload_url, pdf('%PDF-1.7 second')), 403);
    assert.equal(await (await files.get(object_key))?.text(), '%PDF-1.7 first');
});

test('files: a file the storage refuses does not spend the ticket', async () => {
    const { api, fetch } = server();
    const { upload_url } = await ticketOf(api);
    const html = new File(['<p></p>'], 'a.html', { type: 'text/html' });
    assert.equal(await put(fetch, upload_url, html), 400);
    assert.equal(await put(fetch, upload_url), 200);
});

test('files: a ticket is good for a short time', async (context) => {
    context.mock.timers.enable({ apis: ['Date'], now: Date.now() });
    const { api, files, fetch } = server();
    const early = await ticketOf(api);
    const late = await ticketOf(api);
    context.mock.timers.tick(TICKET_LIFETIME_MS - 1);
    assert.equal(await put(fetch, early.upload_url), 200);
    context.mock.timers.tick(1);
    assert.equal(await put(fetch, late.upload_url), 403);
    assert.equal(await files.get(late.object_key), null);
});

test('files: an upload is named by one record, so its key alone reads nothing', async () => {
    const { api, fetch } = server();
    const row = await api.upload('/attachments', isRow, pdf(), { owner_id: 'c1' });
    const borrowed = { owner_id: 'c2', object_key: row.object_key, file_name: 'a.pdf' };
    await assert.rejects(api.create('/attachments', isRow, borrowed), { field: 'object_key' });
    assert.equal((await api.findAll('/attachments', isRow)).length, 1);
    // The storage has no route that answers for a key.
    assert.equal((await fetch(`/api/${STORAGE_PATH}/${row.object_key}`, {})).status, 404);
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
