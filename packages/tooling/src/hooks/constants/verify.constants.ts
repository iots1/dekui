/** How many times in a row a failing `verify` sends Claude back to fix it. */
export const MAX_ROUNDS = 3;

export const VERIFIED_PATH: RegExp =
    /^(apps\/|packages\/|(tsconfig\.base|package|turbo)\.json$|(eslint|stylelint)\.config\.mjs$|\.prettierrc\.cjs$|pnpm-(lock|workspace)\.yaml$)/;

export const VERIFY_SHOWN_LINES = 80;
