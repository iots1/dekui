/** The same fields, each of which may not be there yet. */
export type Nullable<Shape> = { [Field in keyof Shape]: Shape[Field] | null };
