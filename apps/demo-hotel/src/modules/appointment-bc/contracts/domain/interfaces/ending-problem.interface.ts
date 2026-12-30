import type { IEndingInput } from './ending-input.interface.ts';

export interface IEndingProblem {
    field: keyof IEndingInput;
    message: string;
}
