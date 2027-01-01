/** The developer guideline shows a file where it refers to it, as the file is on the day of publishing. */
import {
    FILE_REFERENCES,
    FILES_SLOT,
    KIT_FONTS,
    SAMPLES,
    STYLE_FILES,
} from './constants/guideline.constants.ts';

export function filesNamedIn(page: string): string[] {
    const texts = page.replaceAll(SAMPLES, '');
    const paths = FILE_REFERENCES.flatMap((reference) =>
        [...texts.matchAll(reference)].map(([, path = '']) => path),
    );
    return [...new Set(paths)].sort();
}

/** The page with the text of those files in it. One that is not there is null, and stays a link. */
export function withFiles(page: string, read: (path: string) => string | null): string {
    if (!page.includes(FILES_SLOT)) throw new Error(`The page has no ${FILES_SLOT} to fill.`);
    const files = Object.fromEntries(
        filesNamedIn(page)
            .map((path) => [path, read(path)] as const)
            .filter(([, text]) => text !== null),
    );
    // No `<` is left, so no file can end the script element.
    const json = JSON.stringify(files).replaceAll('<', String.raw`\u003c`);
    return page.replace(FILES_SLOT, () => FILES_SLOT.replace('{}', () => json));
}

/**
 * The fonts that the page is shown in, each by its path from the page. The page names them where
 * the repository has them; a built site has them elsewhere, so they are published with the page.
 */
export function fontsNamedIn(page: string): string[] {
    const fonts = [...page.matchAll(KIT_FONTS)].map(([, path = '']) => path);
    // One that is named another way would not be published, and the page would be shown without it.
    if (fonts.length !== [...page.matchAll(STYLE_FILES)].length) {
        throw new Error('The styles of the page load a file that is not a font of the kit.');
    }
    return [...new Set(fonts)].sort();
}
