/** What happens between a menu opening and its items arriving. No DOM. */
import type { IMenuItem } from './interfaces/menu-item.interface.ts';
import type { IMenuWait } from './interfaces/menu-wait.interface.ts';

/**
 * Shows the items when they arrive, then picks the one whose number was typed meanwhile, as if it
 * had been there to take the key. A menu with nothing to show, or that could not be read, closes.
 */
export async function awaitMenuItems(
    items: Promise<IMenuItem[]>,
    { isOpen, typedNumber, show, choose, close, fail }: IMenuWait,
): Promise<void> {
    let loaded: IMenuItem[];
    try {
        loaded = await items;
    } catch (error) {
        if (!isOpen()) return;
        close();
        fail(error);
        return;
    }
    if (!isOpen()) return;
    if (loaded.length === 0) {
        close();
        return;
    }
    show(loaded);
    const number = typedNumber();
    const typed = number === null ? undefined : loaded[number - 1];
    if (typed !== undefined) choose(typed);
}
