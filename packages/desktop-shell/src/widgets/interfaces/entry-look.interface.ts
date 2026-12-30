export interface IEntryLook {
    /** `bar` is filled, `dot` is a line of text, `block` stands on the hours. */
    shape: 'bar' | 'dot' | 'block';
    isPreview?: boolean;
}
