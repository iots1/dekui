export interface ISelectOptions<Value> {
    label: string;
    options: { value: Value; label: string }[];
    value: Value;
    onChange: (value: Value) => void;
    onDone?: (() => void) | undefined;
}
