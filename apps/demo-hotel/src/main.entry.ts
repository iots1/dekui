import {
    ApiClient,
    createIdbFiles,
    createMockFetch,
    locale,
    startDesktop,
} from '@dekui/desktop-shell';

import { mockResources } from '../mock/index.ts';
import { modules } from './registry.config.ts';

const root = document.getElementById('app');
if (root === null) throw new Error('index.html has no #app');

// For a real backend, give its address as `baseUrl` and
// `fetch: (url, init) => window.fetch(url, init)`, then delete each mock/.
const api = new ApiClient({
    baseUrl: '/api',
    fetch: createMockFetch({
        resources: mockResources,
        storage: window.localStorage,
        files: createIdbFiles('demo-hotel.files'),
        prefix: 'demo-hotel.mock.',
        basePath: '/api',
    }),
});

await startDesktop({
    root,
    id: 'demo-hotel',
    name: locale === 'th' ? 'ระบบโรงแรม' : 'Hotel Desk',
    user: { id: 'front-desk', fullname: locale === 'th' ? 'พนักงานต้อนรับ' : 'Front desk' },
    modules,
    api,
});
