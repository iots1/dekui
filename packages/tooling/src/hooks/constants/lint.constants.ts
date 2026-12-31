import { LINTED_FOLDERS } from '../../constants/source-folders.constants.ts';

/** A rule the project switches off for tests and a few files: on a new line it holds there too. */
export const NEW_LINE_RULE = '@typescript-eslint/no-unsafe-type-assertion';

export const LINTED_FOLDER_PATTERN: string = LINTED_FOLDERS.map((name) =>
    name.replace('.', '\\.'),
).join('|');

export const LINTED_PATH: RegExp = new RegExp(
    `^(apps|packages)/[^/]+/(${LINTED_FOLDER_PATTERN})/.+\\.ts$`,
);

export const DIFF_HUNK: RegExp = /^@@ -\S+ \+(\d+)(?:,(\d+))? @@/;
