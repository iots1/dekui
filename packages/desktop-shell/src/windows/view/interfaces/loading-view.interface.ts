export interface ILoadingView {
    el: HTMLElement;
    /** The page did not arrive: says so, in the place of "Loading…". */
    fail: () => void;
}
