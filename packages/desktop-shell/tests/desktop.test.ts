/** Shortcut placement, what is kept per user, and where windows sit. */
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { createDesktopStore } from '../src/desktop/api/desktop.store.ts';
import { DOCK_DEFAULTS } from '../src/desktop/constants/dock.constants.ts';
import {
    defaultDock,
    dockSettings,
    findEntries,
    pin,
    pinnedEntries,
    toggle,
    unpin,
} from '../src/desktop/domain/dock.model.ts';
import type { ICell } from '../src/desktop/domain/interfaces/cell.interface.ts';
import type { IKeyed } from '../src/desktop/domain/interfaces/keyed.interface.ts';
import {
    addItem,
    cellsIn,
    cellSizeOf,
    fitToGrid,
    freeCell,
    moveItem,
    neighbour,
    nudgeItem,
    reachedBy,
    tidy,
} from '../src/desktop/domain/layout.model.ts';
import { dockPanel, panelSpots, placePanel } from '../src/desktop/domain/panels.model.ts';
import { savedDesktop } from '../src/desktop/domain/saved-desktop.model.ts';
import {
    defaultItems,
    notOnDesktop,
    shortcutOf,
    withIcons,
} from '../src/desktop/domain/shortcuts.model.ts';
import {
    adjusted,
    cascade,
    clampBounds,
    flightFrames,
    halfOf,
    snapZone,
} from '../src/windows/domain/geometry.model.ts';

const grid = { cols: 3, rows: 2 };
const cells = (items: (IKeyed & ICell)[]): string[] =>
    items.map((i) => `${i.key}@${i.col},${i.row}`);
const entries = [
    { command: 'a', title: 'A', mark: 'A' },
    { title: 'not in use yet', mark: 'X' },
    { command: 'b', title: 'B', mark: 'B' },
    { command: 'c', title: 'C', mark: 'C' },
];

test('default shortcuts fill a column first and skip programs not in use', () => {
    assert.deepEqual(cells(defaultItems(entries, grid)), ['app:a@0,0', 'app:b@0,1', 'app:c@1,0']);
});

test('moving onto an icon swaps them, and nothing leaves the screen', () => {
    const items = defaultItems(entries, grid);
    const swapped = moveItem(items, 'app:a', { col: 0, row: 1 }, grid);
    assert.deepEqual(cells(swapped), ['app:a@0,1', 'app:b@0,0', 'app:c@1,0']);
    const pushed = moveItem(items, 'app:c', { col: 9, row: -1 }, grid);
    assert.equal(cells(pushed)[2], 'app:c@2,0');
});

test('adding twice keeps one, a smaller screen moves icons in, tidy closes gaps', () => {
    const items = defaultItems(entries, grid);
    const [first] = items;
    assert.ok(first !== undefined);
    assert.equal(addItem(items, first, grid).length, 3);
    const spread = moveItem(items, 'app:c', { col: 2, row: 1 }, grid);
    assert.deepEqual(cells(fitToGrid(spread, { cols: 2, rows: 2 })).at(-1), 'app:c@1,0');
    assert.equal(cells(tidy(spread, grid)).at(-1), 'app:c@1,0');
    assert.deepEqual(
        notOnDesktop([{ key: 'app:a' }, { key: 'guest:1' }, { key: 'guest:1' }], items),
        [{ key: 'guest:1' }],
    );
});

test('arrows go to the nearest icon in that direction', () => {
    const items = defaultItems(entries, grid);
    assert.equal(neighbour(items, 'app:a', [0, 1]), 'app:b');
    assert.equal(neighbour(items, 'app:a', [1, 0]), 'app:c');
    assert.equal(neighbour(items, 'app:b', [1, 0]), 'app:c');
    assert.equal(neighbour(items, 'app:a', [-1, 0]), null);
});

test('each user has a desktop of their own, and broken storage starts fresh', () => {
    const map = new Map([['broken', '{']]);
    const storage = {
        getItem: (k: string): string | null => map.get(k) ?? null,
        setItem: (k: string, v: string): void => {
            map.set(k, v);
        },
    };
    createDesktopStore(storage, 'u1').save({ items: [], wallpaper: { preset: 'mint' } });
    assert.equal(createDesktopStore(storage, 'u1').load()?.wallpaper?.preset, 'mint');
    assert.equal(createDesktopStore(storage, 'u2').load(), null);
    assert.equal(createDesktopStore(storage, 'broken').load(), null);
});

test('a save from an older version, or a broken one, keeps what can be used', () => {
    const icon = { key: 'app:a', title: 'A', mark: 'A', command: 'a', col: 0, row: 0 };
    const saved = savedDesktop({ items: [icon, { key: 'broken' }, null], dock: 'app:a' });
    assert.deepEqual(saved, {
        items: [icon],
        wallpaper: null,
        dock: null,
        hiddenPanels: [],
        dock_style: DOCK_DEFAULTS,
        panel_spots: {},
    });
    assert.equal(savedDesktop('text'), null);
});

test('a saved icon needs a cell, and each optional field it has is of its type', () => {
    const bare = { key: 'app:a', title: 'A', mark: 'A', col: 0, row: 0 };
    const full = {
        ...bare,
        detail: 'd',
        icon: 'user',
        color: 'peach',
        command: 'a',
        route: 'r',
        params: { id: '1' },
    };
    const bad = [
        { ...bare, detail: null },
        { ...bare, icon: 1 },
        { ...bare, color: {} },
        { ...bare, command: 5 },
        { ...bare, route: {} },
        { ...bare, params: null },
        { ...bare, params: ['1'] },
        { ...bare, params: { id: 1 } },
        { ...bare, col: '0' },
        { key: 'app:a', title: 'A', mark: 'A', col: 0 },
    ];
    assert.deepEqual(savedDesktop({ items: [bare, ...bad, full] })?.items, [bare, full]);
});

test('only a picture that the desktop wrote itself is a wallpaper again', () => {
    const image = 'data:image/jpeg;base64,/9j/4AAQSkZJRg+a/b==';
    assert.deepEqual(savedDesktop({ wallpaper: { image } })?.wallpaper, { image });
    for (const bad of [
        '',
        'https://example.com/a.jpg',
        'data:text/html;base64,PGI+',
        `${image}"), url("https://example.com/a.jpg`,
        `${image}\\`,
        `${image}\n`,
        'data:image/svg+xml,<svg/>',
    ]) {
        assert.equal(savedDesktop({ wallpaper: { image: bad } })?.wallpaper, null, bad);
    }
});

test('windows cascade, stay reachable, and snap to the edges', () => {
    const area = { width: 1400, height: 800 };
    assert.ok(cascade(1, area).x > cascade(0, area).x);
    const lost = clampBounds({ x: 5000, y: -50, width: 10, height: 9000 }, area);
    assert.deepEqual(lost, { x: 1280, y: 0, width: 360, height: 800 });
    assert.deepEqual(halfOf('right', area), { x: 700, y: 0, width: 700, height: 800 });
    assert.equal(snapZone({ x: 500, y: 0 }, area), 'max');
    assert.equal(snapZone({ x: 1, y: 300 }, area), 'left');
    assert.equal(snapZone({ x: 700, y: 300 }, area), null);
});

test('the dock keeps pinned order, and a program that is gone drops out', () => {
    assert.deepEqual(defaultDock(entries), ['app:a', 'app:b', 'app:c']);
    const keys = pin(pin(unpin(defaultDock(entries), 'app:a'), 'app:a'), 'app:a');
    assert.deepEqual(keys, ['app:b', 'app:c', 'app:a']);
    assert.deepEqual(
        pinnedEntries(entries, [...keys, 'app:removed']).map((e) => e.title),
        ['B', 'C', 'A'],
    );
    assert.deepEqual(toggle(toggle([], 'stats'), 'stats'), []);
});

test('programs are found by what they are called or what they are for', () => {
    const list = [{ title: 'Room plan', detail: 'Not in use yet', mark: 'Rp' }];
    assert.equal(findEntries(list, ' rp ').length, 1);
    assert.equal(findEntries(list, 'in use').length, 1);
    assert.equal(findEntries(list, 'guest').length, 0);
});

test('a minimised window ends exactly on its dock entry', () => {
    const from = { left: 100, top: 50, width: 800, height: 600 };
    const to = { left: 500, top: 700, width: 80, height: 30 };
    const frames = flightFrames(from, to);
    assert.equal(frames[0]?.transform, 'translate(0px, 0px) scale(1, 1)');
    assert.equal(frames.at(-1)?.transform, 'translate(400px, 650px) scale(0.1, 0.05)');
    // The lower edge narrows to the part of the window that sits above the slot.
    assert.equal(frames[1]?.clipPath, 'polygon(0% 0%, 100% 0%, 60% 100%, 50% 100%)');
});

test('saved dock settings are made safe to use', () => {
    assert.deepEqual(dockSettings(undefined), DOCK_DEFAULTS);
    assert.deepEqual(dockSettings({ is_auto_hidden: 'false', icon_size: 500, dock_size: null }), {
        ...DOCK_DEFAULTS,
        icon_size: 72,
    });
    assert.equal(dockSettings({ is_auto_hidden: true }).is_auto_hidden, true);
});

test('a panel stays where it was put until it is returned to the column', () => {
    const spots = placePanel({}, 'stats', { x: -20, y: 40.6 });
    assert.deepEqual(spots, { stats: { x: 0, y: 41 } });
    assert.deepEqual(dockPanel(spots, 'stats'), {});
    assert.deepEqual(panelSpots({ ...spots, broken: { x: 'a', y: 1 } }), spots);
    assert.deepEqual(panelSpots(undefined), {});
});

test('shortcuts saved before there were icons get one', () => {
    const entries = [{ command: 'a', icon: 'users' }];
    const saved = [
        { key: 'app:a', command: 'a' },
        { key: 'guest:1', route: 'guests.edit' },
        { key: 'app:gone', command: 'gone' },
    ];
    assert.deepEqual(
        withIcons(saved, entries).map((i) => i.icon),
        ['users', 'user', undefined],
    );
});

test('only whole cells count, whatever rounding does to the last one', () => {
    assert.equal(cellsIn(532, 106.4), 5);
    assert.equal(cellsIn(532, 124), 4);
    assert.equal(cellsIn(60, 124), 1);
});

test('without a theme the stylesheet lays out no cells, and icons still get one', () => {
    assert.equal(cellSizeOf('106.4px 106.4px', 112), 106.4);
    for (const tracks of ['none', '', '0px', '-5px']) assert.equal(cellSizeOf(tracks, 112), 112);
});

test('a free cell is found in a grid that has no usable size', () => {
    const taken = [{ col: 0, row: 0 }];
    for (const size of [0, Number.NaN]) {
        const unusable = { cols: size, rows: size };
        assert.deepEqual(freeCell([], unusable), { col: 0, row: 0 });
        assert.deepEqual(freeCell(taken, unusable), { col: 1, row: 0 });
    }
});

test('no icon goes under what lies over the desktop', () => {
    const isCovered = reachedBy(
        { left: 150, top: 0, right: 250, bottom: 50 },
        { width: 100, height: 80 },
    );
    assert.deepEqual(
        [0, 1, 2, 3].map((col) => isCovered({ col, row: 0 })),
        [false, true, true, false],
    );
    assert.equal(isCovered({ col: 1, row: 1 }), false);
    const under = { cols: 4, rows: 2, isCovered };
    const icons = [{ key: 'a', col: 0, row: 0 }];

    assert.deepEqual(nudgeItem(icons, 'a', [1, 0], under), [{ key: 'a', col: 3, row: 0 }]);
    assert.deepEqual(moveItem(icons, 'a', { col: 1, row: 0 }, under), icons);
    assert.deepEqual(addItem(icons, { key: 'b' }, under, { col: 2, row: 0 }).at(-1), {
        key: 'b',
        col: 0,
        row: 1,
    });
    assert.deepEqual(fitToGrid([{ key: 'a', col: 1, row: 0 }], under), [
        { key: 'a', col: 0, row: 0 },
    ]);
});

test('an icon with no room left on screen still keeps out from under the cover', () => {
    const under = {
        cols: 1,
        rows: 2,
        isCovered: reachedBy(
            { left: 0, top: 0, right: 500, bottom: 50 },
            { width: 100, height: 80 },
        ),
    };
    const placed = fitToGrid(
        [
            { col: 5, row: 0 },
            { col: 6, row: 0 },
        ],
        under,
    );
    assert.deepEqual(placed, [
        { col: 0, row: 1 },
        { col: 1, row: 1 },
    ]);
});

test('the arrows move or resize a window, and never out of reach', () => {
    const area = { width: 1400, height: 800 };
    const bounds = { x: 100, y: 100, width: 600, height: 400 };
    assert.deepEqual(adjusted(bounds, 'move', { x: 40, y: -40 }, area), {
        ...bounds,
        x: 140,
        y: 60,
    });
    assert.deepEqual(adjusted(bounds, 'resize', { x: -40, y: 8 }, area), {
        ...bounds,
        width: 560,
        height: 408,
    });
    assert.equal(adjusted(bounds, 'move', { x: 0, y: -900 }, area).y, 0);
    assert.equal(adjusted(bounds, 'resize', { x: -900, y: 0 }, area).width, 360);
});

test('a dragged shortcut is taken with or without what is optional', () => {
    const bare = { key: 'app:a', title: 'A', mark: 'A' };
    const full = {
        ...bare,
        detail: 'Guests of the house',
        icon: 'users',
        color: 'mint',
        command: 'a',
        route: 'guests.edit',
        params: { id: '1' },
    };
    assert.deepEqual(shortcutOf(JSON.stringify(bare)), bare);
    assert.deepEqual(shortcutOf(JSON.stringify(full)), full);
});

test('a drag from another page that is no shortcut is refused', () => {
    const good = { key: 'app:a', title: 'A', mark: 'A' };
    const bad = [
        { title: 'A', mark: 'A' },
        { key: 'app:a', mark: 'A' },
        { key: 'app:a', title: 'A' },
        { ...good, key: 1 },
        { ...good, detail: null },
        { ...good, icon: 1 },
        { ...good, color: true },
        { ...good, command: ['a'] },
        { ...good, route: {} },
        { ...good, params: 'id' },
        { ...good, params: ['1'] },
        { ...good, params: null },
        { ...good, params: { id: 1 } },
        [good],
        null,
        'app:a',
    ];
    for (const value of bad) {
        const text = JSON.stringify(value);
        assert.equal(shortcutOf(text), null, text);
    }
    for (const text of ['', '{', 'app:a']) assert.equal(shortcutOf(text), null, text);
});
