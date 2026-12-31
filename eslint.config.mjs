import { fileURLToPath } from 'node:url';
import eslint from '@eslint/js';
import eslintConfigPrettier from 'eslint-config-prettier';
import globals from 'globals';
import tseslint from 'typescript-eslint';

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
            'no-restricted-syntax': [
                'error',
                {
                    selector: "MemberExpression[property.name=/^(inner|outer)HTML$|^insertAdjacentHTML$/]",
                    message: 'Markup is never parsed from text: build elements with h().',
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
            ],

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
