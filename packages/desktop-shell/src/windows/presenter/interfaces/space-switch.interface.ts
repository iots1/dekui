/** Which workspace is on screen, and how to get to another. */
export interface ISpaceSwitch {
    /** The workspace on screen. */
    readonly space: number;
    /** Where the latest switch goes: ahead of `space` while a slide is on its way. */
    readonly heading: number;
    /** Runs `then` once that workspace is on screen: at once when it already is the heading. */
    goTo: (index: number, then: () => void) => void;
}
