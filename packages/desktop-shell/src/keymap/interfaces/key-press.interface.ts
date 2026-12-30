/** The part of a KeyboardEvent that says what was pressed. */
export interface IKeyPress {
    key: string;
    code?: string;
    ctrlKey?: boolean;
    metaKey?: boolean;
    altKey?: boolean;
    shiftKey?: boolean;
}
