/**
 * Where a file of a module belongs: modules/<context>-bc/<module>/<layer>/. The type in its name
 * says which layer it is for. Interfaces, type aliases and constants stand in interfaces/, types/
 * and constants/, in a layer or, for what the files beside the layers use, in the module itself.
 */
import type { Layer } from './types/layer.type.ts';

const ANYWHERE = ['util'];
/** Folders that hold only declarations, with the file type of each. */
const DECLARATIONS: Record<string, string> = {
    constants: 'constants',
    interfaces: 'interface',
    types: 'type',
};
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

export const isDeclarationFolder = (name: string): boolean => Object.hasOwn(DECLARATIONS, name);

/** Where the modules of an application stand, from its folder. */
export const MODULES = 'src/modules';

const HOME = 'modules/<context>-bc/<module>/';

function declarationFolderProblem(folder: string, rest: string[]): string | null {
    const type = DECLARATIONS[folder];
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
    if (isDeclarationFolder(folder)) return declarationFolderProblem(folder, rest);
    if (rest.length > 0) return layerProblem(folder, rest);
    return TEXT_FILE.test(folder) ? null : 'only *.text.ts stands beside the layers of shared/';
}

/** A file below a layer, in a module or in shared/. */
function layerProblem(folder: string, rest: string[]): string | null {
    if (!isLayer(folder))
        return `${folder}/ is not a layer: use domain/, api/, view/ or presenter/`;
    const [first = '', ...below] = rest;
    if (isDeclarationFolder(first)) return declarationFolderProblem(first, below);
    const type = rest.at(-1)?.split('.').at(-2) ?? '';
    const folderOfType = Object.entries(DECLARATIONS).find(([, kind]) => kind === type)?.[0];
    if (folderOfType !== undefined) return `*.${type}.ts belongs in ${folderOfType}/`;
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
    return isDeclarationFolder(folder)
        ? declarationFolderProblem(folder, rest)
        : layerProblem(folder, rest);
}
