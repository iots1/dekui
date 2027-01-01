import type { Layer } from '../types/layer.type.ts';

export const SHARED_FOLDER = 'shared';

/** The facades over two contexts, beside modules/. */
export const OPERATIONS_FOLDER = 'operations';

export const ANY_LAYER_TYPES: readonly string[] = ['util'];

/** Folders that hold only declarations, with the file type of each. */
export const DECLARATION_FOLDERS: Readonly<Record<string, string>> = {
    constants: 'constants',
    interfaces: 'interface',
    types: 'type',
};

export const LAYER_TYPES: Readonly<Record<Layer, readonly string[]>> = {
    domain: [],
    infrastructure: ['service', 'mapper', 'store'],
    view: ['view', 'component'],
    presenter: ['presenter'],
};

/** Folders of a layer that hold one type of file, which stands nowhere else. */
export const LAYER_FOLDERS: Readonly<Partial<Record<Layer, Readonly<Record<string, string>>>>> = {
    domain: { models: 'model', usecases: 'usecase' },
    infrastructure: { dto: 'dto', repositories: 'repository' },
};

export const TEST_FILE: RegExp = /\.test\.ts$/;

/** The words of a module, beside its layers: any layer may read them. */
export const TEXT_FILE: RegExp = /^[a-z0-9-]+\.text\.ts$/;

/** Where the modules of an application stand, from its folder. */
export const MODULES_FOLDER = 'src/modules';

/** The tests of a workspace, beside its modules. */
export const TESTS_FOLDER = 'tests';

/** The tables of a context in the pretend backend: for its tests, and for the start of the application. */
export const MOCK_FOLDER = 'mock';

/** What stands in a context beside its modules. */
export const BESIDE_MODULES: readonly string[] = [MOCK_FOLDER, TESTS_FOLDER];

export const MODULE_HOME = 'modules/<context>-bc/<module>/';
