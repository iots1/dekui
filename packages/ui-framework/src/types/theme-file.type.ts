import type { ITheme } from '../interfaces/theme.interface.ts';
import type { Tokens } from './tokens.type.ts';

/** A file in themes/: a whole theme, or what differs from the one it extends. */
export type ThemeFile = Omit<ITheme, 'tokens'> & { extends?: string; tokens?: Tokens };
