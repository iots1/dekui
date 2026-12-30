import assert from 'node:assert/strict';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { after, test } from 'node:test';
import { fileURLToPath } from 'node:url';

import { layerViolations, packageViolations } from '../src/architecture.service.ts';
import { badFileNames, isFileName } from '../src/file-names.util.ts';

const app = await mkdtemp(join(tmpdir(), 'dekui-layers-'));
after(async () => {
    await rm(app, { recursive: true, force: true });
});

async function write(path: string, code: string): Promise<void> {
    await mkdir(dirname(join(app, path)), { recursive: true });
    await writeFile(join(app, path), code);
}

test('a layer that reaches where it may not is named', async () => {
    const base = 'src/modules/x-bc/a';
    await write(`${base}/domain/bad.model.ts`, "import { h } from '@dekui/desktop-shell';\n");
    await write(`${base}/view/bad.view.ts`, "import { rule } from '../domain/a.model.ts';\n");
    await write(`${base}/api/bad.service.ts`, "import { x } from '../view/a.view.ts';\n");
    await write(
        `${base}/presenter/bad.presenter.ts`,
        "import { h } from '@dekui/desktop-shell';\n",
    );
    await write(
        `${base}/presenter/other.presenter.ts`,
        "import { x } from '../../b/api/b.service.ts';\n",
    );
    await write(
        `${base}/view/fine.view.ts`,
        "import { h } from '@dekui/desktop-shell';\nimport type { A } from '../domain/a.model.ts';\n",
    );
    // The same module name in another context is another module.
    await write(
        `${base}/presenter/far.presenter.ts`,
        "import { x } from '../../../y-bc/a/api/a.service.ts';\n",
    );
    const found = layerViolations(app);
    assert.equal(found.length, 6, found.join('\n'));
    assert.ok(!found.some((line) => line.includes('fine.view.ts')));
});

test('a file outside the layers is named', async () => {
    const path = 'src/modules/x-bc/c/components/card.component.ts';
    await write(path, '');
    assert.ok(layerViolations(app).some((line) => line.startsWith(path)));
});

test('shared/ has the layers of a module, and knows no module', async () => {
    const shared = 'src/shared';
    await write(`${shared}/shared.text.ts`, '');
    await write(`${shared}/presenter/keys.util.ts`, "import { t } from '../shared.text.ts';\n");
    await write(
        'src/modules/x-bc/d/presenter/uses.presenter.ts',
        "import { keys } from '../../../../shared/presenter/keys.util.ts';\n",
    );
    const before = layerViolations(app).length;

    await write(
        'src/modules/x-bc/d/view/reaches.view.ts',
        "import { keys } from '../../../../shared/presenter/keys.util.ts';\n",
    );
    await write(
        `${shared}/domain/knows.util.ts`,
        "import { rule } from '../../modules/x-bc/d/domain/d.model.ts';\n",
    );
    await write(`${shared}/loose.util.ts`, '');
    const added = layerViolations(app).slice();
    assert.equal(added.length, before + 3, added.join('\n'));
    assert.match(added.join('\n'), /view\/ may not import from presenter\//);
    assert.match(added.join('\n'), /shared\/ knows no module/);
    assert.match(added.join('\n'), /beside the layers of shared\//);
});

test('no package imports from an application', () => {
    assert.deepEqual(packageViolations(fileURLToPath(new URL('../../../', import.meta.url))), []);
});

test('a file is named for what is in it', async () => {
    assert.ok(isFileName('guest-list.view.ts'));
    assert.ok(isFileName('index.ts'));
    for (const name of ['guest.ts', 'GuestList.view.ts', 'guest.helper.ts']) {
        assert.ok(!isFileName(name), name);
    }
    await write('src/loose.ts', '');
    assert.equal((await badFileNames(app, ['src', 'missing'])).length, 1);
});
