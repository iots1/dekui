/** Which new files the generator makes, so that nobody starts one by hand. */
import { placementProblem } from '../placement.util.ts';

const APP_FILE = /^apps\/([^/]+)\/(.+)$/;
const MODULES = 'src/modules/';

/**
 * Why the new file `path` may not be written by hand, with the command to run instead; null when it
 * may. `exists` answers for paths of the repository.
 */
export function scaffoldProblem(path: string, exists: (path: string) => boolean): string | null {
    const [, app, file] = APP_FILE.exec(path) ?? [];
    if (app === undefined || file === undefined) return null;
    if (!exists(`apps/${app}/package.json`)) {
        return `There is no application "${app}". Run: pnpm gen app ${app}`;
    }
    if (!file.startsWith(MODULES) || !file.endsWith('.ts')) return null;

    const inModules = file.slice(MODULES.length);
    const [module = ''] = inModules.split('/');
    const misplaced = placementProblem(inModules);
    if (misplaced !== null) return `${path}: ${misplaced}.`;
    if (!exists(`apps/${app}/${MODULES}${module}/${module}.module.ts`)) {
        return [
            `There is no module "${module}". A module is one bounded context, so first decide whether`,
            'the page belongs to a context that already has one. Then run one of:',
            `  pnpm gen page <existing module>/<page> --app ${app} --title "…" --title-th "…"`,
            `  pnpm gen page ${module}/<page> --app ${app} --title "…" --title-th "…"`,
        ].join('\n');
    }
    const [name = '', type] = (inModules.split('/').at(-1) ?? '').split('.');
    if (type === 'component') {
        return `Run: pnpm gen component ${module}/${name} --app ${app}`;
    }
    if (type === 'view') {
        return [
            'Run one of:',
            `  pnpm gen page ${module}/${name} --app ${app} --title "…" --title-th "…"`,
            '    a list page with its own table, service and test',
            `  pnpm gen page ${module}/${name} --app ${app} --blank --title "…" --title-th "…"`,
            '    only a view and a presenter, for a page that shows data the application already has',
        ].join('\n');
    }
    return null;
}
