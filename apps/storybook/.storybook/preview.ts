import '@dekui/ui-framework/framework.css';
import '../src/preview.css';

import { changeLocale, locale } from '@dekui/desktop-shell';
import { createThemeManager } from '@dekui/ui-framework/theme';
import type { Preview } from '@storybook/html-vite';

import { t } from '../src/storybook.text.ts';

// The same themes the desktop offers: a new one in themes/index.json shows up here too.
const themes = await createThemeManager({ storageKey: 'dekui.storybook.theme' });

const preview: Preview = {
    tags: ['autodocs'],
    globalTypes: {
        theme: {
            toolbar: {
                title: t('Theme'),
                icon: 'paintbrush',
                dynamicTitle: true,
                items: themes.list().map(({ id, label }) => ({ value: id, title: label })),
            },
        },
        locale: {
            toolbar: {
                title: t('Language'),
                icon: 'globe',
                dynamicTitle: true,
                items: [
                    { value: 'th', title: 'ไทย' },
                    { value: 'en', title: 'English' },
                ],
            },
        },
    },
    // What the browser remembers, so that the reload of a language change changes nothing back.
    initialGlobals: { theme: themes.current, locale },
    loaders: [
        ({ globals }: { globals: Record<string, unknown> }): Record<string, never> => {
            themes.apply(String(globals['theme']));
            const wanted: unknown = globals['locale'];
            // Words are read once, so another language reloads the frame, as in an application.
            if (wanted === 'th' || wanted === 'en') changeLocale(wanted);
            return {};
        },
    ],
};

export default preview;
