/** What can stand between two tags. Nothing is drawn for null, undefined and false. */
export type Child = Node | string | number | false | null | undefined | Child[];
