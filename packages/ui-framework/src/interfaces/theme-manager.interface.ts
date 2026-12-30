export interface IThemeManager {
    list: () => { id: string; label: string }[];
    apply: (id: string) => void;
    readonly current: string;
}
