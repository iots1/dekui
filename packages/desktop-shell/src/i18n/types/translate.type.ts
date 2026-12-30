import type { Values } from './values.type.ts';

export type Translate<Key extends string> = (key: Key, values?: Values) => string;
