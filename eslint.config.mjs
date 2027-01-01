import { fileURLToPath } from 'node:url';
import eslint from '@eslint/js';
import eslintConfigPrettier from 'eslint-config-prettier';
import globals from 'globals';
import tseslint from 'typescript-eslint';

// What parses text as markup: a property or a method of an element, of a range or of `Document`.
const MARKUP_NAMES = [
    'innerHTML',
    'outerHTML',
    'insertAdjacentHTML',
    'createContextualFragment',
    'setHTMLUnsafe',
    'parseHTMLUnsafe',
];
const SINK = `/^(${MARKUP_NAMES.join('|')})$/`;
const MARKUP_MESSAGE = 'Markup is never parsed from text: build elements with h().';

const anyOf = (...selectors) => `:matches(${selectors.join(', ')})`;
const CAST = anyOf('TSAsExpression', 'TSTypeAssertion');
const CALL_OF_JSON = "CallExpression.expression[callee.property.name='json']";
const AWAIT_OF_JSON = "AwaitExpression.expression[argument.callee.property.name='json']";

// What `no-restricted-syntax` refuses everywhere. A block that sets the rule again replaces the
// whole list for its files, so it spreads this one in.
const RESTRICTED_SYNTAX = [
    {
        // By its name, or by the same name as text: el['innerHTML'].
        selector: anyOf(
            `MemberExpression[property.name=${SINK}]`,
            `MemberExpression[computed=true][property.value=${SINK}]`,
        ),
        message: MARKUP_MESSAGE,
    },
    {
        // srcdoc is a whole page: assigned, set as an attribute, or handed to h().
        selector: anyOf(
            "AssignmentExpression > MemberExpression.left[property.name='srcdoc']",
            "AssignmentExpression > MemberExpression.left[property.value='srcdoc']",
            "Property[key.name='srcdoc']",
            "Property[key.value='srcdoc']",
            "CallExpression[callee.property.name='setAttribute'][arguments.0.value='srcdoc']",
        ),
        message: MARKUP_MESSAGE,
    },
    {
        selector: `${CAST} > CallExpression.expression[callee.object.name='JSON'][callee.property.name='parse']`,
        message:
            '`as` checks nothing, and the text may hold anything: take it as `unknown`, then a guard (guardOf).',
    },
    {
        selector: "CallExpression[callee.name='Boolean']",
        message:
            "Boolean(x) is true for the string 'false'. Compare explicitly (!== undefined, === true, !== '').",
    },
    {
        selector: "UnaryExpression[operator='!'] > UnaryExpression[operator='!']",
        message:
            "!!x is true for the string 'false'. Compare explicitly (!== undefined, === true, !== '').",
    },
    {
        // At the end of a name or before its next word: a longer word that starts so is not meant.
        selector: anyOf(
            'Identifier[name=/Dto(?![a-z])/]',
            'PrivateIdentifier[name=/Dto(?![a-z])/]',
        ),
        message: 'Write DTO in capitals: IGuestWriteDTO, toGuestWriteDTO.',
    },
];

// A test may cast the answer of its own mock; what ships may not.
const ANSWER_CAST = {
    selector: `${CAST} > ${anyOf(CALL_OF_JSON, AWAIT_OF_JSON)}`,
    message:
        '`as` checks nothing, and an answer may hold anything: read it through ApiClient, or take it as `unknown`, then a guard.',
};

// What asks a server past ApiClient, and so past the guard of the record.
const REQUEST_MESSAGE = 'Ask through a repository in infrastructure/, which asks through ApiClient.';
const REQUEST_GLOBALS = ['fetch', 'XMLHttpRequest', 'EventSource', 'WebSocket'];
const GLOBAL_OBJECTS = ['window', 'globalThis', 'self'];

// What the document and the window hear goes on after the window of a page is closed, and is heard
// once for each window the page is open in.
const LISTENER_MESSAGE =
    'A listener on document or window outlives the page: keys go in its keymap, the rest on its own element.';
const PAGE_ROOT = `/^(document|${GLOBAL_OBJECTS.join('|')})$/`;
const OF_PAGE = anyOf(
    `[object.name=${PAGE_ROOT}]`,
    // document.body, window.document
    `[object.object.name=${PAGE_ROOT}][object.property.name=/^(document|body|documentElement)$/]`,
    // window.document.body
    `[object.object.property.name='document'][object.property.name=/^(body|documentElement)$/]`,
);
// By its name, or by the same name as text: document['onkeydown'].
const named = (name) => anyOf(`[property.name=${name}]`, `[computed=true][property.value=${name}]`);
// The browser tells only the window that a print starts and ends.
const PRINT_CALL = 'CallExpression[arguments.0.value=/^(before|after)print$/]';
const ON_GLOBALS = Object.keys(globals.browser).filter((name) => name.startsWith('on'));
const PAGE_LISTENERS = [
    // Called or only taken, as by `.bind`.
    `:not(${PRINT_CALL}) > MemberExpression${OF_PAGE}${named("'addEventListener'")}`,
    `CallExpression[callee.name='addEventListener']:not(${PRINT_CALL})`,
    `AssignmentExpression > MemberExpression.left${OF_PAGE}${named('/^on[a-z]+$/')}`,
    // Listed, as a variable may start with "on" too: `only`.
    `AssignmentExpression > Identifier.left[name=/^(${ON_GLOBALS.join('|')})$/]`,
].map((selector) => ({ selector, message: LISTENER_MESSAGE }));

// A cast that nothing checks, where the compiler cannot be told: each stays for the reason beside it.
// A new one in these files is still reported, by the `type-guard` hook.
const CASTING_FILES = [
    'packages/desktop-shell/src/core/dom.util.ts', // `on…` of h(): that it is a listener, not only a function
    'packages/desktop-shell/src/widgets/dialog.component.ts', // the answer, kept in a map by element
    'packages/desktop-shell/src/widgets/field.component.ts', // a field's maker, picked by its `type`
    'apps/*/src/modules/*/mock/index.ts', // the rows of the application's own `data/`
];

// The `strict` type-checked set of typescript-eslint, no warnings (only errors), and the same rules
// for tests.
export default tseslint.config(
    {
        ignores: [
            '**/node_modules/**',
            '**/dist/**',
            'eslint.config.mjs',
            'stylelint.config.mjs',
            '.prettierrc.cjs',
        ],
    },
    // A switched-off rule is a hole nobody sees.
    { linterOptions: { noInlineConfig: true, reportUnusedDisableDirectives: 'error' } },
    { files: ['**/*.ts'] },
    eslint.configs.recommended,
    ...tseslint.configs.strictTypeChecked,
    eslintConfigPrettier,
    {
        languageOptions: {
            sourceType: 'module',
            parserOptions: {
                projectService: true,
                tsconfigRootDir: fileURLToPath(new URL('.', import.meta.url)),
            },
        },
        rules: {
            // An inline callback takes its types from the function it is passed to; every other
            // function writes them down, `void` included.
            '@typescript-eslint/explicit-function-return-type': [
                'error',
                { allowExpressions: false, allowTypedFunctionExpressions: true },
            ],
            '@typescript-eslint/explicit-module-boundary-types': 'error',
            '@typescript-eslint/no-explicit-any': ['error', { fixToUnknown: false }],
            '@typescript-eslint/no-unsafe-type-assertion': 'error',
            '@typescript-eslint/strict-boolean-expressions': [
                'error',
                { allowString: false, allowNumber: false, allowNullableObject: false },
            ],
            '@typescript-eslint/switch-exhaustiveness-check': 'error',
            '@typescript-eslint/prefer-readonly': 'error',
            '@typescript-eslint/consistent-type-imports': [
                'error',
                { fixStyle: 'inline-type-imports' },
            ],
            '@typescript-eslint/restrict-template-expressions': ['error', { allowNumber: true }],
            '@typescript-eslint/no-confusing-void-expression': [
                'error',
                { ignoreVoidReturningFunctions: true },
            ],
            '@typescript-eslint/ban-ts-comment': [
                'error',
                { 'ts-expect-error': true, 'ts-ignore': true, 'ts-nocheck': true },
            ],
            // `interface Services extends GuestsServices {}` in a *.module.ts adds its services.
            '@typescript-eslint/no-empty-object-type': [
                'error',
                { allowInterfaces: 'with-single-extends', allowWithName: '^Services$' },
            ],

            eqeqeq: ['error', 'always'],
            '@typescript-eslint/no-non-null-assertion': 'error',
            'no-eval': 'error',
            'no-restricted-syntax': ['error', ...RESTRICTED_SYNTAX],

            '@typescript-eslint/naming-convention': [
                'error',
                { selector: 'default', format: ['camelCase'] },
                {
                    selector: 'variable',
                    format: ['camelCase', 'PascalCase', 'UPPER_CASE', 'snake_case'],
                    leadingUnderscore: 'allow',
                },
                {
                    selector: 'parameter',
                    format: ['camelCase', 'snake_case'],
                    leadingUnderscore: 'allow',
                },
                // A destructured name belongs to the object it comes from.
                { selector: ['variable', 'parameter'], modifiers: ['destructured'], format: null },
                // Names that need quotes are not ours: headers, routes, aria attributes, columns.
                {
                    selector: [
                        'classProperty',
                        'objectLiteralProperty',
                        'typeProperty',
                        'classMethod',
                        'objectLiteralMethod',
                        'typeMethod',
                        'accessor',
                    ],
                    modifiers: ['requiresQuotes'],
                    format: null,
                },
                {
                    selector: [
                        'classProperty',
                        'objectLiteralProperty',
                        'typeProperty',
                        'classMethod',
                        'objectLiteralMethod',
                        'typeMethod',
                        'accessor',
                    ],
                    format: ['snake_case', 'UPPER_CASE', 'camelCase', 'PascalCase'],
                    leadingUnderscore: 'allow',
                },
                { selector: 'import', format: null },
                { selector: 'typeLike', format: ['PascalCase'] },
            ],
        },
    },
    {
        files: ['apps/*/src/**/*.ts', 'packages/{desktop-shell,ui-framework}/src/**/*.ts'],
        languageOptions: { globals: globals.browser },
    },
    {
        files: ['**/{scripts,tests}/**/*.ts', 'packages/tooling/**/*.ts'],
        languageOptions: { globals: globals.node },
    },
    {
        files: ['apps/*/src/**/*.ts', 'packages/*/src/**/*.ts'],
        ignores: ['**/tests/**'],
        rules: { 'no-restricted-syntax': ['error', ...RESTRICTED_SYNTAX, ANSWER_CAST] },
    },
    {
        // The entry point is no page: it alone may name the browser's `fetch`, to hand it to
        // ApiClient, and no window closes over what it listens to.
        files: ['apps/*/src/**/*.ts'],
        ignores: ['apps/*/src/*.entry.ts', '**/tests/**'],
        rules: {
            'no-restricted-syntax': ['error', ...RESTRICTED_SYNTAX, ANSWER_CAST, ...PAGE_LISTENERS],
            'no-restricted-globals': [
                'error',
                ...REQUEST_GLOBALS.map((name) => ({ name, message: REQUEST_MESSAGE })),
            ],
            'no-restricted-properties': [
                'error',
                // By the object, which a destructuring names too.
                ...GLOBAL_OBJECTS.flatMap((object) =>
                    REQUEST_GLOBALS.map((property) => ({
                        object,
                        property,
                        message: REQUEST_MESSAGE,
                    })),
                ),
                { property: 'sendBeacon', message: REQUEST_MESSAGE },
            ],
        },
    },
    {
        // A test may cast the stand-ins that it makes itself.
        files: ['**/tests/**/*.ts', ...CASTING_FILES],
        rules: { '@typescript-eslint/no-unsafe-type-assertion': 'off' },
    },
    {
        files: ['**/tests/**/*.test.ts'],
        rules: {
            // node:test runs what test() is given; its promise is not for us to wait on.
            '@typescript-eslint/no-floating-promises': [
                'error',
                {
                    allowForKnownSafeCalls: [
                        { from: 'package', name: ['test', 'describe', 'it'], package: 'node:test' },
                    ],
                },
            ],
        },
    },
);
