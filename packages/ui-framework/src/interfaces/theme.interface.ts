import type { Tokens } from '../types/tokens.type.ts';

export interface ITheme {
    label?: string;
    colorScheme?: string;
    tokens: Tokens;
}
