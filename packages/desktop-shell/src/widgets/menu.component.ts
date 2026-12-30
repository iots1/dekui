import { h } from '../core/dom.util.ts';
import { finishDialog, openDialog } from './dialog.component.ts';

export interface MenuItem {
    title: string;
    run: () => unknown;
}

/** A point on the screen, in pixels. */
export interface Point {
    x: number;
    y: number;
}

interface MenuOptions {
    title: string;
    items: MenuItem[];
    at?: Point | undefined;
}

/**
 * A drop-down menu: ↑↓ and Enter, or the item's number. Runs the chosen item's `run()`
 * after the menu has closed and focus is back where it was. `at` = { x, y } opens it there,
 * as a context menu; otherwise it drops from the top left.
 */
export async function openMenu({ title, items, at }: MenuOptions): Promise<void> {
    const choose = (item: MenuItem): void => finishDialog(menu, item);
    const buttons = items.map((item, i) =>
        h(
            'button',
            { type: 'button', role: 'menuitem', class: 'menu__item', onclick: () => choose(item) },
            h('kbd', {}, i + 1),
            h('span', {}, item.title),
        ),
    );
    const menu = h(
        'div',
        {
            role: 'menu',
            class: 'menu',
            onkeydown: (event) => {
                if (event.ctrlKey || event.metaKey || event.altKey) return;
                const at = buttons.findIndex((b) => b === document.activeElement);
                const digit = /^(?:Digit|Numpad)([1-9])$/.exec(event.code)?.[1];
                const numbered = digit === undefined ? undefined : items[Number(digit) - 1];
                if (event.key === 'ArrowDown') buttons[(at + 1) % buttons.length]?.focus();
                else if (event.key === 'ArrowUp')
                    buttons[(at - 1 + buttons.length) % buttons.length]?.focus();
                else if (numbered !== undefined) choose(numbered);
                else return;
                event.preventDefault();
            },
        },
        buttons,
    );

    const chosen = openDialog<MenuItem>({ title, body: menu, className: 'dialog--menu' });
    const dialog = menu.closest('dialog');
    if (at !== undefined && dialog !== null) {
        const x = Math.min(at.x, window.innerWidth - dialog.offsetWidth - 8);
        const y = Math.min(at.y, window.innerHeight - dialog.offsetHeight - 8);
        dialog.style.margin = `${Math.max(8, y)}px auto auto ${Math.max(8, x)}px`;
    }
    buttons[0]?.focus();
    (await chosen)?.run();
}
