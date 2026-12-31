/**
 * A literal written in more than two rules of a package's styles is a value without a name: the
 * copies drift apart the day one of them is changed.
 */
import { readdir, readFile } from 'node:fs/promises';
import { join, relative } from 'node:path';

import {
    BARE_NUMBER_PROPERTIES,
    CSS_MEASURE,
    MAX_RULES_PER_LITERAL,
} from './constants/repeated-styles.constants.ts';
import type { IDeclaration } from './interfaces/declaration.interface.ts';

const literalsOf = ({ property, value }: IDeclaration): string[] => {
    const found = BARE_NUMBER_PROPERTIES.includes(property)
        ? (value.match(/^(?:\d*\.)?\d+/g) ?? [])
        : (value.match(CSS_MEASURE) ?? []);
    return found.filter((literal) => Number.parseFloat(literal) !== 0 && literal !== '1');
};

/** The sides of one property are one property: a border is as thin above as it is below. */
const familyOf = (property: string): string =>
    property.replace(
        /(?<=^(?:border|margin|padding))-(?:top|right|bottom|left|inline|block).*/,
        '',
    );

function declarations(scss: string): IDeclaration[] {
    // Comments and #{…} go first, keeping the line count: neither opens a rule.
    const source = scss.replace(/\/\/.*$/gm, '').replace(/#\{[^}\n]*\}/g, 'x');
    const open: number[] = [0];
    const found: IDeclaration[] = [];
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
        .filter((entry) => entry.isFile() && entry.name.endsWith('.scss'))
        .map((entry) => join(entry.parentPath, entry.name))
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
        .filter(([, rules]) => rules.size > MAX_RULES_PER_LITERAL)
        .map(
            ([key, rules]) =>
                `${key} is written in ${rules.size} rules, name it once: ` +
                [...rules.values()].join(', '),
        );
}
