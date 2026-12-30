/** Attributes and properties; `on<event>` adds a listener. */
export type Props = {
    [Type in keyof HTMLElementEventMap as `on${Type}`]?: (event: HTMLElementEventMap[Type]) => void;
} & {
    class?: string;
    dataset?: Record<string, string | number>;
    [name: string]: unknown;
};
