export interface ISelect<Value> {
    el: HTMLSelectElement;
    set: (value: Value) => void;
    get: () => Value;
}
