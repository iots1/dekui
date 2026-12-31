/** What of a key press tells whether it has to wait. */
export type HeldKey = Pick<
    KeyboardEvent,
    'key' | 'ctrlKey' | 'metaKey' | 'altKey' | 'preventDefault'
>;
