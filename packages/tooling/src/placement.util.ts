/**
 * Where a file of a module belongs: modules/<context>-bc/<module>/<layer>/. The type in its name
 * says which layer it is for.
 */
export type Layer = 'api' | 'domain' | 'view' | 'presenter';

const ANYWHERE = ['type', 'util'];
const LAYER_TYPES: Record<Layer, readonly string[]> = {
    domain: ['model', 'usecase'],
    api: ['service', 'mapper', 'store'],
    view: ['view', 'component'],
    presenter: ['presenter'],
};
/** The words of a module, beside its layers: any layer may read them. */
export const TEXT_FILE: RegExp = /^[a-z0-9-]+\.text\.ts$/;

export const isContext = (name: string): boolean => name.endsWith('-bc');

export const isLayer = (name: string | undefined): name is Layer =>
    name !== undefined && Object.hasOwn(LAYER_TYPES, name);

const HOME = 'modules/<context>-bc/<module>/';

/** `path` starts at `src/modules/`. Null when the file is where it belongs. */
export function placementProblem(path: string): string | null {
    const [context = '', module, folder, ...rest] = path.split('/');
    if (module === undefined) return `a file belongs to a module: ${HOME}<layer>/`;
    if (!isContext(context)) return `${context}/ is not a bounded context: use ${HOME}`;
    if (folder === undefined) return `a file belongs to a module: ${HOME}<layer>/`;
    if (rest.length === 0) {
        if (folder === `${module}.module.ts` || TEXT_FILE.test(folder)) return null;
        return `only ${module}.module.ts and *.text.ts stand beside the layers`;
    }
    if (!isLayer(folder))
        return `${folder}/ is not a layer: use domain/, api/, view/ or presenter/`;
    const type = rest.at(-1)?.split('.').at(-2) ?? '';
    if (ANYWHERE.includes(type) || LAYER_TYPES[folder].includes(type)) return null;
    const home = Object.entries(LAYER_TYPES).find(([, types]) => types.includes(type));
    return home === undefined
        ? `*.${type}.ts is not a file of a module's layer`
        : `*.${type}.ts belongs in ${home[0]}/, not in ${folder}/`;
}
