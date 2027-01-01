/**
 * Where a file of a module belongs: modules/<context>-bc/<module>/<layer>/. The type in its name
 * says which layer it is for. Interfaces, type aliases and constants stand in interfaces/, types/
 * and constants/, in a layer or, for what the files beside the layers use, in the module itself.
 */
import {
    ANY_LAYER_TYPES,
    BESIDE_MODULES,
    DECLARATION_FOLDERS,
    LAYER_FOLDERS,
    LAYER_TYPES,
    MODULE_HOME,
    TESTS_FOLDER,
    TEXT_FILE,
} from './constants/placement.constants.ts';
import type { Layer } from './types/layer.type.ts';

export const isContext = (name: string): boolean => name.endsWith('-bc');

export const isLayer = (name: string | undefined): name is Layer =>
    name !== undefined && Object.hasOwn(LAYER_TYPES, name);

export const isDeclarationFolder = (name: string): boolean =>
    Object.hasOwn(DECLARATION_FOLDERS, name);

function declarationFolderProblem(folder: string, rest: string[]): string | null {
    return oneTypeProblem(folder, DECLARATION_FOLDERS[folder] ?? '', rest);
}

function oneTypeProblem(folder: string, type: string, rest: string[]): string | null {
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

/** `path` starts at `src/shared/`: what modules share, in the same layers but infrastructure/. */
export function sharedPlacementProblem(path: string): string | null {
    const [folder = '', ...rest] = path.split('/');
    if (isDeclarationFolder(folder)) return declarationFolderProblem(folder, rest);
    if (folder === 'infrastructure') {
        return 'shared/ has no infrastructure/: the context that owns the data asks for it';
    }
    if (rest.length > 0) return layerProblem(folder, rest);
    return TEXT_FILE.test(folder) ? null : 'only *.text.ts stands beside the layers of shared/';
}

/** A file below a layer, in a module or in shared/. */
function layerProblem(folder: string, rest: string[]): string | null {
    if (!isLayer(folder))
        return `${folder}/ is not a layer: use domain/, infrastructure/, view/ or presenter/`;
    const [first = '', ...below] = rest;
    if (isDeclarationFolder(first)) return declarationFolderProblem(first, below);
    const type = rest.at(-1)?.split('.').at(-2) ?? '';
    const folderOfType = Object.entries(DECLARATION_FOLDERS).find(([, kind]) => kind === type)?.[0];
    if (folderOfType !== undefined) return `*.${type}.ts belongs in ${folderOfType}/`;
    const ownType = LAYER_FOLDERS[folder]?.[first];
    if (ownType !== undefined && below.length > 0) return oneTypeProblem(first, ownType, below);
    const homes = Object.entries(LAYER_FOLDERS).flatMap(([layer, folders]) =>
        Object.entries(folders).map(([name, kind]) => ({ kind, place: `${layer}/${name}/` })),
    );
    const place = homes.find(({ kind }) => kind === type)?.place;
    if (place !== undefined) return `*.${type}.ts belongs in ${place}`;
    const misfiled = folder === 'view' ? partProblem(type, rest[0] === 'components') : null;
    if (misfiled !== null) return misfiled;
    if (ANY_LAYER_TYPES.includes(type) || LAYER_TYPES[folder].includes(type)) return null;
    const home = Object.entries(LAYER_TYPES).find(([, types]) => types.includes(type));
    return home === undefined
        ? `*.${type}.ts is not a file of a module's layer`
        : `*.${type}.ts belongs in ${home[0]}/, not in ${folder}/`;
}

/** `path` starts at `src/modules/`. Null when the file is where it belongs. */
export function placementProblem(path: string): string | null {
    const [context = '', module, folder, ...rest] = path.split('/');
    if (module === undefined) return `a file belongs to a module: ${MODULE_HOME}<layer>/`;
    if (!isContext(context)) return `${context}/ is not a bounded context: use ${MODULE_HOME}`;
    if (BESIDE_MODULES.includes(module)) return null;
    if (folder === undefined) return `a file belongs to a module: ${MODULE_HOME}<layer>/`;
    return moduleFileProblem(module, folder, rest);
}

/** `path` starts at `src/operations/`: a facade has the layers and the manifest of a module. */
export function operationsPlacementProblem(path: string): string | null {
    const [name = '', folder, ...rest] = path.split('/');
    if (name === TESTS_FOLDER) return null;
    return folder === undefined
        ? 'a file belongs to a facade: operations/<name>/<layer>/'
        : moduleFileProblem(name, folder, rest);
}

function moduleFileProblem(module: string, folder: string, rest: string[]): string | null {
    if (rest.length === 0) {
        if (folder === `${module}.module.ts` || TEXT_FILE.test(folder)) return null;
        return `only ${module}.module.ts and *.text.ts stand beside the layers`;
    }
    return isDeclarationFolder(folder)
        ? declarationFolderProblem(folder, rest)
        : layerProblem(folder, rest);
}
