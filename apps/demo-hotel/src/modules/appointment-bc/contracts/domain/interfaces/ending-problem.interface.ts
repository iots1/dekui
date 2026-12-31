import type { EndingCode } from '../types/ending-code.type.ts';
import type { IEndingInput } from './ending-input.interface.ts';

export interface IEndingProblem {
    field: keyof IEndingInput;
    code: EndingCode;
}
