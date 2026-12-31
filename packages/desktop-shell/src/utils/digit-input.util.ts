import { THAI_NUMBER_ROW } from './constants/thai-keyboard.constants.ts';

/** "-" typed on a Thai keyboard meant "3". Only use where a number was expected. */
export const thaiRowToDigits = (text: string): string =>
    Array.from(text, (character) => THAI_NUMBER_ROW[character] ?? character).join('');

export const thaiDigitsToArabic = (text: string): string =>
    text.replace(/[๐-๙]/g, (digit) => String('๐๑๒๓๔๕๖๗๘๙'.indexOf(digit)));

export const onlyDigits = (text: string): string => thaiDigitsToArabic(text).replace(/\D/g, '');

/** Lets numeric fields receive digits even when the keyboard is switched to Thai. */
export function attachDigitKeys(input: HTMLInputElement): void {
    input.addEventListener('keydown', (event) => {
        const digit = /^Digit(\d)$/.exec(event.code)?.[1];
        if (digit === undefined) return;
        if (event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;
        if (input.readOnly) return; // setRangeText would write into it all the same
        if (event.key === digit) return; // latin layout: keep native typing
        event.preventDefault();
        input.setRangeText(digit, input.selectionStart ?? 0, input.selectionEnd ?? 0, 'end');
        input.dispatchEvent(new Event('input', { bubbles: true }));
    });
}
