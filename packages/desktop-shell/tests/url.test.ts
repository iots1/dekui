import assert from 'node:assert/strict';
import { test } from 'node:test';

import { isOpenableUrl } from '../src/utils/url.util.ts';

const BASE = 'https://hotel.example/app/';

test('a link to the web or to a file in memory may be opened', () => {
    assert.equal(isOpenableUrl('https://files.example/scan.pdf?sig=1', BASE), true);
    assert.equal(isOpenableUrl('http://localhost:5180/scan.pdf', BASE), true);
    assert.equal(isOpenableUrl('blob:https://hotel.example/0b7e', BASE), true);
    // relative, as a server on the same origin may send it
    assert.equal(isOpenableUrl('/files/scan.pdf', BASE), true);
});

test('a link that would run as the page is never opened', () => {
    assert.equal(isOpenableUrl('javascript:alert(1)', BASE), false);
    assert.equal(isOpenableUrl('data:text/html,<script>alert(1)</script>', BASE), false);
    assert.equal(isOpenableUrl('JaVaScRiPt:alert(1)', BASE), false);
    assert.equal(isOpenableUrl('  javascript:alert(1)', BASE), false);
    assert.equal(isOpenableUrl('\u0001\t\njavascript:alert(1)', BASE), false);
    assert.equal(isOpenableUrl('java\nscript:alert(1)', BASE), false);
    assert.equal(isOpenableUrl('vbscript:msgbox(1)', BASE), false);
    assert.equal(isOpenableUrl('file:///etc/passwd', BASE), false);
});

test('nothing, or what cannot be read as a link, is refused', () => {
    assert.equal(isOpenableUrl('', BASE), false);
    // the parser drops these, and would answer with the page itself
    assert.equal(isOpenableUrl(' \t\n\u0001', BASE), false);
    assert.equal(isOpenableUrl('https://[', BASE), false);
    assert.equal(isOpenableUrl('scan.pdf', 'not a base'), false);
});
