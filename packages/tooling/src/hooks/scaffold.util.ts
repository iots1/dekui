/** Which new files the generator makes, so that nobody starts one by hand. */
import { BESIDE_MODULES, MODULES_FOLDER } from '../constants/placement.constants.ts';
import { placementProblem } from '../placement.util.ts';
import { APP_FILE_PATH } from './constants/scaffold.constants.ts';

/**
 * Why the new file `path` may not be written by hand, with the command to run instead; null when it
 * may. `exists` answers for paths of the repository.
 */
export function scaffoldProblem(path: string, exists: (path: string) => boolean): string | null {
    const [, app, file] = APP_FILE_PATH.exec(path) ?? [];
    if (app === undefined || file === undefined) return null;
    if (!exists(`apps/${app}/package.json`)) {
        return `There is no application "${app}". Run: pnpm gen app ${app}`;
    }
    if (!file.startsWith(`${MODULES_FOLDER}/`) || !file.endsWith('.ts')) return null;

    const inModules = file.slice(MODULES_FOLDER.length + 1);
    const [context = '', module = ''] = inModules.split('/');
    const misplaced = placementProblem(inModules);
    if (misplaced !== null) return `${path}: ${misplaced}.`;
    if (BESIDE_MODULES.includes(module)) return null;
    if (!exists(`apps/${app}/${MODULES_FOLDER}/${context}/${module}/${module}.module.ts`)) {
        return [
            `There is no module "${module}" in ${context}. First decide which bounded context owns the`,
            'data, and whether a module of it already takes the page. Then run one of:',
            `  pnpm gen page <existing module>/<page> --app ${app} --title "…" --title-th "…"`,
            `  pnpm gen page ${context}/${module}/<page> --app ${app} --title "…" --title-th "…"`,
        ].join('\n');
    }
    const [name = '', type] = (inModules.split('/').at(-1) ?? '').split('.');
    if (type === 'component') {
        return `Run: pnpm gen component ${module}/${name} --app ${app}`;
    }
    if (type === 'view') {
        // The first page of a module is view/index.view.ts, and is named for the module.
        const page = name === 'index' ? module : name;
        return [
            'Run one of:',
            `  pnpm gen page ${module}/${page} --app ${app} --title "…" --title-th "…"`,
            '    a list page with its own table, repository and test',
            `  pnpm gen page ${module}/${page} --app ${app} --blank --title "…" --title-th "…"`,
            '    only a view and a presenter, for a page that shows data the application already has',
        ].join('\n');
    }
    return null;
}
