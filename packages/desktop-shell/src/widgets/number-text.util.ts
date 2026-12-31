import { thaiDigitsToArabic } from '../utils/digit-input.util.ts';
import { TYPED_NUMBER_PATTERN } from './constants/number-text.constants.ts';

/** -> what was typed as a number, or null when it is empty or cannot be read without guessing. */
export function numberOf(typed: string): number | null {
    const text = thaiDigitsToArabic(typed).trim();
    if (!TYPED_NUMBER_PATTERN.test(text)) return null;
    const value = Number(text.replaceAll(',', ''));
    // Above this a number is silently rounded, to Infinity at the end.
    return value <= Number.MAX_SAFE_INTEGER ? value : null;
}
