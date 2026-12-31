export interface IEntryLook {
    /** `bar` is filled, `dot` is a line of text, `block` stands on the hours. */
    shape: 'bar' | 'dot' | 'block';
    /** A block with room for one line. */
    isShort?: boolean;
    isPreview?: boolean;
}
