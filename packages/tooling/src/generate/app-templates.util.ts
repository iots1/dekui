/** The files of a new, empty application, by path inside its folder. */

const json = (value: unknown): string => `${JSON.stringify(value, null, 4)}\n`;

const escapeHtml = (text: string): string =>
    text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('"', '&quot;');

const manifest = (app: string, title: string): string =>
    json({
        name: title,
        short_name: title,
        id: app,
        start_url: './index.html',
        display: 'standalone',
        background_color: '#efeafb',
        theme_color: '#efeafb',
        icons: [{ src: 'assets/icon.svg', sizes: 'any', type: 'image/svg+xml' }],
    });

const page = (title: string): string => `<!DOCTYPE html>
<html lang="en">
    <head>
        <meta charset="UTF-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <meta name="theme-color" content="#efeafb" />
        <title>${escapeHtml(title)}</title>
        <link rel="manifest" href="manifest.webmanifest" />
        <link rel="icon" href="assets/icon.svg" type="image/svg+xml" />
        <link rel="stylesheet" href="packages/ui-framework/dist/framework.css" />
        <link rel="stylesheet" href="dist/app.css" />
        <script type="importmap">
            {
                "imports": {
                    "@dekui/desktop-shell": "./packages/desktop-shell/dist/index.js",
                    "@dekui/desktop-shell/mock": "./packages/desktop-shell/dist/mock/index.js",
                    "@dekui/ui-framework/theme": "./packages/ui-framework/dist/theme.service.js"
                }
            }
        </script>
        <script type="module" src="src/main.entry.ts"></script>
    </head>
    <body>
        <div id="app" class="shell"></div>
        <noscript>This application needs JavaScript.</noscript>
    </body>
</html>
`;

const icon = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="15" fill="#c7d2fe"/><path d="M14 18h36v28H14z M14 26h36" fill="none" stroke="#1e1b4b" stroke-width="5" stroke-linejoin="round"/></svg>
`;

const packageJson = (app: string): string =>
    json({
        name: app,
        version: '0.1.0',
        private: true,
        type: 'module',
        scripts: {
            dev: 'node ../../packages/tooling/src/site/dev.command.ts',
            build: 'sass --pkg-importer=node styles/index.scss:dist/app.css --no-source-map --style=compressed && node ../../packages/tooling/src/site/build-site.command.ts',
            preview: 'node ../../packages/tooling/src/site/serve.command.ts dist/site',
            test: 'node --test "tests/**/*.test.ts"',
            check: 'node ../../packages/tooling/src/check.command.ts',
            typecheck: 'tsc && tsc -p tests',
            // The files that check does: the contexts, shared/ and operations/ have their own.
            lint: 'eslint "{src,mock,tests,scripts}/**/*.ts" --ignore-pattern "src/modules/*/**" --ignore-pattern "src/shared/**" --ignore-pattern "src/operations/**" --fix --max-warnings 0',
            format: 'prettier --write "{src,mock,tests,scripts}/**/*.ts" "{src,styles}/**/*.{css,scss}" "!src/modules/*/**" "!src/shared/**" "!src/operations/**" && stylelint --fix --allow-empty-input "{src,styles}/**/*.{css,scss}"',
        },
        dependencies: {
            '@dekui/desktop-shell': 'workspace:*',
            '@dekui/ui-framework': 'workspace:*',
        },
        devDependencies: {
            '@dekui/tooling': 'workspace:*',
            '@types/node': 'catalog:',
            sass: 'catalog:',
            typescript: 'catalog:',
        },
    });

/** The name on screen, in both languages once a Thai one is given. */
const nameOf = (title: string, titleTh: string): string =>
    titleTh === title
        ? JSON.stringify(title)
        : `locale === 'th' ? ${JSON.stringify(titleTh)} : ${JSON.stringify(title)}`;

const main = (
    app: string,
    title: string,
    titleTh: string,
): string => `import { ApiClient, locale, startDesktop } from '@dekui/desktop-shell';
import { createMockFetch } from '@dekui/desktop-shell/mock';

import { mockResources } from '../mock/index.ts';
import { MOCK_DATA_VERSION } from './constants/mock.constants.ts';
import { modules } from './registry.config.ts';

const root = document.getElementById('app');
if (root === null) throw new Error('index.html has no #app');

// For a real backend, give its address as \`baseUrl\` and
// \`fetch: (url, init) => window.fetch(url, init)\`, then delete each mock/ and the line of
// \`@dekui/desktop-shell/mock\` in index.html.
const api = new ApiClient({
    baseUrl: '/api',
    fetch: createMockFetch({
        resources: mockResources,
        storage: window.localStorage,
        prefix: '${app}.mock.',
        version: MOCK_DATA_VERSION,
        basePath: '/api',
    }),
});

await startDesktop({
    root,
    id: '${app}',
    name: ${nameOf(title, titleTh)},
    user: { id: 'local', fullname: locale === 'th' ? 'ผู้ใช้ในเครื่อง' : 'Local user' },
    modules,
    api,
});
`;

const mock = `/** The pretend backend of this application: the tables of every context, each in its own mock/. */
import type { IMockResource } from '@dekui/desktop-shell/mock';

export const mockResources: IMockResource[] = [];
`;

const mockConstants = `/**
 * The shape of the rows the mock keeps in the browser. Raise it when rows stored before would no
 * longer pass their guard: a field added that the guard requires, or one whose type changes. What
 * was entered is removed then, and the seed is read again.
 */
export const MOCK_DATA_VERSION = 1;
`;

const registry = `/** The modules of this application. \`pnpm gen page\` adds to the list. */
import type { IAppModule } from '@dekui/desktop-shell';

export const modules: IAppModule[] = [];
`;

const architectureTest = `import assert from 'node:assert/strict';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { layerViolations } from '@dekui/tooling/architecture';

test('every layer imports only what it may', () => {
    assert.deepEqual(layerViolations(fileURLToPath(new URL('..', import.meta.url))), []);
});
`;

export const appFiles = ({
    app,
    title,
    titleTh = title,
}: {
    app: string;
    title: string;
    /** The title in Thai; the English one stands in until it is given. */
    titleTh?: string | undefined;
}): Record<string, string> => ({
    'package.json': packageJson(app),
    'index.html': page(title),
    'manifest.webmanifest': manifest(app, title),
    'assets/icon.svg': icon,
    'styles/index.scss': '// Styles only this application needs, on top of the framework.\n',
    'tsconfig.json': json({
        extends: '../../tsconfig.base.json',
        include: ['src', 'mock'],
        exclude: ['src/**/tests'],
    }),
    'tsconfig.build.json': json({
        extends: './tsconfig.json',
        compilerOptions: {
            noEmit: false,
            rewriteRelativeImportExtensions: true,
            rootDir: '.',
            outDir: 'dist/site',
        },
    }),
    'src/main.entry.ts': main(app, title, titleTh),
    'src/constants/mock.constants.ts': mockConstants,
    'src/registry.config.ts': registry,
    'mock/index.ts': mock,
    'src/modules/.gitkeep': '',
    'tests/tsconfig.json': json({
        extends: '../tsconfig.json',
        compilerOptions: { types: ['node'] },
        include: ['.', '../src', '../mock'],
    }),
    'tests/architecture.test.ts': architectureTest,
});
