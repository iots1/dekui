// Claude Code `PreToolUse` hook for Write and Edit: a new page, component, module or application
// starts from `pnpm gen`, so it has the four layers and is wired in. Exit 2 stops the write and tells
// Claude the command. A file that exists, as every generated one does, is free to change.
import { existsSync } from 'node:fs';
import { join } from 'node:path';

import { locate, readHookInput } from './process.service.ts';
import { scaffoldProblem } from './scaffold.util.ts';

async function guard(): Promise<number> {
    const { file_path } = await readHookInput();
    if (file_path === null || existsSync(file_path)) return 0;
    const located = locate(file_path);
    if (located === null) return 0;
    const { root, path } = located;
    const problem = scaffoldProblem(path, (other) => existsSync(join(root, other)));
    if (problem === null) return 0;
    console.error(
        [
            'scaffold-guard: generate it first, then change what was generated.',
            problem,
            'Do not create the file another way. If the generator says a file already exists, move that',
            'draft aside, generate, and put its code into the generated file.',
        ].join('\n'),
    );
    return 2;
}

process.exitCode = await guard();
