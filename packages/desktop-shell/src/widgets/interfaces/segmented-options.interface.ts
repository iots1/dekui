import type { ISegment } from './segment.interface.ts';

export interface ISegmentedOptions<Value extends string> {
    label: string;
    segments: ISegment<Value>[];
    value: Value;
    onPick: (value: Value) => void;
}
