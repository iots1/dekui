export const FILE_TYPES: readonly string[] = [
    'command',
    'component',
    'config',
    'constants',
    'dto',
    'entry',
    'interface',
    'mapper',
    'model',
    'module',
    'presenter',
    'repository',
    'service',
    // A flow that needs a browser. Not `test`, which the Node runner would take.
    'smoke',
    'store',
    'stories',
    'test',
    'text',
    'type',
    'usecase',
    'util',
    'view',
];

export const FILE_NAME: RegExp = new RegExp(
    `^[a-z0-9]+(-[a-z0-9]+)*\\.(${FILE_TYPES.join('|')})\\.ts$`,
);
