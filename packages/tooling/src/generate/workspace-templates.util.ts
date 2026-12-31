/**
 * The files that make a part of an application a workspace: Turborepo then checks and tests it on its
 * own, and again only when it, or a part it names in its package.json, has changed.
 */
import { posix } from 'node:path';

import { MODULES_FOLDER } from '../constants/placement.constants.ts';
import { isContext } from '../placement.util.ts';
import type { IWorkspaceOptions } from './interfaces/workspace-options.interface.ts';

const json = (value: unknown): string => `${JSON.stringify(value, null, 4)}\n`;

export const workspaceName = (app: string, name: string): string => `@${app}/${name}`;

/** apps/<app>/ stands two folders below the root of the repository. */
const toRoot = (folder: string): string => '../'.repeat(folder.split('/').length + 2);

const links = (app: string, names: string[]): Record<string, string> =>
    Object.fromEntries(names.map((name) => [workspaceName(app, name), 'workspace:*']));

export function workspaceFiles(options: IWorkspaceOptions): Record<string, string> {
    const { app, name, folder, uses, testUses } = options;
    const root = toRoot(folder);
    return {
        'package.json': json({
            name: workspaceName(app, name),
            version: '0.1.0',
            private: true,
            type: 'module',
            scripts: {
                test: 'node --test "tests/**/*.test.ts"',
                check: `node ${root}packages/tooling/src/check.command.ts`,
                typecheck: 'tsc',
                lint: 'eslint "**/*.ts" --fix --max-warnings 0',
                format: 'prettier --write "**/*.ts"',
            },
            dependencies: { '@dekui/desktop-shell': 'workspace:*', ...links(app, uses) },
            devDependencies: {
                '@dekui/tooling': 'workspace:*',
                ...links(app, testUses),
                '@types/node': 'catalog:',
                typescript: 'catalog:',
            },
        }),
        'tsconfig.json': json({
            extends: `${root}tsconfig.base.json`,
            // The manifest of a context says what it adds to `ctx.services`.
            include: [
                '.',
                ...uses
                    .filter(isContext)
                    .map(
                        (used) =>
                            `${posix.relative(folder, `${MODULES_FOLDER}/${used}`)}/*/*.module.ts`,
                    ),
            ],
            exclude: ['tests'],
        }),
    };
}

/** Beside the first test of a workspace: tests run in Node, the code does not. */
export const testsConfig: string = json({
    extends: '../tsconfig.json',
    compilerOptions: { types: ['node'] },
    include: ['.'],
    exclude: [],
});

export function withTests(packageJson: string): string {
    return packageJson.replace('"typecheck": "tsc"', '"typecheck": "tsc && tsc -p tests"');
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
    typeof value === 'object' && value !== null;

/** Names another part of the application in a package.json, in the order of the alphabet. */
export function withDependency(packageJson: string, dependency: string): string {
    const parsed: unknown = JSON.parse(packageJson);
    const fields = isRecord(parsed) ? parsed : {};
    const known = isRecord(fields['dependencies']) ? fields['dependencies'] : {};
    const dependencies = Object.entries({ ...known, [dependency]: 'workspace:*' });
    return json({
        ...fields,
        dependencies: Object.fromEntries(dependencies.sort(([a], [b]) => a.localeCompare(b))),
    });
}
