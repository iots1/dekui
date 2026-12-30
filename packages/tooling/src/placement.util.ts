/**
 * Where a file of a module belongs: modules/<context>-bc/<module>/<layer>/. The type in its name
 * says which layer it is for. Interfaces and type aliases stand in interfaces/ and types/, in a
 * layer or, for what the files beside the layers use, in the module itself.
 */
import type { Layer } from './types/layer.type.ts';

const ANYWHERE = ['util'];
/** Folders that hold only shapes, with the file type of each. */
const SHAPES: Record<string, string> = { interfaces: 'interface', types: 'type' };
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

export const isShapeFolder = (name: string): boolean => Object.hasOwn(SHAPES, name);

/** Where the modules of an application stand, from its folder. */
export const MODULES = 'src/modules';

const HOME = 'modules/<context>-bc/<module>/';

function shapeProblem(folder: string, rest: string[]): string | null {
    const type = SHAPES[folder];
    const [name, ...deeper] = rest;
    return deeper.length === 0 && name?.endsWith(`.${type}.ts`) === true
        ? null
        : `only *.${type}.ts stands in ${folder}/`;
}

/** view/ holds the pages of a module, view/components/ the parts they are made of. */
function partProblem(type: string, isAmongParts: boolean): string | null {
    if (type === 'component' && !isAmongParts) {
        return '*.component.ts is a part of a page: it goes in view/components/';
    }
    if (type === 'view' && isAmongParts) return 'a page stands in view/, not in view/components/';
    return null;
}

/** `path` starts at `src/shared/`: what modules share, in the same layers. */
export function sharedPlacementProblem(path: string): string | null {
    const [folder = '', ...rest] = path.split('/');
    if (isShapeFolder(folder)) return shapeProblem(folder, rest);
    if (rest.length > 0) return layerProblem(folder, rest);
    return TEXT_FILE.test(folder) ? null : 'only *.text.ts stands beside the layers of shared/';
}

/** A file below a layer, in a module or in shared/. */
function layerProblem(folder: string, rest: string[]): string | null {
    if (!isLayer(folder))
        return `${folder}/ is not a layer: use domain/, api/, view/ or presenter/`;
    const [first = '', ...below] = rest;
    if (isShapeFolder(first)) return shapeProblem(first, below);
    const type = rest.at(-1)?.split('.').at(-2) ?? '';
    const shapes = Object.entries(SHAPES).find(([, kind]) => kind === type)?.[0];
    if (shapes !== undefined) return `*.${type}.ts belongs in ${shapes}/`;
    const misfiled = folder === 'view' ? partProblem(type, rest[0] === 'components') : null;
    if (misfiled !== null) return misfiled;
    if (ANYWHERE.includes(type) || LAYER_TYPES[folder].includes(type)) return null;
    const home = Object.entries(LAYER_TYPES).find(([, types]) => types.includes(type));
    return home === undefined
        ? `*.${type}.ts is not a file of a module's layer`
        : `*.${type}.ts belongs in ${home[0]}/, not in ${folder}/`;
}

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
    return isShapeFolder(folder) ? shapeProblem(folder, rest) : layerProblem(folder, rest);
}
