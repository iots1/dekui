import assert from 'node:assert/strict';
import { test } from 'node:test';

import { scaffoldProblem } from '../src/hooks/scaffold.util.ts';
import { placementProblem } from '../src/placement.util.ts';

const HAS = ['apps/hotel/package.json', 'apps/hotel/src/modules/rooms/rooms.module.ts'];
const problem = (path: string): string | null =>
    scaffoldProblem(path, (other) => HAS.includes(other));

test('a page, a component, a module and an application come from the generator', () => {
    const rooms = 'apps/hotel/src/modules/rooms';
    assert.match(
        problem(`${rooms}/view/minibar.view.ts`) ?? '',
        /gen page rooms\/minibar .*--blank/,
    );
    assert.match(
        problem(`${rooms}/view/room-card.component.ts`) ?? '',
        /gen component rooms\/room-card --app hotel/,
    );
    assert.match(
        problem('apps/hotel/src/modules/spa/domain/spa.model.ts') ?? '',
        /no module "spa"/,
    );
    assert.match(problem('apps/desk/src/main.entry.ts') ?? '', /gen app desk/);
});

test('what the generator does not make is written by hand', () => {
    for (const path of [
        'apps/hotel/src/modules/rooms/domain/pricing.usecase.ts',
        'apps/hotel/src/modules/rooms/presenter/room-actions.presenter.ts',
        'apps/hotel/tests/pricing.test.ts',
        'packages/desktop-shell/src/widgets/new.component.ts',
        'docs/guide.md',
    ]) {
        assert.equal(problem(path), null, path);
    }
});

test('a file of a module stands in the layer its name says', () => {
    for (const path of [
        'rooms/rooms.module.ts',
        'rooms/rooms.text.ts',
        'rooms/domain/room.model.ts',
        'rooms/view/room-card.component.ts',
        'rooms/view/tone.util.ts',
    ]) {
        assert.equal(placementProblem(path), null, path);
    }
    assert.match(placementProblem('rooms/components/card.component.ts') ?? '', /not a layer/);
    assert.match(placementProblem('rooms/view/room.service.ts') ?? '', /belongs in api\//);
    assert.match(placementProblem('rooms/helper.util.ts') ?? '', /beside the layers/);
    assert.match(placementProblem('loose.util.ts') ?? '', /belongs to a module/);
});
