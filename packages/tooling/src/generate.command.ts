// The project's own generator: pnpm gen --help
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';

import { GEN_HELP } from './constants/generate-help.constants.ts';
import { differingNote } from './generate/differing-shared.util.ts';
import { planApp, planComponent, planPage, type Plan } from './generate/generate.service.ts';
import { CliError } from './generate/names.util.ts';
import type { IPlanOptions } from './interfaces/plan-options.interface.ts';
import { isContext } from './placement.util.ts';

const root = fileURLToPath(new URL('../../../', import.meta.url));

function plan(what: string, name: string, options: IPlanOptions): Promise<Plan> {
    const parts = name.split('/');
    const context = parts.length > 1 && isContext(parts[0] ?? '') ? parts.shift() : undefined;
    const [first = '', second, ...rest] = parts;
    if (rest.length > 0) throw new CliError(`Too many parts in "${name}"`);
    if (what === 'app') {
        if (second === undefined && context === undefined) {
            return planApp(root, first, options.title, options['title-th']);
        }
        throw new CliError('Write the name as <name>');
    }
    if (what === 'page') {
        const titleTh = options['title-th'];
        return planPage(root, first, second, { ...options, titleTh, context });
    }
    if (what === 'component') {
        if (second !== undefined && context === undefined) {
            return planComponent(root, first, second, options.app);
        }
        throw new CliError('Write the name as <module>/<name>');
    }
    throw new CliError(`Unknown "${what}": use app, page or component`);
}

async function main(): Promise<void> {
    const { values, positionals } = parseArgs({
        allowPositionals: true,
        options: {
            app: { type: 'string' },
            title: { type: 'string' },
            'title-th': { type: 'string' },
            record: { type: 'string' },
            blank: { type: 'boolean' },
            'dry-run': { type: 'boolean' },
            help: { type: 'boolean', short: 'h' },
        },
    });
    const [what, name, ...rest] = positionals;
    if (values.help === true || what === undefined) {
        console.log(GEN_HELP);
        return;
    }
    if (name === undefined || rest.length > 0)
        throw new CliError('Expected: pnpm gen <what> <name>');

    const { blank: isBlank, ...options } = values;
    const result = await plan(what, name, { ...options, isBlank });
    if (values['dry-run'] !== true) await result.write();
    for (const [path, { action }] of result.files) console.log(`${action.padEnd(6)}  ${path}`);
    const note = differingNote(result.differing);
    if (note !== '') console.log(`\n${note}`);
    if (values['dry-run'] === true) console.log('\nDry run: nothing was written.');
    else if ([...result.files.keys()].some((path) => path.endsWith('/package.json')))
        console.log('\nNext: pnpm install');
}

/** Something the user typed, so the message is enough: no stack trace. */
const isUsage = (error: unknown): error is Error =>
    error instanceof CliError ||
    (error instanceof Error && 'code' in error && String(error.code).startsWith('ERR_PARSE_ARGS'));

try {
    await main();
} catch (error) {
    if (!isUsage(error)) throw error;
    console.error(`${error.message}\n\nSee: pnpm gen --help`);
    process.exitCode = 1;
}
