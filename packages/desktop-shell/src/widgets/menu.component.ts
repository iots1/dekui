import { h } from '../core/dom.util.ts';
import { finishDialog, openDialog } from './dialog.component.ts';
import type { IMenuItem } from './interfaces/menu-item.interface.ts';
import type { IMenuOptions } from './interfaces/menu-options.interface.ts';

/**
 * A drop-down menu: ↑↓ and Enter, or the item's number. Runs the chosen item's `run()`
 * after the menu has closed and focus is back where it was. `at` = { x, y } opens it there,
 * as a context menu; otherwise it drops from the top left.
 */
export async function openMenu({ title, items, at }: IMenuOptions): Promise<void> {
    const choose = (item: IMenuItem): void => finishDialog(menu, item);
    const buttons = items.map((item, i) =>
        h(
            'button',
            { type: 'button', role: 'menuitem', class: 'menu__item', onclick: () => choose(item) },
            h('kbd', {}, i + 1),
            item.color === undefined
                ? null
                : h('span', { class: `calendar__dot calendar__entry--${item.color}` }),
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

    const chosen = openDialog<IMenuItem>({ title, body: menu, className: 'dialog--menu' });
    const dialog = menu.closest('dialog');
    if (at !== undefined && dialog !== null) {
        const x = Math.min(at.x, window.innerWidth - dialog.offsetWidth - 8);
        const y = Math.min(at.y, window.innerHeight - dialog.offsetHeight - 8);
        dialog.style.margin = `${Math.max(8, y)}px auto auto ${Math.max(8, x)}px`;
    }
    buttons[0]?.focus();
    (await chosen)?.run();
}
