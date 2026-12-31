import type { IKeyPress } from '../../keymap/interfaces/key-press.interface.ts';

/** A key that types or acts where the keyboard is. With Ctrl, ⌘ or Alt it is a shortcut. */
export function isTypedKey({ ctrlKey, metaKey, altKey }: IKeyPress): boolean {
    return ctrlKey !== true && metaKey !== true && altKey !== true;
}
