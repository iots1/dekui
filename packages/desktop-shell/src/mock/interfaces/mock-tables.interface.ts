import type { Guard } from '../../utils/types/guard.type.ts';

/**
 * The tables as the handler of an action reads and writes them: it reads what it has written, and
 * nothing is stored until it is done. A record is as an answer holds it, nothing withheld.
 */
export interface IMockTables {
    /** The rows that are not deleted. */
    findAll: <Item>(type: string, isItem: Guard<Item>) => Promise<Item[]>;
    /** One of them: the request fails as not found without it. */
    findOne: <Item>(type: string, id: string, isItem: Guard<Item>) => Promise<Item>;
    /** `values` as a body has them. Resolves with the id of the new row. */
    create: (type: string, values: object) => Promise<string>;
    update: (type: string, id: string, values: object) => Promise<void>;
    remove: (type: string, id: string) => Promise<void>;
}
