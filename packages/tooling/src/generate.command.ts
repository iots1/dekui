// The project's own generator: pnpm gen --help
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';

import { planApp, planComponent, planPage, type Plan } from './generate/generate.service.ts';
import { CliError } from './generate/names.util.ts';
import { isContext } from './placement.util.ts';

const HELP = `Usage: pnpm gen <what> <name> [options]

  app <name>                 A new, empty application in apps/<name>
  page <module>[/<page>]     A working list page with a dialog that adds and edits, its service,
                             sample data and test, wired into the application
                             (<page> is named after the module unless given).
                             A new module says its bounded context: <context>-bc/<module>[/<page>]
  component <module>/<name>  A part of a module's screen, in view/components/

Options
  --app <name>     The application, when there is more than one
  --title <text>   Title on screen (default: from the name)
  --title-th <text> The same title in Thai (default: the English one)
  --record <name>  One row of the page, when it is not the singular of its name
  --blank          A page without a table of its own: only its view and presenter
  --dry-run        Show what would be written without writing it
  --help           Show this help

Examples
  pnpm gen app front-desk
  pnpm gen page housekeeping-bc/housekeepers --title "Housekeepers" --title-th "แม่บ้าน"
  pnpm gen page housekeepers/staff --record staff-member
  pnpm gen page rooms/floor-plan --blank`;

const root = fileURLToPath(new URL('../../../', import.meta.url));

interface PlanOptions {
    app?: string | undefined;
    title?: string | undefined;
    record?: string | undefined;
    'title-th'?: string | undefined;
    blank?: boolean | undefined;
}

function plan(what: string, name: string, options: PlanOptions): Promise<Plan> {
    const parts = name.split('/');
    const context = parts.length > 1 && isContext(parts[0] ?? '') ? parts.shift() : undefined;
    const [first = '', second, ...rest] = parts;
    if (rest.length > 0) throw new CliError(`Too many parts in "${name}"`);
    if (what === 'app') {
        if (second === undefined && context === undefined) {
            return planApp(root, first, options.title);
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
        console.log(HELP);
        return;
    }
    if (name === undefined || rest.length > 0)
        throw new CliError('Expected: pnpm gen <what> <name>');

    const result = await plan(what, name, values);
    if (values['dry-run'] !== true) await result.write();
    for (const [path, { action }] of result.files) console.log(`${action.padEnd(6)}  ${path}`);
    if (values['dry-run'] === true) console.log('\nDry run: nothing was written.');
    else if (what === 'app') console.log('\nNext: pnpm install');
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
