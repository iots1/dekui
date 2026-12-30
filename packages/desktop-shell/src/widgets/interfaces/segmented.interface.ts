export interface ISegmented<Value extends string> {
    el: HTMLElement;
    show: (value: Value) => void;
}
