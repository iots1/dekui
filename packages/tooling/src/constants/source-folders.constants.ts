/** Where a package keeps its TypeScript. */
export const SOURCE_FOLDERS: readonly string[] = ['src', 'mock', 'tests', 'scripts'];

/** With Storybook's settings, which are linted and formatted too. */
export const LINTED_FOLDERS: readonly string[] = [...SOURCE_FOLDERS, '.storybook'];

export const LINTED_GLOB: string = `{${LINTED_FOLDERS.join(',')}}/**/*.ts`;

/** The styles of a package: its own folder, or beside the code, as in Storybook. */
export const STYLES_GLOB = '{src,styles}/**/*.{css,scss}';
