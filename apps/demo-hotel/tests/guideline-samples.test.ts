/**
 * The developer guideline teaches with code of this application. A sample that names its file in
 * `data-source` is made of lines of that file, in their order; `// …` stands for what was left out.
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

const ROOT = new URL('../../../', import.meta.url);
const page = readFileSync(new URL('docs/developer-guideline.html', ROOT), 'utf8');

const textOf = (markup: string): string =>
    markup
        .replace(/<[^>]+>/g, '')
        .replaceAll('&lt;', '<')
        .replaceAll('&gt;', '>')
        .replaceAll('&amp;', '&');

const linesOf = (text: string): string[] =>
    text
        .split('\n')
        .map((line) => line.trim())
        .filter((line) => line !== '');

/** The first line of the sample that the source does not have after the lines before it. */
function strangerIn(sample: string[], source: string[]): string | undefined {
    let from = 0;
    return sample.find((line) => {
        if (line === '// …') return false;
        const at = source.indexOf(line, from);
        from = at + 1;
        return at === -1;
    });
}

test('a line that is changed, moved or made up is noticed', () => {
    const source = ['a', 'b', 'c'];
    assert.equal(strangerIn(['a', '// …', 'c'], source), undefined);
    assert.equal(strangerIn(['a', 'x'], source), 'x');
    assert.equal(strangerIn(['b', 'a'], source), 'a');
});

test('the code that the guideline quotes is the code of the application', () => {
    const figures = [...page.matchAll(/<figure[^>]* data-source="([^"]+)">(.*?)<\/figure>/gs)];
    assert.ok(figures.length > 0);
    for (const [, path = '', figure = ''] of figures) {
        const sample = linesOf(textOf(/<pre[^>]*>(.*?)<\/pre>/s.exec(figure)?.[1] ?? ''));
        assert.ok(sample.length > 0, path);
        const source = linesOf(readFileSync(new URL(path, ROOT), 'utf8'));
        const stranger = strangerIn(sample, source);
        assert.equal(stranger, undefined, `${path} has no such line: correct the guideline`);
    }
});
