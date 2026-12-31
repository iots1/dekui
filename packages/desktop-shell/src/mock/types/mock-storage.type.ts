/**
 * What the mock keeps its tables in: `localStorage`, or a stand-in. The last three are needed only
 * to remove the tables of another `version`.
 */
export type MockStorage = Pick<Storage, 'getItem' | 'setItem'> &
    Partial<Pick<Storage, 'key' | 'length' | 'removeItem'>>;
