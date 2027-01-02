/**
 * The flows of this folder run against the built site, served as `pnpm preview` serves it, in a
 * headless Chromium that is driven by the keyboard. `pnpm smoke` builds the site first.
 */
import type { PlaywrightTestConfig } from '@playwright/test';

// Not the dev server's port, so that one may run meanwhile.
const port = process.env['PORT'] ?? '5191';
const baseURL = `http://127.0.0.1:${port}/`;

const config: PlaywrightTestConfig = {
    testMatch: '*.smoke.ts',
    outputDir: '../../test-results',
    fullyParallel: true,
    // No retry: it would hide a flow that fails now and then.
    retries: 0,
    forbidOnly: process.env['CI'] === 'true',
    reporter: 'list',
    // A runner of CI is slower than the computer a flow was written on.
    expect: { timeout: 10_000 },
    use: {
        baseURL,
        browserName: 'chromium',
        // The flows look for the English words, and dates have to read alike on every computer.
        locale: 'en-US',
        timezoneId: 'Asia/Bangkok',
        trace: 'retain-on-failure',
    },
    webServer: {
        command: 'pnpm run preview',
        cwd: '../..',
        env: { PORT: port },
        url: baseURL,
        // Never a server that is there already: it may serve another build.
        reuseExistingServer: false,
    },
};

export default config;
