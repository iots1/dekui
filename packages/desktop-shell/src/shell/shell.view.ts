import { h } from '../core/dom.util.ts';
import type { Binding } from '../core/page.type.ts';
import { locale } from '../i18n/i18n.util.ts';
import { t } from '../i18n/shell.text.ts';
import { formatCombo } from '../keymap/keyboard.service.ts';
import { formatDateLong, todayIso } from '../utils/date.util.ts';
import { glyph } from '../widgets/glyph.component.ts';
import type { Point } from '../widgets/menu.component.ts';
import type { WindowScreen } from '../windows/presenter/window-manager.presenter.ts';

export interface Shell {
    renderStatus: (bindings: Binding[]) => void;
    screen: WindowScreen;
    /** `counts[i]` = windows on workspace i. */
    renderSpaces: (current: number, counts: number[]) => void;
    mount: (desktopEl: HTMLElement, dockEl: HTMLElement) => void;
    /** Says something in place of the windows; an empty text takes it away. */
    showMessage: (text: string) => void;
}

interface ShellOptions {
    appName: string;
    userName: string;
    spaceCount: number;
    onMenu: () => void;
    onPalette: () => void;
    onThemes: () => void;
    onLanguage: () => void;
    onPanels: (at: Point) => void;
    onSpace: (index: number) => void;
}

// Mouse use of the chrome leaves the caret where the user was typing.
const keepFocus = (event: Event): void => event.preventDefault();

/** Fades the dock while what has the keyboard is behind it: in a window or a placed panel. */
function keepFocusInSight(screenEl: HTMLElement, dockBar: HTMLElement): void {
    const show = (): void => dockBar.classList.remove('dock-bar--aside');
    document.addEventListener('focusin', ({ target }) => {
        show();
        if (!(target instanceof Element) || !screenEl.contains(target)) return;
        const dock = (dockBar.firstElementChild ?? dockBar).getBoundingClientRect();
        const box = target.getBoundingClientRect();
        const isBehind =
            box.bottom > dock.top &&
            box.top < dock.bottom &&
            box.right > dock.left &&
            box.left < dock.right;
        dockBar.classList.toggle('dock-bar--aside', isBehind);
    });
    document.addEventListener('pointermove', show);
}

/** Static chrome: menu bar, the screen (desktop under its windows), dock and key bar. */
export function createShell(
    root: HTMLElement,
    {
        appName,
        userName,
        spaceCount,
        onMenu,
        onPalette,
        onPanels,
        onThemes,
        onLanguage,
        onSpace,
    }: ShellOptions,
): Shell {
    let latestSlide: ViewTransition | null = null;
    let dockBar: HTMLElement | null = null;
    const clock = h('time', { class: 'menubar__clock' });
    const statusEl = h('footer', { class: 'statusbar' });
    const windowsEl = h('div', { class: 'windows' });
    const message = h('p', { class: 'windows__message', role: 'status' });
    const space = h('div', { class: 'space' }, windowsEl);
    const spaces = Array.from({ length: spaceCount }, (_, index) =>
        h(
            'button',
            {
                type: 'button',
                tabindex: -1,
                dataset: { space: index },
                title: `${t('Workspaces')} ${index + 1} (${formatCombo(`Alt+Shift+${index + 1}`)})`,
                onmousedown: keepFocus,
                onclick: () => onSpace(index),
            },
            index + 1,
        ),
    );

    const panelsButton: HTMLButtonElement = h(
        'button',
        {
            type: 'button',
            tabindex: -1,
            'aria-haspopup': 'menu',
            'aria-label': t('Add panel'),
            title: t('Add panel'),
            onmousedown: keepFocus,
            onclick: () => {
                const box = panelsButton.getBoundingClientRect();
                onPanels({ x: box.left, y: box.bottom });
            },
        },
        glyph('layout-grid-add'),
        h('span', { class: 'menubar__label' }, t('Add panel')),
    );

    root.replaceChildren(
        h(
            'header',
            { class: 'menubar' },
            h(
                'button',
                {
                    type: 'button',
                    class: 'menubar__menu',
                    tabindex: -1,
                    'aria-haspopup': 'menu',
                    onmousedown: keepFocus,
                    onclick: onMenu,
                },
                h('strong', {}, appName),
                h('span', {}, userName),
                glyph('chevron-down'),
            ),
            h('nav', { class: 'spaces', 'aria-label': t('Workspaces') }, spaces),
            h(
                'button',
                {
                    type: 'button',
                    class: 'menubar__search',
                    tabindex: -1,
                    onmousedown: keepFocus,
                    onclick: onPalette,
                },
                h('span', {}, glyph('search'), t(' Search or run a command')),
                h('kbd', {}, formatCombo('Mod+K')),
            ),
            panelsButton,
            h(
                'button',
                {
                    type: 'button',
                    tabindex: -1,
                    'aria-label': t('Theme'),
                    title: t('Theme'),
                    onmousedown: keepFocus,
                    onclick: onThemes,
                },
                glyph('palette'),
                h('span', { class: 'menubar__label' }, t('Theme')),
            ),
            h(
                'button',
                {
                    type: 'button',
                    tabindex: -1,
                    'aria-label': t('Language'),
                    title: t('Language'),
                    onmousedown: keepFocus,
                    onclick: onLanguage,
                },
                // The language one would change to, in its own words.
                h('span', { lang: locale === 'th' ? 'en' : 'th' }, locale === 'th' ? 'EN' : 'ไทย'),
            ),
            clock,
        ),
        space,
        statusEl,
    );

    const tick = (): void => {
        const now = new Date();
        clock.textContent = `${formatDateLong(todayIso(now))} ${now.toLocaleTimeString(locale === 'th' ? 'th-TH' : 'en-GB', { hour: '2-digit', minute: '2-digit' })}`;
    };
    tick();
    setInterval(tick, 15000);

    function renderStatus(bindings: Binding[]): void {
        statusEl.replaceChildren(
            ...bindings
                .filter((b) => b.hidden !== true && (b.enabled?.() ?? true))
                .map((b) =>
                    h(
                        'button',
                        {
                            type: 'button',
                            tabindex: -1,
                            onmousedown: keepFocus,
                            onclick: b.run,
                        },
                        h('kbd', {}, formatCombo(b.keys[0] ?? '')),
                        b.label,
                    ),
                ),
        );
    }

    return {
        renderStatus,
        screen: {
            el: windowsEl,
            size: () => ({ width: space.clientWidth, height: space.clientHeight }),
            clear: () => ({
                width: space.clientWidth,
                height: space.clientHeight - (dockBar?.offsetHeight ?? 0),
            }),
            spaceAt({ x, y }): number | null {
                const button = document
                    .elementFromPoint(x, y)
                    ?.closest<HTMLElement>('[data-space]');
                return button === null || button === undefined
                    ? null
                    : Number(button.dataset['space']);
            },
            slide(direction, update): void {
                const isCalm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
                if (!('startViewTransition' in document) || isCalm) {
                    update();
                    return;
                }
                const page = document.documentElement;
                page.dataset['slide'] = direction;
                const transition = document.startViewTransition(update);
                latestSlide = transition;
                // A quicker second switch skips this one, which rejects `ready`. That is fine.
                transition.ready.catch(() => {});
                void transition.finished.finally(() => {
                    if (latestSlide === transition) delete page.dataset['slide'];
                });
            },
            setFlying(isFlying): void {
                space.classList.toggle('space--flying', isFlying);
            },
            highlightSpace(index): void {
                spaces.forEach((b, i) => b.classList.toggle('is-target', i === index));
            },
        },
        renderSpaces(current, counts): void {
            spaces.forEach((button, i) => {
                button.setAttribute('aria-current', String(i === current));
                button.classList.toggle('has-windows', (counts[i] ?? 0) > 0);
            });
        },
        mount(desktopEl, dockEl): void {
            space.prepend(desktopEl);
            root.insertBefore(dockEl, statusEl);
            dockBar = dockEl;
            // The screen runs on behind the dock. What must stay above it, a maximised window's
            // content and the column of panels, leaves this much room.
            new ResizeObserver(() => {
                space.style.setProperty('--space-dock-clear', `${dockEl.offsetHeight}px`);
            }).observe(dockEl);
            keepFocusInSight(space, dockEl);
        },
        showMessage(text): void {
            message.textContent = text;
            if (text === '') message.remove();
            else windowsEl.append(message);
        },
    };
}
