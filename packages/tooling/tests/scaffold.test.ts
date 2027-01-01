import assert from 'node:assert/strict';
import { test } from 'node:test';

import { scaffoldProblem } from '../src/hooks/scaffold.util.ts';
import { placementProblem } from '../src/placement.util.ts';

const HAS = ['apps/hotel/package.json', 'apps/hotel/src/modules/property-bc/rooms/rooms.module.ts'];
const problem = (path: string): string | null =>
    scaffoldProblem(path, (other) => HAS.includes(other));

test('a page, a component, a module and an application come from the generator', () => {
    const rooms = 'apps/hotel/src/modules/property-bc/rooms';
    assert.match(
        problem(`${rooms}/view/minibar.view.ts`) ?? '',
        /gen page rooms\/minibar .*--blank/,
    );
    assert.match(
        problem(`${rooms}/view/components/room-card.component.ts`) ?? '',
        /gen component rooms\/room-card --app hotel/,
    );
    assert.match(problem(`${rooms}/view/index.view.ts`) ?? '', /gen page rooms\/rooms /);
    assert.match(
        problem('apps/hotel/src/modules/spa-bc/spa/domain/models/spa.model.ts') ?? '',
        /no module "spa" in spa-bc[^]*gen page spa-bc\/spa\//,
    );
    assert.match(problem('apps/desk/src/main.entry.ts') ?? '', /gen app desk/);
});

test('what the generator does not make is written by hand', () => {
    for (const path of [
        'apps/hotel/src/modules/property-bc/rooms/domain/usecases/pricing.usecase.ts',
        'apps/hotel/src/modules/property-bc/rooms/presenter/room-actions.presenter.ts',
        'apps/hotel/tests/pricing.test.ts',
        'apps/hotel/src/modules/property-bc/mock/seed.util.ts',
        'apps/hotel/src/modules/property-bc/tests/rooms.test.ts',
        'packages/desktop-shell/src/widgets/new.component.ts',
        'docs/guide.md',
    ]) {
        assert.equal(problem(path), null, path);
    }
});

test('a file of a module stands in the layer its name says', () => {
    for (const path of [
        'rooms.module.ts',
        'rooms.text.ts',
        'domain/models/room.model.ts',
        'domain/usecases/floor-plan.usecase.ts',
        'infrastructure/repositories/room.repository.ts',
        'infrastructure/dto/room-status.dto.ts',
        'view/index.view.ts',
        'view/components/room-card.component.ts',
        'view/tone.util.ts',
    ]) {
        assert.equal(placementProblem(`property-bc/rooms/${path}`), null, path);
    }
    const problem = (path: string): string => placementProblem(path) ?? '';
    assert.match(problem('property-bc/rooms/components/card.component.ts'), /not a layer/);
    assert.match(problem('property-bc/rooms/view/room.service.ts'), /belongs in infrastructure\//);
    assert.match(problem('property-bc/rooms/view/card.component.ts'), /view\/components/);
    assert.match(problem('property-bc/rooms/view/components/x.view.ts'), /stands in view\//);
    assert.match(problem('property-bc/rooms/helper.util.ts'), /beside the layers/);
    assert.match(problem('property-bc/loose.util.ts'), /belongs to a module/);
    assert.match(problem('loose.util.ts'), /belongs to a module/);
    assert.match(problem('rooms/domain/room.model.ts'), /not a bounded context/);
});
