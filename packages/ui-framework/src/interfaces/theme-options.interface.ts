export interface IThemeOptions {
    /** 'index' answers the list of themes, any other id one theme. */
    load?: (id: string) => Promise<unknown>;
    storage?: Pick<Storage, 'getItem' | 'setItem'>;
    /** The name the chosen theme is remembered under. */
    storageKey?: string;
    /** Where the CSS variables go: <html>. */
    root?: Pick<HTMLElement, 'style' | 'dataset'> & { ownerDocument?: Document };
}
