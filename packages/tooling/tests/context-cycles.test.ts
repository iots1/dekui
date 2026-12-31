import assert from 'node:assert/strict';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { after, test } from 'node:test';

import { layerViolations } from '../src/architecture.service.ts';
import { contextCycles } from '../src/context-cycles.util.ts';

const folders: string[] = [];
after(async () => {
    await Promise.all(folders.map((folder) => rm(folder, { recursive: true, force: true })));
});

/** An application with these files, by path from src/modules/. */
async function appWith(files: Record<string, string>): Promise<string> {
    const app = await mkdtemp(join(tmpdir(), 'dekui-cycles-'));
    folders.push(app);
    for (const [path, code] of Object.entries(files)) {
        const file = join(app, 'src/modules', path);
        await mkdir(dirname(file), { recursive: true });
        await writeFile(file, code);
    }
    return app;
}

const importing = (path: string): string => `import type { X } from '${path}';\n`;

test('arrows in one direction are fine', async () => {
    const app = await appWith({
        'a-bc/one/domain/one.model.ts': importing('../../../b-bc/two/domain/two.model.ts'),
        'b-bc/two/domain/two.model.ts': importing('../../../c-bc/three/domain/three.model.ts'),
        'a-bc/one/domain/far.model.ts': importing('../../../c-bc/three/domain/three.model.ts'),
        'c-bc/three/domain/three.model.ts': '',
    });
    assert.deepEqual(contextCycles(app), []);
});

test('two contexts that need each other are named, though no file does', async () => {
    const app = await appWith({
        'a-bc/one/domain/one.model.ts': importing('../../../b-bc/two/domain/two.model.ts'),
        'b-bc/two/domain/two.model.ts': '',
        // A manifest stands beside the layers, and counts too.
        'b-bc/two/two.module.ts': importing('../../a-bc/one/domain/other.model.ts'),
        'a-bc/one/domain/other.model.ts': '',
    });
    const found = contextCycles(app);
    assert.equal(found.length, 2, found.join('\n'));
    assert.match(found.join('\n'), /one\.model\.ts .*a-bc → b-bc → a-bc/);
    assert.match(found.join('\n'), /two\.module\.ts .*b-bc → a-bc → b-bc/);
    assert.ok(layerViolations(app).some((line) => line.includes('a-bc → b-bc → a-bc')));
});

test('a circle of three contexts, and one of two modules in a context', async () => {
    const three = await appWith({
        'a-bc/one/domain/one.model.ts': importing('../../../b-bc/two/domain/two.model.ts'),
        'b-bc/two/domain/two.model.ts': importing('../../../c-bc/three/domain/three.model.ts'),
        'c-bc/three/domain/three.model.ts': importing('../../../a-bc/one/domain/end.model.ts'),
    });
    assert.match(contextCycles(three).join('\n'), /a-bc → b-bc → c-bc → a-bc/);

    const within = await appWith({
        'a-bc/one/domain/one.model.ts': importing('../../two/domain/two.model.ts'),
        'a-bc/two/domain/other.model.ts': importing('../../one/domain/other.model.ts'),
    });
    assert.match(contextCycles(within).join('\n'), /a-bc\/one → a-bc\/two → a-bc\/one/);
});
