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

test('what ships may not cast to what nothing checked; a test may, for its stand-ins', async () => {
    const refused = ['const id = value as Row;', 'const name = (value as { name: string }).name;'];
    const allowed = ['const units = [1, 2] as const;', 'const wider = 1 as number | null;'];
    const code = [...refused, ...allowed];
    const head = 'declare const value: unknown; interface Row { id: string }';
    assert.deepEqual(await reported([head, ...code], SHIPPED, [UNSAFE_CAST]), refused);
    assert.deepEqual(await reported([head, ...code], TEST, [UNSAFE_CAST]), []);
});

test('an application is held to what a package is, and its tests to what a test is', async () => {
    const rulesAt = async (path: string): Promise<unknown[]> =>
        rulesOf(await eslint.calculateConfigForFile(path));
    const application = `${repository}apps/demo-hotel/src`;
    assert.deepEqual(await rulesAt(`${application}/main.entry.ts`), await rulesAt(SHIPPED));
    // The tests of a context stand in src/.
    const contextTest = `${application}/modules/guest-bc/tests/guests.test.ts`;
    assert.deepEqual(await rulesAt(contextTest), await rulesAt(TEST));
});

function rulesOf(config: unknown): unknown[] {
    assert.ok(typeof config === 'object' && config !== null && 'rules' in config);
    const { rules } = config;
    assert.ok(typeof rules === 'object' && rules !== null);
    return Object.entries(rules).filter(([name]) => RULES.includes(name));
}
