export interface IEntryLook {
    /** `bar` is filled, `dot` is a line of text, `block` stands on the hours. */
    shape: 'bar' | 'dot' | 'block';
    /** A block with room for one line. */
    isShort?: boolean;
    /** The share of a block's height, from its top, that nothing lies over: 1 is all of it. */
    clear?: number;
    isPreview?: boolean;
}
