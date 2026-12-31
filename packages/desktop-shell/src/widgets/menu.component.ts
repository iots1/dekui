import { h } from '../core/dom.util.ts';
import { t } from '../i18n/shell.text.ts';
import { messageOf } from '../utils/error.util.ts';
import { finishDialog, openDialog } from './dialog.component.ts';
import type { IMenuItem } from './interfaces/menu-item.interface.ts';
import type { IMenuOptions } from './interfaces/menu-options.interface.ts';
import { awaitMenuItems } from './menu.util.ts';
import { toast } from './toast.component.ts';

/**
 * A drop-down menu: ↑↓ and Enter, or the item's number. Runs the chosen item's `run()`
 * after the menu has closed and focus is back where it was. `at` = { x, y } opens it there,
 * as a context menu; otherwise it drops from the top left. It is open, with the keyboard, when
 * this returns, also while `items` is still a promise.
 */
export async function openMenu({ title, items, at }: IMenuOptions): Promise<void> {
    const choose = (item: IMenuItem): void => finishDialog(menu, item);
    let shown: IMenuItem[] = [];
    let buttons: HTMLButtonElement[] = [];
    let isReading = true;
    let typedNumber: number | null = null;
    const menu = h(
        'div',
        {
            role: 'menu',
            class: 'menu',
            // It holds the keyboard itself while it has no item to give it to.
            tabindex: -1,
            onkeydown: (event) => {
                if (event.ctrlKey || event.metaKey || event.altKey) return;
                const at = buttons.findIndex((button) => button === document.activeElement);
                const digit = /^(?:Digit|Numpad)([1-9])$/.exec(event.code)?.[1];
                const numbered = digit === undefined ? undefined : shown[Number(digit) - 1];
                if (isReading && digit !== undefined) {
                    // A key held down from the menu before is not a new choice.
                    if (!event.repeat) typedNumber ??= Number(digit);
                } else if (event.key === 'ArrowDown') buttons[(at + 1) % buttons.length]?.focus();
                else if (event.key === 'ArrowUp')
                    buttons[(at - 1 + buttons.length) % buttons.length]?.focus();
                else if (numbered !== undefined) choose(numbered);
                else return;
                event.preventDefault();
            },
        },
        h('p', {}, t('Loading…')),
    );

    const chosen = openDialog<IMenuItem>({ title, body: menu, className: 'dialog--menu' });
    const dialog = menu.closest('dialog');

    const place = (): void => {
        if (at === undefined || dialog === null) return;
        const x = Math.min(at.x, window.innerWidth - dialog.offsetWidth - 8);
        const y = Math.min(at.y, window.innerHeight - dialog.offsetHeight - 8);
        dialog.style.margin = `${Math.max(8, y)}px auto auto ${Math.max(8, x)}px`;
    };
    const show = (loaded: IMenuItem[]): void => {
        isReading = false;
        shown = loaded;
        buttons = loaded.map((item, i) =>
            h(
                'button',
                {
                    type: 'button',
                    role: 'menuitem',
                    class: 'menu__item',
                    onclick: () => choose(item),
                },
                h('kbd', {}, i + 1),
                item.color === undefined
                    ? null
                    : h('span', { class: `calendar__dot calendar__entry--${item.color}` }),
                h('span', {}, item.title),
            ),
        );
        menu.replaceChildren(...buttons);
        place();
        buttons[0]?.focus();
    };

    if (Array.isArray(items)) show(items);
    else {
        place();
        menu.focus();
        void awaitMenuItems(items, {
            isOpen: () => menu.isConnected,
            typedNumber: () => typedNumber,
            show,
            choose,
            close: () => finishDialog(menu, null),
            fail: (error) => toast(messageOf(error), 'error'),
        });
    }
    (await chosen)?.run();
}
