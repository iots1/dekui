/**
 * The pages carry a Content-Security-Policy. It was once lost without a word: the tag it is written
 * after was spelled differently in the pages, so the tests read the pages that are really served.
 */
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

import { appFiles } from '../src/generate/app-templates.util.ts';
import { withPolicy } from '../src/site/security.util.ts';

const demo = readFileSync(new URL('../../../apps/demo-hotel/index.html', import.meta.url), 'utf8');
const generated = appFiles({ app: 'sample', title: 'Sample $& Desk' })['index.html'] ?? '';

const POLICY = /<meta http-equiv="Content-Security-Policy" content="([^"]*)">/g;

/** The hashes a browser computes for the inline scripts of a page. */
function inlineHashes(page: string): string[] {
    return [...page.matchAll(/<script([^>]*)>([\s\S]*?)<\/script>/g)]
        .filter(([, attributes = '']) => !attributes.includes('src='))
        .map(([, , code = '']) => `'sha256-${createHash('sha256').update(code).digest('base64')}'`);
}

function assertPolicy(source: string): void {
    const page = withPolicy(source);
    const policies = [...page.matchAll(POLICY)];
    assert.equal(policies.length, 1, 'exactly one policy');

    const [meta = '', content = ''] = policies[0] ?? [];
    const charset = /<meta charset="UTF-8"\s*\/?>/.exec(page);
    assert.ok(charset !== null);
    const afterCharset = page.slice(charset.index + charset[0].length).trimStart();
    assert.ok(afterCharset.startsWith(meta), 'the policy follows the charset');
    assert.ok(page.indexOf(meta) < page.indexOf('<script'), 'the policy precedes every script');
    // Nothing but the policy is added: the charset tag stays as it was written.
    assert.equal(page.replace(`\n    ${meta}`, ''), source);

    const scripts = content.split('; ').find((part) => part.startsWith('script-src ')) ?? '';
    const hashes = inlineHashes(page);
    assert.ok(hashes.length > 0, 'the page has an import map');
    assert.deepEqual(scripts.split(' ').slice(1), ["'self'", ...hashes]);
}

test("the demo's page gets its policy", () => {
    assertPolicy(demo);
});

test("a generated application's page gets its policy", () => {
    assertPolicy(generated);
});

test('the charset tag is found with and without its slash', () => {
    for (const tag of ['<meta charset="UTF-8">', '<meta charset="UTF-8"/>']) {
        assertPolicy(demo.replace('<meta charset="UTF-8" />', tag));
    }
});

test('a page checked out with CRLF has the hashes a browser computes', () => {
    const page = withPolicy(demo.replaceAll('\n', '\r\n'));
    assert.equal(page, withPolicy(demo));
});

test('a page without a charset tag is refused, not served without a policy', () => {
    const page = demo.replace('<meta charset="UTF-8" />', '');
    assert.throws(() => withPolicy(page), {
        name: 'Error',
        message: /no <meta charset="UTF-8" \/>/,
    });
});
