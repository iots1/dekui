/**
 * The lint rules that stand between outside text and the page. A selector that matches nothing says
 * nothing, so each way it is meant to report is linted here with the real config.
 */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { ESLint } from 'eslint';

const repository = fileURLToPath(new URL('../../../', import.meta.url));
// Type-aware lint takes only a file that a tsconfig holds: the text linted stands in for these.
const SHIPPED = `${repository}packages/desktop-shell/src/utils/text.util.ts`;
const TEST = fileURLToPath(import.meta.url);
const UNSAFE_CAST = '@typescript-eslint/no-unsafe-type-assertion';
const RULES = ['no-restricted-syntax', 'no-eval'];

const MARKUP = [
    'el.innerHTML = text;',
    'el.outerHTML = text;',
    "el['innerHTML'] = text;",
    "el['outerHTML'] = text;",
    "el.insertAdjacentHTML('beforeend', text);",
    "el['insertAdjacentHTML']('beforeend', text);",
    'range.createContextualFragment(text);',
    'el.setHTMLUnsafe(text);',
    'Document.parseHTMLUnsafe(text);',
    'frame.srcdoc = text;',
    "frame['srcdoc'] = text;",
    "h('iframe', { srcdoc: text });",
    "frame.setAttribute('srcdoc', text);",
];
const PARSE_CASTS = ['JSON.parse(text) as Row;', '(JSON.parse(text) as unknown) as Row;'];
const ANSWER_CASTS = ['(await response.json()) as Row;', 'response.json() as Promise<Row>;'];
const EVAL = ['eval(text);', 'globalThis.eval(text);'];
// `window` is a global only where the config says the code runs in a browser.
const BROWSER_EVAL = ['window.eval(text);'];
const ALLOWED = [
    'const parsed: unknown = JSON.parse(text);',
    'if (isRow(parsed)) use(parsed);',
    'const answered: unknown = await response.json();',
    'el.textContent = text;',
    "el.setAttribute('title', text);",
];

const LAYER_FILES = [
    'presenter/page-keys.util.ts',
    'view/search-box.util.ts',
    'domain/constants/views.constants.ts',
] as const;
const REQUEST_RULES = ['no-restricted-globals', 'no-restricted-properties'];
const REQUESTS = [
    "void fetch('/guests');",
    "void window.fetch('/guests');",
    "void globalThis.fetch('/guests');",
    "void self['fetch']('/guests');",
    'const { fetch: ask } = window;',
    'const send = fetch;',
    'new XMLHttpRequest();',
    "new window.EventSource('/events');",
    "new WebSocket('wss://localhost');",
    "navigator.sendBeacon('/guests');",
];
const NO_REQUESTS = [
    'void guests.findAll();',
    'void guests.fetch();',
    "const words = 'fetch';",
    'const load = (fetch: () => void): void => { fetch(); };',
];

const LISTENERS = [
    "document.addEventListener('keydown', run);",
    "document.body.addEventListener('click', run);",
    "document.documentElement.addEventListener('click', run);",
    "window.addEventListener('resize', run);",
    "globalThis.addEventListener('resize', run);",
    "self.addEventListener('resize', run);",
    "window.document.addEventListener('click', run);",
    "window.document.body.addEventListener('click', run);",
    "addEventListener('resize', run);",
    "document['addEventListener']('keydown', run);",
    "window?.addEventListener('resize', run);",
    'window.addEventListener(type, run);',
    'const listen = document.addEventListener.bind(document);',
    'document.onkeydown = run;',
    'document.body.onclick = run;',
    'window.onresize = run;',
    "window['onresize'] = run;",
    'onresize = run;',
    // An assignment takes the place of the one another window of the page made.
    'window.onafterprint = run;',
];
const NO_LISTENERS = [
    "input.addEventListener('keydown', run);",
    "calendar.el.addEventListener('keydown', run);",
    "document.querySelector('input')?.addEventListener('input', run);",
    'input.onchange = run;',
    "h('button', { onclick: run });",
    "window.addEventListener('beforeprint', run);",
    "window.addEventListener('afterprint', run, { once: true });",
    "addEventListener('afterprint', run);",
    "window.removeEventListener('resize', run);",
    "document.title = 'Rooms';",
    'let only = 1; only = 2;',
];

const eslint = new ESLint({ cwd: repository });

/** The lines of `code` that one of the rules above reports, when it stands in `filePath`. */
async function reported(
    code: string[],
    filePath: string,
    rules: readonly string[] = RULES,
): Promise<string[]> {
    const [result] = await eslint.lintText(code.join('\n'), { filePath });
    assert.ok(result !== undefined);
    assert.equal(result.fatalErrorCount, 0, JSON.stringify(result.messages));
    const lines = result.messages
        .filter(({ ruleId }) => ruleId !== null && rules.includes(ruleId))
        .map(({ line }) => line);
    return code.filter((_, index) => lines.includes(index + 1));
}

test('what ships may not parse markup, run text or cast what came from outside', async () => {
    const refused = [...MARKUP, ...PARSE_CASTS, ...ANSWER_CASTS, ...EVAL, ...BROWSER_EVAL];
    assert.deepEqual(await reported([...refused, ...ALLOWED], SHIPPED), refused);
});

test('a test may cast the answer of its mock, and nothing else of the above', async () => {
    const refused = [...MARKUP, ...PARSE_CASTS, ...EVAL];
    assert.deepEqual(await reported([...refused, ...ANSWER_CASTS], TEST), refused);
});

test('a name says DTO in capitals, in what ships and in a test', async () => {
    const refused = [
        'interface IGuestWriteDto { id: string }',
        'class GuestDto {}',
        'const toGuestDto = (): string => "";',
        'const guestDtoList: string[] = [];',
        'class Sender { readonly #guestDto = 1; }',
    ];
    const allowed = [
        'interface IGuestWriteDTO { id: string }',
        'const toGuestDTO = (): string => "";',
        'const dto = 1;',
        "import type { IPlain } from './plain.dto.ts';",
    ];
    for (const path of [SHIPPED, TEST]) {
        assert.deepEqual(await reported([...refused, ...allowed], path), refused);
    }
});

test('what ships may not cast to what nothing checked; a test may, for its stand-ins', async () => {
    const refused = ['const id = value as Row;', 'const name = (value as { name: string }).name;'];
    const allowed = ['const units = [1, 2] as const;', 'const wider = 1 as number | null;'];
    const code = [...refused, ...allowed];
    const head = 'declare const value: unknown; interface Row { id: string }';
    assert.deepEqual(await reported([head, ...code], SHIPPED, [UNSAFE_CAST]), refused);
    assert.deepEqual(await reported([head, ...code], TEST, [UNSAFE_CAST]), []);
});

test('nothing of an application asks the server but through ApiClient', async () => {
    const code = [...REQUESTS, ...NO_REQUESTS];
    // Files of shared/, which turbo.json names as what this test reads.
    const application = `${repository}apps/demo-hotel/src`;
    for (const path of LAYER_FILES) {
        const found = await reported(code, `${application}/shared/${path}`, REQUEST_RULES);
        assert.deepEqual(found, REQUESTS, path);
    }
    const rulesAt = async (path: string): Promise<unknown[]> =>
        rulesOf(await eslint.calculateConfigForFile(`${application}/${path}`), REQUEST_RULES);
    const inLayer = await rulesAt(`shared/${LAYER_FILES[0]}`);
    const guests = 'modules/guest-bc/guests';
    assert.deepEqual(await rulesAt(`${guests}/guests.module.ts`), inLayer);
    assert.deepEqual(await rulesAt(`${guests}/view/components/guest.component.ts`), inLayer);
    assert.deepEqual(await rulesAt('operations/room-desk/domain/usecases/a.usecase.ts'), inLayer);
    // A repository too: what it asks past ApiClient, no guard sees.
    const repositoryFile = `${guests}/infrastructure/repositories/guest.repository.ts`;
    assert.deepEqual(await rulesAt(repositoryFile), inLayer);
    assert.deepEqual(await rulesAt(`${guests}/infrastructure/guest.mapper.ts`), inLayer);
    const facade = 'operations/room-desk/infrastructure/room-desk-operations.service.ts';
    assert.deepEqual(await rulesAt(facade), inLayer);
    assert.deepEqual(await rulesAt('registry.config.ts'), inLayer);
    // The entry point hands the browser's `fetch` to ApiClient when there is a real server.
    assert.deepEqual(await rulesAt('main.entry.ts'), []);
});

test('a page of an application listens on its own elements, not on the document or window', async () => {
    // What was refused before still is: the rule that refuses a listener refuses these too.
    const refused = [...MARKUP, ...PARSE_CASTS, ...ANSWER_CASTS, ...LISTENERS];
    const application = `${repository}apps/demo-hotel/src`;
    for (const path of LAYER_FILES) {
        const found = await reported(
            [...refused, ...NO_LISTENERS],
            `${application}/shared/${path}`,
        );
        assert.deepEqual(found, refused, path);
    }
    // A test makes its own stand-ins, and the kit needs these. The entry point is held to what a
    // package is, which the next test asks.
    for (const path of [TEST, SHIPPED]) {
        assert.deepEqual(await reported(LISTENERS, path), [], path);
    }
});

test('an application is held to what a package is, and its tests to what a test is', async () => {
    const rulesAt = async (path: string): Promise<unknown[]> =>
        rulesOf(await eslint.calculateConfigForFile(path));
    const application = `${repository}apps/demo-hotel/src`;
    assert.deepEqual(await rulesAt(`${application}/main.entry.ts`), await rulesAt(SHIPPED));
    // The tests of a context stand in src/.
    const contextTest = `${application}/modules/guest-bc/tests/guests.test.ts`;
    assert.deepEqual(await rulesAt(contextTest), await rulesAt(TEST));
    // A page refuses more than a package does, and nothing less.
    const ofPackage = await refusalsAt(SHIPPED);
    const ofPage = await refusalsAt(`${application}/modules/guest-bc/guests/guests.module.ts`);
    assert.deepEqual(ofPage.slice(0, ofPackage.length), ofPackage);
});

/** What `no-restricted-syntax` refuses in the file at `path`. */
async function refusalsAt(path: string): Promise<unknown[]> {
    const config: unknown = await eslint.calculateConfigForFile(path);
    const [entry] = rulesOf(config, ['no-restricted-syntax']);
    assert.ok(Array.isArray(entry));
    const options: unknown = entry[1];
    assert.ok(Array.isArray(options));
    const all: readonly unknown[] = options;
    // The first is the severity.
    return all.slice(1);
}

function rulesOf(config: unknown, names: readonly string[] = RULES): unknown[] {
    assert.ok(typeof config === 'object' && config !== null && 'rules' in config);
    const { rules } = config;
    assert.ok(typeof rules === 'object' && rules !== null);
    return Object.entries(rules).filter(([name]) => names.includes(name));
}
