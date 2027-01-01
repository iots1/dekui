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
    await write(
        `${base}/domain/usecases/bad.usecase.ts`,
        "import { h } from '@dekui/desktop-shell';\n",
    );
    await write(`${base}/view/bad.view.ts`, "import { rule } from '../domain/a.model.ts';\n");
    await write(
        `${base}/infrastructure/bad.service.ts`,
        "import { x } from '../view/a.view.ts';\n",
    );
    await write(
        `${base}/presenter/bad.presenter.ts`,
        "import { h } from '@dekui/desktop-shell';\n",
    );
    await write(
        `${base}/presenter/other.presenter.ts`,
        "import { x } from '../../b/infrastructure/b.service.ts';\n",
    );
    await write(
        `${base}/view/fine.view.ts`,
        "import { h } from '@dekui/desktop-shell';\nimport type { A } from '../domain/a.model.ts';\n",
    );
    // The same module name in another context is another module.
    await write(
        `${base}/presenter/far.presenter.ts`,
        "import { x } from '../../../y-bc/a/infrastructure/a.service.ts';\n",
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

test('an interface or a type alias stands in a file of its own, named for it', async () => {
    const module = 'src/modules/x-bc/shapes';
    const before = layerViolations(app).length;
    await write(`${module}/domain/interfaces/room.interface.ts`, 'export interface IRoom {}\n');
    await write(`${module}/domain/types/room-code.type.ts`, "export type RoomCode = 'A';\n");
    await write(
        `${module}/interfaces/shapes-services.interface.ts`,
        'export interface IShapesServices {}\n',
    );
    await write(
        `${module}/view/reads.view.ts`,
        "import type { IShapesServices } from '../interfaces/shapes-services.interface.ts';\n",
    );
    await write(
        `${module}/shapes.module.ts`,
        "declare module '@dekui/desktop-shell' {\n    interface Services {}\n}\n",
    );
    assert.equal(layerViolations(app).length, before, layerViolations(app).join('\n'));

    await write(
        `${module}/domain/usecases/room.usecase.ts`,
        'export interface Room {}\ntype Code = string;\n',
    );
    await write(`${module}/domain/interfaces/two.interface.ts`, 'export interface Two {}\n');
    await write(`${module}/domain/stray.interface.ts`, 'export interface IStray {}\n');
    await write(`${module}/domain/types/rule.util.ts`, '');
    const problems = layerViolations(app).join('\n');
    assert.match(problems, /room\.usecase\.ts declares Room: .*in interfaces\//);
    assert.match(problems, /room\.usecase\.ts declares Code: .*in types\//);
    assert.match(problems, /two\.interface\.ts holds one interface, named ITwo/);
    assert.match(problems, /stray\.interface\.ts: \*\.interface\.ts belongs in interfaces\//);
    assert.match(problems, /rule\.util\.ts: only \*\.type\.ts stands in types\//);
    assert.equal(layerViolations(app).length, before + 5, problems);
});

test('models/ holds a record and its guard, dto/ a shape alone, and each stands nowhere else', async () => {
    const module = 'src/modules/x-bc/records';
    const before = layerViolations(app).length;
    await write(
        `${module}/domain/models/guest.model.ts`,
        'export interface IGuest {}\nexport const isGuest = (value: unknown): value is IGuest => true;\n',
    );
    await write(
        `${module}/infrastructure/dto/guest-write.dto.ts`,
        "import type { IGuest } from '../../domain/models/guest.model.ts';\n\nexport interface IGuestWriteDTO extends Omit<IGuest, 'id'> {}\n",
    );
    // One that no model stands behind, and one that is a union.
    await write(
        `${module}/infrastructure/dto/desk-today.dto.ts`,
        'export interface IDeskTodayDTO {}\n',
    );
    await write(
        `${module}/infrastructure/dto/answer.dto.ts`,
        "export type AnswerDTO = { code: 'A' } | { code: 'B' };\n",
    );
    await write(`${module}/infrastructure/repositories/guest.repository.ts`, '');
    await write(`${module}/infrastructure/guest.mapper.ts`, '');
    assert.equal(layerViolations(app).length, before, layerViolations(app).join('\n'));

    await write(
        `${module}/domain/models/rule.model.ts`,
        'export interface IRule {}\nexport const holds = (): boolean => true;\n',
    );
    await write(`${module}/domain/models/named.model.ts`, 'export interface IOther {}\n');
    await write(`${module}/domain/loose.model.ts`, '');
    await write(`${module}/domain/rootless.usecase.ts`, '');
    await write(
        `${module}/infrastructure/dto/checked.dto.ts`,
        'export interface ICheckedDTO {}\nexport const isChecked = true;\n',
    );
    await write(`${module}/infrastructure/dto/plain.dto.ts`, 'export interface IPlain {}\n');
    await write(`${module}/infrastructure/stray.repository.ts`, '');
    await write(`${module}/infrastructure/repositories/odd.util.ts`, '');
    await write(
        `${module}/view/sent.view.ts`,
        "import type { IPlain } from '../infrastructure/dto/plain.dto.ts';\n",
    );
    const problems = layerViolations(app).join('\n');
    for (const expected of [
        /rule\.model\.ts holds its record and the guard of it: .*usecase/,
        /named\.model\.ts holds one record, named INamed/,
        /loose\.model\.ts: \*\.model\.ts belongs in domain\/models\//,
        /rootless\.usecase\.ts: \*\.usecase\.ts belongs in domain\/usecases\//,
        /checked\.dto\.ts holds a shape alone: .*mapper/,
        /plain\.dto\.ts holds one record, named IPlainDTO/,
        /stray\.repository\.ts: \*\.repository\.ts belongs in infrastructure\/repositories\//,
        /odd\.util\.ts: only \*\.repository\.ts stands in repositories\//,
        /sent\.view\.ts imports .*view\/ may not import from infrastructure\//,
    ]) {
        assert.match(problems, expected);
    }
    assert.equal(layerViolations(app).length, before + 9, problems);
});

test('constants/ stands in a layer, or beside the layers for all of them', async () => {
    const module = 'src/modules/x-bc/limits';
    const before = layerViolations(app).length;
    await write(
        `${module}/domain/constants/notice.constants.ts`,
        'export const NOTICE_DAYS = 30;\n',
    );
    await write(
        `${module}/constants/weekdays.constants.ts`,
        'export const WEEKDAYS = [0, 1] as const;\n',
    );
    await write(
        `${module}/view/days.view.ts`,
        "import { WEEKDAYS } from '../constants/weekdays.constants.ts';\n",
    );
    assert.equal(layerViolations(app).length, before, layerViolations(app).join('\n'));

    await write(
        `${module}/view/notice.view.ts`,
        "import { NOTICE_DAYS } from '../domain/constants/notice.constants.ts';\n",
    );
    await write(`${module}/domain/loose.constants.ts`, '');
    await write(
        'src/modules/x-bc/d/presenter/peeks.presenter.ts',
        "import { WEEKDAYS } from '../../limits/constants/weekdays.constants.ts';\n",
    );
    const problems = layerViolations(app).join('\n');
    assert.match(problems, /notice\.view\.ts imports .*a view takes only types from domain/);
    assert.match(problems, /loose\.constants\.ts: \*\.constants\.ts belongs in constants\//);
    assert.match(problems, /peeks\.presenter\.ts imports .*through its domain/);
    assert.equal(layerViolations(app).length, before + 3, problems);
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
    assert.equal(badFileNames(app, ['src', 'missing']).length, 1);
});

test('operations/ may use both sides, and no context knows it', async () => {
    const facade = 'src/operations/a-with-b';
    const before = layerViolations(app).length;
    await write('src/modules/p-bc/a/interfaces/b-of-a.interface.ts', 'export interface IBOfA {}\n');
    await write(
        `${facade}/infrastructure/a-with-b-operations.service.ts`,
        [
            "import type { AService } from '../../../modules/p-bc/a/infrastructure/a.service.ts';",
            "import type { IBOfA } from '../../../modules/p-bc/a/interfaces/b-of-a.interface.ts';",
            "import { rule } from '../../../modules/q-bc/b/domain/b.model.ts';",
        ].join('\n'),
    );
    assert.equal(layerViolations(app).length, before, layerViolations(app).join('\n'));

    await write(
        `${facade}/infrastructure/builds.service.ts`,
        "import { AService } from '../../../modules/p-bc/a/infrastructure/a.service.ts';\n",
    );
    await write(
        `${facade}/domain/usecases/reaches.usecase.ts`,
        "import type { AService } from '../../../../modules/p-bc/a/infrastructure/a.service.ts';\n",
    );
    await write(`${facade}/loose.util.ts`, '');
    await write(
        'src/modules/p-bc/a/presenter/knows.presenter.ts',
        "import type { X } from '../../../../operations/a-with-b/domain/x.model.ts';\n",
    );
    const problems = layerViolations(app).join('\n');
    assert.match(problems, /builds\.service\.ts imports .*only types/);
    assert.match(problems, /reaches\.usecase\.ts imports .*through its domain/);
    assert.match(problems, /loose\.util\.ts: only a-with-b\.module\.ts/);
    assert.match(problems, /knows\.presenter\.ts imports .*no context knows operations/);
    assert.equal(layerViolations(app).length, before + 4, problems);
});

test('domain/ reads no words, except for a table of labels', async () => {
    const module = 'src/modules/x-bc/words';
    const before = layerViolations(app).length;
    await write(`${module}/words.text.ts`, '');
    await write(
        `${module}/domain/constants/state-labels.constants.ts`,
        "import { t } from '../../words.text.ts';\n",
    );
    await write(`${module}/presenter/says.presenter.ts`, "import { t } from '../words.text.ts';\n");
    await write(
        'src/shared/domain/constants/day-labels.constants.ts',
        "import { t } from '../../shared.text.ts';\n",
    );
    assert.equal(layerViolations(app).length, before, layerViolations(app).join('\n'));

    await write(
        `${module}/domain/usecases/says.usecase.ts`,
        "import { t } from '../../words.text.ts';\n",
    );
    await write('src/shared/domain/says.util.ts', "import { t } from '../shared.text.ts';\n");
    const problems = layerViolations(app).join('\n');
    assert.match(
        problems,
        /words\/domain\/usecases\/says\.usecase\.ts imports .*domain\/ returns no words/,
    );
    assert.match(problems, /shared\/domain\/says\.util\.ts imports .*domain\/ returns no words/);
    assert.equal(layerViolations(app).length, before + 2, problems);
});

test('the manifest of a facade is given the services, and builds only its own', async () => {
    const facade = 'src/operations/c-with-d';
    const before = layerViolations(app).length;
    await write(
        `${facade}/c-with-d.module.ts`,
        [
            "import type { CService } from '../../modules/p-bc/c/infrastructure/c.service.ts';",
            "import { type DService } from '../../modules/q-bc/d/infrastructure/d.service.ts';",
            "import { CWithDOperationsService } from './infrastructure/c-with-d-operations.service.ts';",
        ].join('\n'),
    );
    await write(
        'src/modules/p-bc/c/c.module.ts',
        "import { CService } from './infrastructure/c.service.ts';\n",
    );
    assert.equal(layerViolations(app).length, before, layerViolations(app).join('\n'));

    await write(
        `${facade}/c-with-d.module.ts`,
        [
            "import { CService } from '../../modules/p-bc/c/infrastructure/c.service.ts';",
            "const load = () => import('../../modules/q-bc/d/infrastructure/d.service.ts');",
            "import { OtherOperationsService } from '../a-with-b/infrastructure/a-with-b-operations.service.ts';",
        ].join('\n'),
    );
    const problems = layerViolations(app).join('\n');
    assert.match(problems, /c-with-d\.module\.ts imports .*c\.service\.ts.*deps\.services/);
    assert.match(problems, /c-with-d\.module\.ts imports .*d\.service\.ts.*deps\.services/);
    assert.match(problems, /c-with-d\.module\.ts imports .*a-with-b-operations.*deps\.services/);
    assert.equal(layerViolations(app).length, before + 3, problems);
});

test('all of a file is a value taken, whichever way it is written, unless only its types', async () => {
    const module = 'src/modules/x-bc/whole';
    const before = layerViolations(app).length;
    await write(
        `${module}/view/types.view.ts`,
        [
            "import type * as rules from '../domain/a.model.ts';",
            "export type * from '../domain/b.model.ts';",
            "export type * as shapes from '../domain/c.model.ts';",
            "export type { D } from '../domain/d.model.ts';",
            "export { type E } from '../domain/e.model.ts';",
        ].join('\n'),
    );
    await write(
        `${module}/presenter/types.presenter.ts`,
        "import type * as kit from '@dekui/desktop-shell';\n",
    );
    assert.equal(layerViolations(app).length, before, layerViolations(app).join('\n'));

    const forms = {
        namespace: "import * as rules from '../domain/a.model.ts';",
        star: "export * from '../domain/a.model.ts';",
        'star-as': "export * as rules from '../domain/a.model.ts';",
        named: "export { rule } from '../domain/a.model.ts';",
        bare: "import '../domain/a.model.ts';",
    };
    for (const [name, code] of Object.entries(forms)) {
        await write(`${module}/view/${name}.view.ts`, code);
    }
    const problems = layerViolations(app).join('\n');
    for (const name of Object.keys(forms)) {
        assert.match(
            problems,
            new RegExp(`whole/view/${name}\\.view\\.ts imports .*a view takes only types`),
        );
    }
    assert.equal(layerViolations(app).length, before + 5, problems);
});

test('no layer takes all of the kit, which holds what it may not use', async () => {
    const module = 'src/modules/x-bc/kit';
    const before = layerViolations(app).length;
    const files = {
        'view/all.view.ts': "import * as kit from '@dekui/desktop-shell';",
        'view/seen.view.ts': "import type * as kit from '@dekui/desktop-shell';",
        'presenter/all.presenter.ts': "export * from '@dekui/desktop-shell';",
        'infrastructure/all.service.ts': "const kit = () => import('@dekui/desktop-shell');",
    };
    for (const [path, code] of Object.entries(files)) await write(`${module}/${path}`, code);
    const problems = layerViolations(app).join('\n');
    for (const path of Object.keys(files)) {
        assert.match(problems, new RegExp(`kit/${path} imports .*may not take all of`));
    }
    assert.equal(layerViolations(app).length, before + 4, problems);
});

test('a facade builds no second service through a namespace either', async () => {
    const before = layerViolations(app).length;
    await write(
        'src/operations/e-with-f/e-with-f.module.ts',
        [
            "import type * as types from '../../modules/p-bc/e/infrastructure/e.service.ts';",
            "import * as api from '../../modules/q-bc/f/infrastructure/f.service.ts';",
        ].join('\n'),
    );
    const problems = layerViolations(app).join('\n');
    assert.match(problems, /e-with-f\.module\.ts imports .*f\.service\.ts.*deps\.services/);
    assert.equal(layerViolations(app).length, before + 1, problems);
});

test('a manifest builds its own services, and is given those of another module', async () => {
    const before = layerViolations(app).length;
    await write(
        'src/modules/p-bc/g/g.module.ts',
        [
            "import { GService } from './infrastructure/g.service.ts';",
            "import type { HService } from '../../q-bc/h/infrastructure/h.service.ts';",
            "import { rule } from '../../q-bc/h/domain/h.model.ts';",
            'const services = (deps: unknown) => ({ g: new GService(deps) });',
        ].join('\n'),
    );
    assert.equal(layerViolations(app).length, before, layerViolations(app).join('\n'));

    await write(
        'src/modules/p-bc/g/g.module.ts',
        [
            "import { HService } from '../../q-bc/h/infrastructure/h.service.ts';",
            'const services = (deps: unknown) => ({ h: new HService(deps) });',
        ].join('\n'),
    );
    const problems = layerViolations(app).join('\n');
    assert.match(problems, /g\.module\.ts imports .*h\.service\.ts.*deps\.services/);
    assert.equal(layerViolations(app).length, before + 1, problems);
});

test('what is no manifest builds no service, under any name', async () => {
    const before = layerViolations(app).length;
    const module = 'src/modules/x-bc/builds';
    await write(`${module}/presenter/fine.presenter.ts`, 'const seen = new Set<string>();\n');
    await write('src/modules/x-bc/tests/desk.util.ts', 'const made = new BService();\n');
    assert.equal(layerViolations(app).length, before, layerViolations(app).join('\n'));

    const own = "from '../infrastructure/b.service.ts';";
    const files = {
        [`${module}/presenter/b.presenter.ts`]: `import { BService } ${own}\nnew BService();`,
        [`${module}/presenter/other-name.presenter.ts`]: `import { BService as B } ${own}\nnew B();`,
        [`${module}/presenter/all.presenter.ts`]: `import * as api ${own}\nnew api.BService();`,
        [`${module}/view/b.view.ts`]: 'const make = () => new BService();',
        [`${module}/domain/usecases/b.usecase.ts`]: 'const make = () => new BService();',
        [`${module}/infrastructure/c.service.ts`]:
            "import { BService } from './b.service.ts';\nnew BService();",
        'src/shared/presenter/builds.util.ts': 'const make = () => new BService();',
        'src/registry.config.ts': 'const made = new BService();',
    };
    for (const [path, code] of Object.entries(files)) await write(path, code);
    const problems = layerViolations(app);
    for (const path of Object.keys(files)) {
        assert.ok(
            problems.some((line) => line.startsWith(`${path} builds BService: `)),
            `${path}\n${problems.join('\n')}`,
        );
    }
    assert.equal(problems.length, before + Object.keys(files).length, problems.join('\n'));
});

test('the entry point builds the service of the session, and no other', async () => {
    const before = layerViolations(app).length;
    const session =
        "import { SessionService } from './modules/auth-bc/session/infrastructure/session.service.ts';\n" +
        'await new SessionService({}).findAll();\n';
    await write('src/main.entry.ts', session);
    assert.equal(layerViolations(app).length, before, layerViolations(app).join('\n'));

    await write(
        'src/main.entry.ts',
        session +
            "import { GService } from './modules/p-bc/g/infrastructure/g.service.ts';\nnew GService();\n",
    );
    await write(
        'src/other.entry.ts',
        "import { SessionService } from './modules/auth-bc/session/infrastructure/session.service.ts';\n" +
            'new SessionService({});\n',
    );
    const problems = layerViolations(app).join('\n');
    assert.match(problems, /src\/main\.entry\.ts builds GService/);
    assert.match(problems, /src\/other\.entry\.ts builds SessionService/);
    assert.equal(layerViolations(app).length, before + 2, problems);
});

test('a template without ${} is a path like a quoted one', async () => {
    const module = 'src/modules/x-bc/templates';
    const before = layerViolations(app).length;
    await write(
        `${module}/presenter/fine.presenter.ts`,
        'const load = () => import(`../view/fine.view.ts`);\n',
    );
    assert.equal(layerViolations(app).length, before, layerViolations(app).join('\n'));

    await write(
        `${module}/view/reaches.view.ts`,
        'const load = () => import(`../infrastructure/a.service.ts`);\n',
    );
    await write(
        `${module}/templates.module.ts`,
        'const load = () => import(`../../q-bc/h/infrastructure/h.service.ts`);\n',
    );
    const problems = layerViolations(app).join('\n');
    assert.match(
        problems,
        /reaches\.view\.ts imports '\.\.\/infrastructure\/a\.service\.ts': view\/ may not/,
    );
    assert.match(problems, /templates\.module\.ts imports .*h\.service\.ts.*deps\.services/);
    assert.equal(layerViolations(app).length, before + 2, problems);
});

test('an import() whose path is worked out is one the check cannot follow', async () => {
    const module = 'src/modules/x-bc/computed';
    const before = layerViolations(app).length;
    await write(`${module}/view/fine.view.ts`, "const load = () => import('./other.view.ts');\n");
    await write(
        'src/modules/x-bc/tests/loads.test.ts',
        'const load = (name: string) => import(name);\n',
    );
    assert.equal(layerViolations(app).length, before, layerViolations(app).join('\n'));

    const files = {
        [`${module}/view/a.view.ts`]: 'const load = (name) => import(`./${name}.view.ts`);',
        [`${module}/domain/usecases/a.usecase.ts`]: "const load = (name) => import('./' + name);",
        [`${module}/presenter/a.presenter.ts`]: 'const load = (path) => import(path);',
        [`${module}/computed.module.ts`]: 'const load = (name) => import(`./view/${name}.ts`);',
        'src/shared/presenter/loads.util.ts': 'const load = (path) => import(path);',
    };
    for (const [path, code] of Object.entries(files)) await write(path, code);
    const problems = layerViolations(app);
    for (const path of Object.keys(files)) {
        assert.ok(
            problems.some(
                (line) => line.startsWith(`${path} imports `) && line.includes('cannot follow'),
            ),
            `${path}\n${problems.join('\n')}`,
        );
    }
    assert.equal(problems.length, before + Object.keys(files).length, problems.join('\n'));
});

test('the manifest of a module builds each of its services once', async () => {
    const manifest = 'src/modules/p-bc/twice/twice.module.ts';
    const own =
        "import { TService } from './infrastructure/t.service.ts';\n" +
        "import { UService } from './infrastructure/u.service.ts';\n";
    const before = layerViolations(app).length;
    await write(
        manifest,
        `${own}const services = () => ({ t: new TService(), u: new UService() });\n`,
    );
    assert.equal(layerViolations(app).length, before, layerViolations(app).join('\n'));

    const second = {
        'the same name': `${own}const a = new TService();\nconst b = () => new TService();`,
        'another name': `${own}import { TService as T } from './infrastructure/t.service.ts';
new TService();
new T();`,
        'a namespace': `${own}import * as api from './infrastructure/t.service.ts';
new TService();
new api.TService();`,
    };
    for (const [form, code] of Object.entries(second)) {
        await write(manifest, code);
        const problems = layerViolations(app);
        assert.equal(problems.length, before + 1, `${form}\n${problems.join('\n')}`);
        assert.ok(
            problems.some((line) => line.startsWith(`${manifest} builds TService again: `)),
            form,
        );
    }
    await write(manifest, '');
});
