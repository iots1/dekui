import assert from 'node:assert/strict';
import { test } from 'node:test';

import { NEW_LINE_RULE } from '../src/hooks/constants/lint.constants.ts';
import { MAX_ROUNDS } from '../src/hooks/constants/verify.constants.ts';
import {
    addedLines,
    isLinted,
    needsVerify,
    nextRound,
    parseFindings,
    parseHookInput,
    relevantFindings,
} from '../src/hooks/hook.util.ts';

test('reads the fields a hook uses, and ignores what has the wrong type', () => {
    const input = parseHookInput(
        '{"cwd":"/repo","session_id":"s1","tool_input":{"file_path":"/repo/a.ts"}}',
    );
    assert.deepEqual(input, {
        cwd: '/repo',
        session_id: 's1',
        file_path: '/repo/a.ts',
        stop_hook_active: false,
    });
    assert.equal(parseHookInput('{"tool_input":{"file_path":1}}').file_path, null);
    assert.equal(parseHookInput('{"stop_hook_active":true}').stop_hook_active, true);
});

test('lints the TypeScript of a package or an app, not what is built from it', () => {
    assert.equal(isLinted('apps/demo-hotel/src/modules/rooms/domain/room.model.ts'), true);
    assert.equal(isLinted('apps/storybook/.storybook/preview.ts'), true);
    assert.equal(isLinted('packages/desktop-shell/dist/index.d.ts'), false);
    assert.equal(isLinted('apps/demo-hotel/index.html'), false);
});

test('verifies after a change to code or to what it is checked with, not to documents', () => {
    assert.equal(needsVerify(['docs/keyboard.md', 'apps/demo-hotel/styles/index.scss']), true);
    assert.equal(needsVerify(['tsconfig.base.json']), true);
    assert.equal(needsVerify(['stylelint.config.mjs']), true);
    assert.equal(needsVerify(['docs/keyboard.md', 'README.md']), false);
});

test('sends a failure back until the rounds are used up, and starts over in a new turn', () => {
    assert.equal(nextRound(false, 0), 1);
    assert.equal(nextRound(true, 1), 2);
    assert.equal(nextRound(true, MAX_ROUNDS), null);
    assert.equal(nextRound(false, MAX_ROUNDS), 1);
});

test('finds the lines a diff added, not those it only removed', () => {
    const diff = '@@ -1 +1 @@\n-a\n+b\n@@ -4,0 +5,3 @@\n+c\n@@ -9,2 +11,0 @@\n-d';
    assert.deepEqual([...addedLines(diff)], [1, 5, 6, 7]);
});

test('keeps an old unsafe assertion quiet and reports a new one', () => {
    const report = JSON.stringify([
        {
            messages: [
                { ruleId: NEW_LINE_RULE, line: 1, column: 1, message: 'old' },
                { ruleId: NEW_LINE_RULE, line: 2, column: 1, message: 'new' },
                { ruleId: 'eqeqeq', line: 3, column: 1, message: 'project rule' },
            ],
        },
    ]);
    const found = relevantFindings(parseFindings(report), new Set([2]));
    assert.deepEqual(
        found.map(({ message }) => message),
        ['new', 'project rule'],
    );
});
