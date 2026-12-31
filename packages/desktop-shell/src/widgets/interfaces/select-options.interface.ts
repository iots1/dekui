export interface ISelectOptions<Value> {
    label: string;
    options: readonly { value: Value; label: string }[];
    value: Value;
    onChange: (value: Value) => void;
    onDone?: (() => void) | undefined;
}
