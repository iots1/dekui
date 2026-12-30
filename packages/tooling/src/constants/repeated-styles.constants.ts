export const MAX_RULES_PER_LITERAL = 2;

/** A length or a time, such as 1px or 0.35s; shares (%) and bare numbers are not values. */
export const CSS_MEASURE: RegExp =
    /(?<![\w.-])-?(?:\d*\.)?\d+(?:px|rem|em|vw|vh|vmin|vmax|cqw|cqh|ch|mm|cm|pt|ms|s)\b/g;

/** Bare numbers that are nevertheless a choice of the design. */
export const BARE_NUMBER_PROPERTIES: readonly string[] = ['font-weight', 'opacity'];
