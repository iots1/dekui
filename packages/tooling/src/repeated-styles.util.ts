/**
 * A literal written in more than two rules of a package's styles is a value without a name: the
 * copies drift apart the day one of them is changed.
 */
import { readdir, readFile } from 'node:fs/promises';
import { join, relative } from 'node:path';

const MOST_PLACES = 2;

interface Declaration {
    property: string;
    value: string;
    line: number;
    rule: number;
}

/** A length or a time, such as 1px or 0.35s; shares (%) and bare numbers are not values. */
const MEASURE =
    /(?<![\w.-])-?(?:\d*\.)?\d+(?:px|rem|em|vw|vh|vmin|vmax|cqw|cqh|ch|mm|cm|pt|ms|s)\b/g;
/** Bare numbers that are nevertheless a choice of the design. */
const BARE_PROPERTIES: readonly string[] = ['font-weight', 'opacity'];

const literalsOf = ({ property, value }: Declaration): string[] => {
    const found = BARE_PROPERTIES.includes(property)
        ? (value.match(/^(?:\d*\.)?\d+/g) ?? [])
        : (value.match(MEASURE) ?? []);
    return found.filter((literal) => Number.parseFloat(literal) !== 0 && literal !== '1');
};

/** The sides of one property are one property: a border is as thin above as it is below. */
const familyOf = (property: string): string =>
    property.replace(
        /(?<=^(?:border|margin|padding))-(?:top|right|bottom|left|inline|block).*/,
        '',
    );

function declarations(scss: string): Declaration[] {
    // Comments and #{…} go first, keeping the line count: neither opens a rule.
    const source = scss.replace(/\/\/.*$/gm, '').replace(/#\{[^}\n]*\}/g, 'x');
    const open: number[] = [0];
    const found: Declaration[] = [];
    let rules = 0;
    let line = 1;
    for (const [, text = '', mark = ''] of source.matchAll(/([^{};]*)([{};])/g)) {
        const start = line + (/^\s*/.exec(text)?.[0].split('\n').length ?? 1) - 1;
        line += text.split('\n').length - 1;
        if (mark === '{') {
            rules += 1;
            open.push(rules);
            continue;
        }
        const [, property, value] = /^\s*([$a-z-]+):\s*([\s\S]+?)\s*$/.exec(text) ?? [];
        if (property !== undefined && value !== undefined) {
            found.push({ property, value, line: start, rule: open.at(-1) ?? 0 });
        }
        if (mark === '}') open.pop();
    }
    return found;
}

/** One line for each value that wants a name, saying where its copies are. */
export async function repeatedStyles(root: string): Promise<string[]> {
    const entries = await readdir(join(root, 'styles'), {
        recursive: true,
        withFileTypes: true,
    }).catch(() => []);
    const files = entries
        .filter((e) => e.isFile() && e.name.endsWith('.scss'))
        .map((e) => join(e.parentPath, e.name))
        .sort();
    const places = new Map<string, Map<string, string>>();
    for (const file of files) {
        for (const declaration of declarations(await readFile(file, 'utf8'))) {
            for (const literal of literalsOf(declaration)) {
                const key = `${familyOf(declaration.property)}: ${literal}`;
                const rules = places.get(key) ?? new Map<string, string>();
                rules.set(
                    `${file}#${declaration.rule}`,
                    `${relative(root, file)}:${declaration.line}`,
                );
                places.set(key, rules);
            }
        }
    }
    return [...places]
        .filter(([, rules]) => rules.size > MOST_PLACES)
        .map(
            ([key, rules]) =>
                `${key} is written in ${rules.size} rules, name it once: ` +
                [...rules.values()].join(', '),
        );
}
