import { h } from '../../core/dom.util.ts';
import { t } from '../../i18n/shell.text.ts';
import { renderResult } from '../../palette/command-palette.component.ts';
import { createListbox } from '../../widgets/listbox.component.ts';
import { createDock } from './components/dock.component.ts';
import { createIconGrid } from './components/icon-grid.component.ts';
import { createWidgets } from './components/widgets.component.ts';
import { carries, dropped } from './drag.util.ts';
import type { IDesktopCallbacks } from './interfaces/desktop-callbacks.interface.ts';
import type { IDesktopView } from './interfaces/desktop-view.interface.ts';
import type { IFoundRecord } from './interfaces/found-record.interface.ts';

/** Search box on top, shortcuts and widgets; the dock is separate so windows never hide it. */
export function createDesktopView(on: IDesktopCallbacks): IDesktopView {
    const results = createListbox<IFoundRecord>({
        renderItem: renderResult,
        onPick: (item) => void item.run(),
        className: 'listbox desktop__results',
    });
    const input = h('input', {
        type: 'text',
        autocomplete: 'off',
        spellcheck: false,
        class: 'desktop__search',
        'aria-label': t('Search records'),
        'aria-controls': results.el.id,
        placeholder: t('Search records'),
    });
    const dock = createDock({
        onLaunch: on.open,
        onMore: on.more,
        onMenu: on.dockMenu,
        onUnpin: on.unpin,
        onSettings: on.dockSettings,
        onBackground: on.dockBackground,
        onWindow: on.window,
    });
    /** The dock itself, not the strip it sits in: icons may go on either side of it. */
    const dockBody = (): Element => dock.el.firstElementChild ?? dock.el;
    const icons = createIconGrid({
        onOpen: on.open,
        onNudge: on.nudge,
        onRemove: on.remove,
        onDrop: on.move,
        bin: { isAt: (x, y) => dock.isBinAt(x, y), mark: (isOver) => dock.markBin(isOver) },
        onMenu: on.iconMenu,
        onLeave: () => input.focus(),
        onResize: on.resize,
        cover: () =>
            // A dock that hides itself takes no room: it comes and goes over the icons.
            [input, ...(dock.el.offsetHeight > 0 ? [dockBody()] : [])].map((element) =>
                element.getBoundingClientRect(),
            ),
    });
    // The dock grows with the windows listed in it, which moves no icon's own box.
    const dockSize = new ResizeObserver(() => {
        if (icons.el.clientWidth > 0) on.resize();
    });
    dockSize.observe(dock.el);
    dockSize.observe(dockBody());
    const widgets = createWidgets({
        onHide: on.hidePanel,
        onMenu: on.panelMenu,
        onPlace: on.placePanel,
        onReturn: on.returnPanel,
        bounds: () => el.getBoundingClientRect(),
    });
    const picker: HTMLInputElement = h('input', {
        type: 'file',
        accept: 'image/*',
        hidden: true,
        onchange: () => {
            const file = picker.files?.[0];
            picker.value = '';
            if (file !== undefined) on.image(file);
        },
    });

    input.addEventListener('input', () => {
        on.search();
    });
    input.addEventListener('keydown', (event) => {
        if (results.handleKey(event)) return;
        if (event.key === 'Enter') {
            event.preventDefault();
            results.current?.run();
        } else if (event.key === 'ArrowDown') {
            event.preventDefault();
            icons.focus();
        } else if (event.key === 'Escape' && input.value !== '') {
            event.preventDefault();
            input.value = '';
            on.search();
        }
    });

    const el: HTMLElement = h(
        'main',
        {
            class: 'desktop',
            ondragover: (event) => {
                if (carries(event)) event.preventDefault();
            },
            ondrop: (event) => {
                if (!carries(event)) return;
                event.preventDefault();
                const { shortcut, file } = dropped(event);
                const cell = icons.cellAt(event.clientX, event.clientY);
                if (shortcut !== null) on.add(shortcut, cell);
                else if (file !== null) on.image(file);
            },
            oncontextmenu: (event) => {
                const { target } = event;
                const isOther =
                    target instanceof Element && target.closest('input, aside, nav') !== null;
                if (isOther) return;
                event.preventDefault();
                on.menu({ x: event.clientX, y: event.clientY });
            },
        },
        h('h1', { class: 'sr-only' }, t('Desktop')),
        h('div', { class: 'desktop__search-box' }, input, results.el),
        h('section', { class: 'desktop__area' }, icons.el),
        widgets.el,
        picker,
    );

    return {
        el,
        dockEl: dock.el,
        query: () => input.value.trim(),
        showResults: (items) => results.setItems(items),
        showPanels(list, spots): void {
            const hadFocus = widgets.el.contains(document.activeElement);
            widgets.show(list, spots);
            // With nothing down the side, the icons get the whole width.
            el.classList.toggle(
                'desktop--clear',
                list.every((panel) => spots[panel.id] !== undefined),
            );
            // Not on the next panel's ×: a second Enter would put that one away too.
            if (hadFocus && !widgets.el.contains(document.activeElement)) input.focus();
        },
        showApps: dock.showApps,
        applyDock: dock.apply,
        showWindows: dock.showWindows,
        slotOf: dock.slotOf,
        showIcons: icons.show,
        gridSize: icons.size,
        focusIcon: icons.focus,
        focusSearch: () => input.focus(),
        pickImage: () => picker.click(),
        setWallpaper(image): void {
            document.body.style.backgroundImage = image ?? '';
            document.body.classList.toggle('has-wallpaper', image !== null);
        },
    };
}
