/** Null for empty input, { error } for unreadable input, what was read otherwise. */
export type Parsed<Result> = (Result & { error?: undefined }) | { error: string } | null;
