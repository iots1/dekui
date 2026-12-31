// Fails when the contexts of an application need each other. `madge` looks for the same between files.
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { styleText } from 'node:util';

import { contextCycles } from './context-cycles.util.ts';
import { APPS_FOLDER } from './generate/constants/app-layout.constants.ts';
import { appsIn } from './generate/generate.service.ts';

const root = fileURLToPath(new URL('../../../', import.meta.url));
const apps = await appsIn(root);
const found = apps.flatMap((app) => contextCycles(join(root, APPS_FOLDER, app)));
if (found.length > 0) {
    console.error(`${styleText(['red', 'bold'], '✖ contexts in a circle')}\n${found.join('\n')}`);
    process.exitCode = 1;
} else {
    console.log(styleText('green', `✔ no contexts in a circle: ${apps.join(', ')}`));
}
