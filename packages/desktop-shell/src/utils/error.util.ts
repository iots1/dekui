/** What to tell the user. JavaScript can throw anything, so a caught value is `unknown`. */
export const messageOf = (error: unknown): string =>
    error instanceof Error ? error.message : String(error);
