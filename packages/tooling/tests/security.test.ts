/**
 * The pages carry a Content-Security-Policy. It was once lost without a word: the tag it is written
 * after was spelled differently in the pages, so the tests read the pages that are really served.
 */
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { test } from 'node:test';

import { appFiles } from '../src/generate/app-templates.util.ts';
import { CHARSET_TAG } from '../src/site/constants/security.constants.ts';
import { withPolicy } from '../src/site/security.util.ts';

const apps = new URL('../../../apps/', import.meta.url);
/** The page of every application that has one. */
const pages = readdirSync(apps)
    .map((app) => new URL(`${app}/index.html`, apps))
    .filter((page) => existsSync(page))
    .map((page) => readFileSync(page, 'utf8'));

/** A test over the pages must not pass because it found none. */
function realPages(): string[] {
    assert.ok(pages.length > 0, 'no application in apps/ has an index.html');
    return pages;
}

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

test('the page of every application gets its policy', () => {
    for (const page of realPages()) assertPolicy(page);
});

test("a generated application's page gets its policy", () => {
    assertPolicy(generated);
});

test('the charset tag is found with and without its slash', () => {
    for (const page of realPages()) {
        for (const tag of ['<meta charset="UTF-8">', '<meta charset="UTF-8"/>']) {
            assertPolicy(page.replace(CHARSET_TAG, tag));
        }
    }
});

test('a page checked out with CRLF has the hashes a browser computes', () => {
    for (const page of realPages()) {
        assert.equal(withPolicy(page.replaceAll('\n', '\r\n')), withPolicy(page));
    }
});

test('a page without a charset tag is refused, not served without a policy', () => {
    for (const page of realPages()) {
        assert.throws(() => withPolicy(page.replace(CHARSET_TAG, '')), {
            name: 'Error',
            message: /no <meta charset="UTF-8" \/>/,
        });
    }
});
